import { describe, expect, it } from "vitest";
import { periodOf, periodsTouching } from "../src/dates";
import { HttpError } from "../src/http";
import { type UsageRow, costMicros, normalizeModel, totalTokens } from "../src/pricing";
import pricing from "../src/pricing.json";
import { countryOf, familyTotals } from "../src/usage";
import { avatarUrlOf, parseAvatar } from "../src/avatars";
import { parseUpload } from "../src/validate";
import { checkLogin, loginKey, loginSeed, mergeSource, mergeToken } from "../src/accounts";
import { googleIdentity } from "../src/auth";
import { newInviteCode, parseInviteCode, parseLeagueName } from "../src/leagues";
import { nextMonth, readable, seasonsDue, thresholdsFrom, tierByPlace, tierOf } from "../src/seasons";
import type { Env } from "../src/env";

const MILLION = 1_000_000;
const row = (overrides: Partial<UsageRow>): UsageRow => ({
  provider: "claude", model: "claude-sonnet-4-5", bucket: 0,
  input: 0, cache_read: 0, cache_write_5m: 0, cache_write_1h: 0, output: 0, ...overrides,
});
const entry = (table: "claude" | "codex" | "gemini", match: string) => {
  const found = (pricing[table].models as { match: string }[]).find((m) => m.match === match);
  if (!found) throw new Error(match);
  return found as Record<string, any>;
};

describe("periods", () => {
  it("puts a Friday in the Monday-to-Sunday week and its calendar month", () => {
    expect(periodOf("week", "2026-11-20")).toEqual({ kind: "week", key: "w2026-11-16", from: "2026-11-16", to: "2026-11-22" });
    expect(periodOf("month", "2028-02-10")).toMatchObject({ key: "m2028-02", from: "2028-02-01", to: "2028-02-29" });
  });

  it("lists each touched period once", () => {
    const keys = periodsTouching(["2026-11-20", "2026-11-21", "2026-12-01"]).map((p) => p.key);
    expect(keys.sort()).toEqual(["d2026-11-20", "d2026-11-21", "d2026-12-01", "m2026-11", "m2026-12", "w2026-11-16", "w2026-11-30"]);
  });
});

describe("pricing", () => {
  it("folds gateway spellings onto one model id", () => {
    expect(normalizeModel("anthropic/claude-opus-5-5")).toBe("claude-opus-5-5");
    expect(normalizeModel("claude-opus-4.8")).toBe("claude-opus-4-8");
    expect(normalizeModel("openai-gpt-5.5")).toBe("gpt-5-5");
    expect(normalizeModel("gpt-6.2-sol")).toBe("gpt-6-2-sol");
  });

  it("bills every Claude token class at its own rate", () => {
    const opus = entry("claude", "opus-5-5");
    const usage = row({ model: "claude-opus-5-5", input: MILLION, output: MILLION, cache_read: MILLION, cache_write_5m: MILLION, cache_write_1h: MILLION });
    const expected = (opus.input + opus.output + opus.cache_read + opus.cache_write + opus.cache_write_1h) * MILLION;
    expect(costMicros(usage, "2026-11-20")).toBeCloseTo(expected, 6);
    expect(totalTokens(usage)).toBe(5 * MILLION);
  });

  it("prices a Claude model found in a Codex log from the Claude table", () => {
    const opus = entry("claude", "opus-5-5");
    const usage = row({ provider: "codex", model: "anthropic/claude-opus-5-5", input: MILLION });
    expect(costMicros(usage, "2026-11-20")).toBeCloseTo(opus.input * MILLION, 6);
  });

  it("switches OpenAI models to long-context rates only above the threshold", () => {
    const sol = entry("codex", "gpt-6.2-sol");
    const base = row({ provider: "codex", model: "gpt-6.2-sol", bucket: 2, input: MILLION, cache_read: MILLION, output: MILLION });
    expect(costMicros(base, "2026-11-20")).toBeCloseTo((sol.input + sol.cached_input + sol.output) * MILLION, 6);
    const long = { ...base, bucket: 3 as const };
    const high = sol.high_context;
    expect(costMicros(long, "2026-11-20")).toBeCloseTo((high.input + high.cached_input + high.output) * MILLION, 6);
  });

  it("uses a scheduled price from its start date", () => {
    const usage = row({ provider: "codex", model: "gpt-5.6-sol", input: MILLION });
    expect(costMicros(usage, "2026-11-30")).toBeCloseTo(4 * MILLION, 6);
    expect(costMicros(usage, "2026-12-01")).toBeCloseTo(5 * MILLION, 6);
  });
});

