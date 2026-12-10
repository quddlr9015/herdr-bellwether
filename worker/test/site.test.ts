import { describe, expect, it } from "vitest";
import { modelWindows, publicModelName } from "../src/models";
import { modelTotals } from "../src/usage";
import { pathPage, sitePath } from "../src/site-locales";
import { tokensText } from "../src/site";

describe("models board", () => {
  it("names a model without gateway prefixes, release dates or version tags", () => {
    expect(publicModelName("anthropic/claude-opus-5-5-20261101")).toBe("claude-opus-5-5");
    expect(publicModelName("gpt-6-1-sol@2026-11-20")).toBe("gpt-6-1-sol");
    expect(publicModelName("Qwen3-Coder:latest")).toBe("qwen3-coder");
  });

  it("adds up a day per model, folding spellings of one model together", () => {
    const row = (model: string, input: number) => ({ provider: "claude" as const, model, bucket: 0 as const, input, cache_read: 0, cache_write_5m: 0, cache_write_1h: 0, output: 0 });
    const totals = modelTotals({ day: "2026-12-01", commits: [], rows: [row("claude-opus-5-5", 10), row("anthropic/claude-opus-5-5-20261101", 5), row("gpt-6-1-sol", 0)] });
    expect(totals.map(([day, model, family, tokens]) => [day, model, family, tokens])).toEqual([["2026-12-01", "claude-opus-5-5", "claude", 15]]);
  });

  it("compares this month with itself a week before, and the last 7 days with the 7 before", () => {
    expect(modelWindows("month", "2026-12-10")).toEqual({ window: { from: "2026-12-01", to: "2026-12-10" }, before: { from: "2026-12-01", to: "2026-12-03" } });
    expect(modelWindows("month", "2026-12-05").before).toBeNull();
    expect(modelWindows("week", "2026-12-10")).toEqual({ window: { from: "2026-12-04", to: "2026-12-10" }, before: { from: "2026-11-27", to: "2026-12-03" } });
    expect(modelWindows("last-month", "2026-03-10")).toEqual({ window: { from: "2026-02-01", to: "2026-02-28" }, before: null });
  });
});

describe("website", () => {
  it("puts every page under its language and reads it back", () => {
    expect(sitePath("ko", "home")).toBe("/ko/");
    expect(sitePath("zh-Hans", "models")).toBe("/zh-hans/models");
    expect(pathPage("/ja/rank")).toEqual({ locale: "ja", page: "rank" });
    expect(pathPage("/ko/models/")).toEqual({ locale: "ko", page: "models" });
    expect(pathPage("/ko/tiers")).toBeUndefined();
    expect(pathPage("/fr/models")).toBeUndefined();
  });

  it("writes tokens the way the app does", () => {
    expect(tokensText(412_600_000_000)).toBe("413B");
    expect(tokensText(16_900_000_000)).toBe("16.9B");
    expect(tokensText(340_000_000)).toBe("340M");
    expect(tokensText(950)).toBe("950");
  });
});