describe("upload validation", () => {
  const now = Date.parse("2026-11-20T12:00:00Z");
  const good = {
    device_id: "0123456789abcdef0123456789abcdef",
    days: [{ day: "2026-11-20", usage: [row({ input: 5 })], commits: ["0123456789abcdef"] }],
  };

  it("accepts a well-formed upload", () => {
    expect(parseUpload(good, now).days[0]?.rows[0]?.input).toBe(5);
  });

  it.each([
    ["a day outside the window", { ...good, days: [{ ...good.days[0], day: "2026-09-01" }] }],
    ["a future day", { ...good, days: [{ ...good.days[0], day: "2026-11-23" }] }],
    ["a fractional count", { ...good, days: [{ ...good.days[0], usage: [row({ input: 1.5 })] }] }],
    ["a negative count", { ...good, days: [{ ...good.days[0], usage: [row({ output: -1 })] }] }],
    ["a raw commit sha", { ...good, days: [{ ...good.days[0], commits: ["not-hex"] }] }],
    ["a short device id", { ...good, device_id: "abc" }],
    ["a repeated day", { ...good, days: [good.days[0], good.days[0]] }],
  ])("rejects %s", (_name, body) => {
    expect(() => parseUpload(body, now)).toThrow(HttpError);
  });
});

describe("families", () => {
  it("splits a day by the model's maker, so a Claude model run through Codex counts as Claude", () => {
    const rows = [
      row({ provider: "claude", model: "claude-opus-5-5", output: 1_000 }),
      row({ provider: "codex", model: "anthropic/claude-opus-5-5", output: 500 }),
      row({ provider: "codex", model: "gpt-6.1-sol", input: 2_000 }),
    ];
    const totals = familyTotals({ day: "2026-11-20", rows, commits: [] });
    expect(totals.map(([day, family, tokens]) => [day, family, tokens])).toEqual([
      ["2026-11-20", "claude", 1_500],
      ["2026-11-20", "gpt", 2_000],
    ]);
    const all = Math.round(rows.reduce((sum, r) => sum + costMicros(r, "2026-11-20"), 0));
    expect(Math.abs(totals.reduce((sum, t) => sum + t[3], 0) - all)).toBeLessThanOrEqual(1);
  });

  it("leaves out a family with no usage that day", () => {
    const totals = familyTotals({ day: "2026-11-20", rows: [row({ provider: "codex", model: "gpt-6.1-sol", input: 10 })], commits: [] });
    expect(totals.map(([, family]) => family)).toEqual(["gpt"]);
  });

  it("names every maker, whichever tool or gateway ran the model", () => {
    const families = ["gemini-2.5-pro", "openrouter/qwen/qwen3-vl-235b-a22b-instruct", "llama3.1:latest", "grok-code-fast-1",
      "deepseek-chat", "kimi-k2-instruct", "glm-4.6", "devstral-medium", "some-new-model"]
      .map((model) => familyTotals({ day: "2026-11-20", rows: [row({ provider: "opencode", model, input: 10 })], commits: [] })[0]?.[1]);
    expect(families).toEqual(["gemini", "qwen", "llama", "grok", "deepseek", "kimi", "glm", "mistral", "other"]);
  });

  it("prices other makers from their own table and leaves unpriced ones at zero", () => {
    const gemini = entry("gemini" as never, "gemini-2.5-pro");
    expect(costMicros(row({ provider: "gemini", model: "gemini-2.5-pro", input: MILLION }), "2026-11-20")).toBeCloseTo(gemini.input * MILLION);
    expect(costMicros(row({ provider: "opencode", model: "deepseek-chat", output: MILLION }), "2026-11-20")).toBeGreaterThan(0);
    expect(costMicros(row({ provider: "opencode", model: "llama3.1:latest", input: MILLION }), "2026-11-20")).toBe(0);
  });
});


describe("countryOf", () => {
  it("keeps two-letter country codes and drops unknown and Tor", () => {
    expect(countryOf({ country: "KR" })).toBe("KR");
    expect(countryOf({ country: "XX" })).toBeNull();
    expect(countryOf({ country: "T1" })).toBeNull();
    expect(countryOf({ country: "kr" })).toBeNull();
    expect(countryOf(undefined)).toBeNull();
  });
});


describe("avatars", () => {
  const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==";
  const webp = btoa("RIFF\u0000\u0000\u0000\u0000WEBPVP8 ");

  it("takes PNG and WebP pictures whose bytes match their type", () => {
    expect(parseAvatar({ image: "data:image/png;base64," + png })).toEqual({ type: "image/png", base64: png });
    expect(parseAvatar({ image: "data:image/webp;base64," + webp }).type).toBe("image/webp");
  });

  it("refuses a mislabelled, oversized or non-image upload", () => {
    expect(() => parseAvatar({ image: "data:image/jpeg;base64," + png })).toThrow(/not a JPEG/);
    expect(() => parseAvatar({ image: "data:image/png;base64," + btoa("x".repeat(70_000)) })).toThrow(/64 KB/);
    expect(() => parseAvatar({ image: "data:image/svg+xml;base64," + png })).toThrow(/PNG, JPEG or WebP/);
    expect(() => parseAvatar({})).toThrow();
  });

  it("points at the uploaded picture, the GitHub one, or none", () => {
    const row = { id: 7, avatar_url: "https://avatars.githubusercontent.com/u/7", avatar_version: 99 };
    expect(avatarUrlOf("https://api.test", { ...row, avatar_choice: "custom" })).toBe("https://api.test/v1/avatars/7?v=99");
    expect(avatarUrlOf("https://api.test", { ...row, avatar_choice: "github" })).toBe(row.avatar_url);
    expect(avatarUrlOf("https://api.test", { ...row, avatar_choice: "initials" })).toBeNull();
  });
});
describe("accounts", () => {
  it("accepts any visible login of 1 to 39 characters", () => {
    expect(checkLogin("ada-lovelace")).toBe("ada-lovelace");
    expect(checkLogin("현병익")).toBe("현병익");
    expect(checkLogin("a")).toBe("a");
    expect(checkLogin("たなか-2")).toBe("たなか-2");
    expect(checkLogin("नमस्ते")).toBe("नमस्ते");
    // A login typed decomposed (as macOS file names are) is stored composed.
    expect(checkLogin("현".normalize("NFD") + "수")).toBe("현수");
    expect(checkLogin("ada_l")).toBe("ada_l");
    expect(checkLogin("Ada Lovelace")).toBe("Ada Lovelace");
    expect(checkLogin("비브르 개발자")).toBe("비브르 개발자");
    expect(checkLogin("-ada_")).toBe("-ada_");
    expect(checkLogin("  ★bivr🔥  ")).toBe("★bivr🔥");
    expect(checkLogin("a.b!")).toBe("a.b!");
    // A family emoji is one character, joined by zero-width joiners.
    expect(checkLogin("👨\u200d👩\u200d👧".repeat(39))).toHaveLength(8 * 39);
    expect(checkLogin("❤\ufe0f\u200d🔥")).toBe("❤\ufe0f\u200d🔥");
    for (const bad of ["", "   ", "a".repeat(40), "a\tb", "a\nb", "ab\u200d", "a\u200bb", "bi\u200dvr", "a\u202eb", "a\u00a0b", "a\u3000b", "\ue000", 7]) {
      expect(() => checkLogin(bad)).toThrow(HttpError);
    }
  });

  it("keys logins that read alike as one", () => {
    expect(loginKey("Bivr")).toBe(loginKey("bivr"));
    expect(loginKey("Émile")).toBe(loginKey("émile"));
    expect(loginKey("ＢＩＶＲ")).toBe(loginKey("bivr"));
    expect(loginKey("a  b")).toBe(loginKey("a b"));
    expect(loginKey("비브르")).toBe(loginKey("비브르".normalize("NFD")));
    expect(loginKey("bivr")).not.toBe(loginKey("bivr2"));
  });

  it("makes a login seed from a name or email local part", () => {
    expect(loginSeed("Byung.Ik_Hyun+test")).toBe("byung-ik-hyun-test");
    expect(loginSeed("홍길동")).toBe("홍길동");
    expect(loginSeed("Byung Ik 현")).toBe("byung-ik-현");
    expect(loginSeed("!")).toBe("user");
    expect(loginSeed("x".repeat(50))).toHaveLength(30);
    expect(checkLogin(loginSeed("--Ada  Lovelace--") + "-1234")).toBe("ada-lovelace-1234");
  });

  it("reads who signed in from a Google ID token without storing the email", () => {
    const payload = btoa(JSON.stringify({ sub: "1081", name: "Ada", email: "ada.l@example.com", picture: "https://lh3.googleusercontent.com/a/x" }))
      .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    expect(googleIdentity("h." + payload + ".s")).toEqual({
      provider: "google", subject: "1081", name: "Ada", avatar_url: "https://lh3.googleusercontent.com/a/x", suggestion: "ada.l",
    });
    expect(() => googleIdentity("nonsense")).toThrow(HttpError);
  });

  it("accepts a merge token only for its own account before it expires", async () => {
    const env = { COMMIT_MARK_KEY: "test-key" } as Env;
    const token = await mergeToken(env, 5, 9, 2_000);
    await expect(mergeSource(env, 5, token, 1_000)).resolves.toBe(9);
    await expect(mergeSource(env, 6, token, 1_000)).rejects.toThrow(HttpError);
    await expect(mergeSource(env, 5, token, 3_000)).rejects.toThrow(HttpError);
    await expect(mergeSource(env, 5, token.replace("5.9", "5.8"), 1_000)).rejects.toThrow(HttpError);
  });
});

describe("leagues", () => {
  it("reads an invite code typed, dashed or pasted as its link", () => {
    const code = newInviteCode();
    expect(parseInviteCode(code)).toBe(code);
    expect(parseInviteCode("abcd-efgh")).toBe("ABCDEFGH");
    expect(parseInviteCode(" https://leagueoftokens.kohanacloud.com/join/ABCD-EFGH ")).toBe("ABCDEFGH");
    expect(() => parseInviteCode("ABCD-EFG")).toThrow(HttpError);
    expect(() => parseInviteCode("ABCD-EFG0")).toThrow(HttpError);
    expect(() => parseInviteCode(42)).toThrow(HttpError);
  });

  it("tidies a league name and refuses empty, long or control-character names", () => {
    expect(parseLeagueName("  Seoul   AI  crew ")).toBe("Seoul AI crew");
    expect(() => parseLeagueName("   ")).toThrow(HttpError);
    expect(() => parseLeagueName("x".repeat(41))).toThrow(HttpError);
    expect(() => parseLeagueName("a\u0007b")).toThrow(HttpError);
  });
});

describe("seasons", () => {
  const at = (day: string) => Date.parse(day + "T12:00:00Z");
  it("rounds thresholds to readable numbers", () => {
    expect(readable(329_000_000)).toBe(300_000_000);
    expect(readable(1_596_000_000)).toBe(1_500_000_000);
    expect(readable(9_506_000_000)).toBe(10_000_000_000);
    expect(readable(0)).toBe(0);
  });
  it("sets each tier's threshold from the lowest place it reached, rising", () => {
    // 100 people with 100M, 99M, ... 1M tokens: Bronze's lowest place is 88th (13M), Diamond's 12th (89M, which rounds
    // to Emerald's 80M and so moves up to the next readable number).
    const tokens = Array.from({ length: 100 }, (_, index) => (100 - index) * MILLION);
    expect(thresholdsFrom(tokens)).toEqual([0, 12 * MILLION, 30 * MILLION, 50 * MILLION, 60 * MILLION, 80 * MILLION, 100 * MILLION]);
    // Everyone alike still leaves every tier above the one before.
    const same = thresholdsFrom(Array(40).fill(5 * MILLION));
    expect(same.slice(1).every((value, index) => value > same[index]!)).toBe(true);
  });
  it("gives tiers by tokens up to Diamond and by place above it", () => {
    const thresholds = [0, 300, 800, 1500, 2500, 4000, 10000];
    expect(tierOf(1, 90, 100, thresholds)).toBe(0);
    expect(tierOf(1600, 80, 100, thresholds)).toBe(3);
    expect(tierOf(10000, 20, 100, thresholds)).toBe(6);
    expect(tierOf(10000, 6, 100, thresholds)).toBe(7);
    expect(tierOf(10000, 1, 100, thresholds)).toBe(9);
    // A top place without Diamond's tokens stays below Master.
    expect(tierOf(5000, 1, 100, thresholds)).toBe(5);
    // Without thresholds, place alone, as in December 2026.
    expect(tierOf(1, 50, 100, null)).toBe(tierByPlace(50, 100));
    expect(tierByPlace(50, 100)).toBe(3);
  });
  it("starts in December 2026 and saves each one on the 3rd of the next month", () => {
    expect(seasonsDue(at("2026-12-20"))).toEqual([]);
    expect(seasonsDue(at("2027-01-02"))).toEqual([]);
    expect(seasonsDue(at("2027-01-03"))).toEqual(["2026-12"]);
    expect(seasonsDue(at("2027-03-10"))).toEqual(["2026-12", "2027-01", "2027-02"]);
  });
  it("rolls over the year", () => {
    expect(nextMonth("2026-12")).toBe("2027-01");
    expect(nextMonth("2027-09")).toBe("2027-10");
  });
});
