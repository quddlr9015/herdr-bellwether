import { type Identity, type Provider, type SessionUser, createSession } from "./auth";
import { hmacHex, hmacKey } from "./crypto";
import type { Env } from "./env";
import { HttpError } from "./http";
import { refreshTotals } from "./usage";

/** A login is 1 to 39 characters as people see them (an emoji counts once), of any kind but HIDDEN ones. */
const MAX_LOGIN = 39;
/**
 * What a login may not hold, as it could hide or fake part of a name: control and format characters (zero-width spaces,
 * direction marks), private-use and unassigned code points, line breaks, and spaces other than the plain one. A
 * zero-width joiner stays allowed between two emoji, which it joins into one.
 */
const HIDDEN = /[\p{Cc}\p{Co}\p{Cn}\p{Cs}\p{Zl}\p{Zp}]|(?! )\p{Zs}|(?!\u200d)\p{Cf}|(?<!\p{Extended_Pictographic}\p{M}*)\u200d|\u200d(?!\p{Extended_Pictographic})/u;
const graphemes = new Intl.Segmenter("en", { granularity: "grapheme" });
const MERGE_TOKEN_MS = 10 * 60 * 1000;

/** The login as stored, composed (NFC) and without spaces around it, or null when it is not allowed. */
function loginOf(value: unknown): string | null {
  const login = typeof value === "string" ? value.normalize("NFC").trim() : "";
  const length = [...graphemes.segment(login)].length;
  // A character people see can be many code points (a family emoji is five, marks stack), so those are bounded too.
  const fits = length >= 1 && length <= MAX_LOGIN && [...login].length <= MAX_LOGIN * 10;
  return fits && !HIDDEN.test(login) ? login : null;
}

/** Checks a login and returns it as stored. */
export function checkLogin(value: unknown): string {
  const login = loginOf(value);
  if (login === null) {
    throw new HttpError(400, "bad_login", "Use 1 to 39 characters, without hidden ones such as zero-width spaces or control characters.");
  }
  return login;
}

/**
 * What logins that read alike share, kept unique in users.login_key: compatibility-composed (NFKC, so full-width and
 * styled letters read as plain ones), lower case in every script, with runs of spaces as one.
 */
export const loginKey = (login: string) => login.normalize("NFKC").toLowerCase().replace(/\s+/g, " ");

/** Logins kept for one account (by login key, so other cases and full-width letters are kept too): the maker's. */
const RESERVED_LOGINS: Record<string, number> = { "비브르": 68423627, bivr: 68423627 };

/** Whether a login is kept for an account other than userId (0 for an account not made yet). */
const reservedFromOthers = (login: string, userId: number) => {
  const owner = RESERVED_LOGINS[loginKey(login)];
  return owner !== undefined && owner !== userId;
};

/** A login-shaped version of a name or email local part, as the start of a new account's login. */
export function loginSeed(text: string): string {
  const words = text.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "");
  const seed = [...words].slice(0, 30).join("").replace(/-+$/, "");
  return seed && loginOf(seed) === seed ? seed : "user";
}

async function loginTaken(env: Env, login: string, exceptUserId = 0): Promise<boolean> {
  if (reservedFromOthers(login, exceptUserId)) return true;
  const row = await env.DB.prepare("SELECT 1 AS taken FROM users WHERE login_key = ?1 AND id != ?2").bind(loginKey(login), exceptUserId).first();
  return row !== null;
}

/** Whether the signed-in account could take this login, for the panel to say so while it is typed. */
export async function loginAvailability(env: Env, user: SessionUser, value: unknown) {
  const login = loginOf(value);
  if (login === null) return { available: false, reason: "bad_login" };
  if (await loginTaken(env, login, user.id)) return { available: false, reason: "login_taken" };
  return { available: true, reason: null };
}

/** The seed itself when it is free, else the seed with a random number. */
async function freeLogin(env: Env, seed: string): Promise<string> {
  if (!(await loginTaken(env, seed))) return seed;
  for (;;) {
    const login = seed + "-" + (1000 + Math.floor(Math.random() * 9000));
    if (!(await loginTaken(env, login))) return login;
  }
}

/** The account's provider picture: its GitHub avatar when it has one, else its oldest identity's. */
const refreshAvatar = (env: Env, userId: number, nowMs: number) =>
  env.DB.prepare(
    `UPDATE users SET updated_at = ?2, avatar_url =
       (SELECT avatar_url FROM identities WHERE user_id = ?1 ORDER BY provider = 'github' DESC, created_at ASC LIMIT 1)
     WHERE id = ?1`,
  ).bind(userId, nowMs);

const updateIdentity = (env: Env, identity: Identity) =>
  env.DB.prepare("UPDATE identities SET name = ?3, avatar_url = ?4 WHERE provider = ?1 AND subject = ?2")
    .bind(identity.provider, identity.subject, identity.name, identity.avatar_url);

const insertIdentity = (env: Env, userId: number, identity: Identity, nowMs: number) =>
  env.DB.prepare("INSERT INTO identities (provider, subject, user_id, name, avatar_url, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)")
    .bind(identity.provider, identity.subject, userId, identity.name, identity.avatar_url, nowMs);

const ownerOf = (env: Env, identity: Identity) =>
  env.DB.prepare("SELECT user_id FROM identities WHERE provider = ?1 AND subject = ?2")
    .bind(identity.provider, identity.subject).first<{ user_id: number }>();

/**
 * Signs in the account the identity belongs to, or makes one. A new GitHub account takes its GitHub
 * login when it is free; any other new account gets a made-up login and is asked to pick its own.
 */
export async function signInWith(env: Env, identity: Identity, nowMs: number) {
  const owner = await ownerOf(env, identity);
  let userId: number;
  if (owner) {
    userId = owner.user_id;
    const statements = [updateIdentity(env, identity), refreshAvatar(env, userId, nowMs)];
    // An account still named after its GitHub login follows a rename there, unless someone took the new name.
    if (identity.provider === "github" && !reservedFromOthers(identity.name, userId)) {
      statements.push(env.DB.prepare(
        `UPDATE users SET login = ?2, login_key = ?3 WHERE id = ?1 AND login_source = 'github'
           AND NOT EXISTS (SELECT 1 FROM users o WHERE o.login_key = ?3 AND o.id != ?1)`,
      ).bind(userId, identity.name, loginKey(identity.name)));
    }
    await env.DB.batch(statements);
  } else {
    const keepsGitHubLogin = identity.provider === "github" && loginOf(identity.suggestion) === identity.suggestion && !(await loginTaken(env, identity.suggestion));
    const login = keepsGitHubLogin ? identity.suggestion : await freeLogin(env, loginSeed(identity.suggestion));
    const created = await env.DB.prepare(
      `INSERT INTO users (login, login_key, login_source, avatar_url, created_at, updated_at) VALUES (?1, ?5, ?2, ?3, ?4, ?4) RETURNING id`,
    ).bind(login, keepsGitHubLogin ? "github" : "generated", identity.avatar_url, nowMs, loginKey(login)).first<{ id: number }>();
    userId = created!.id;
    await insertIdentity(env, userId, identity, nowMs).run();
    await env.DB.prepare("UPDATE users SET handle = ?2 WHERE id = ?1").bind(userId, await newHandle(env, userId, identity)).run();
  }
  const token = await createSession(env, userId, nowMs);
  const user = await env.DB.prepare("SELECT login, avatar_url FROM users WHERE id = ?1").bind(userId).first<{ login: string; avatar_url: string | null }>();
  return { status: "ok" as const, token, user: user! };
}

/**
 * Adds a sign-in to the signed-in account. An identity that already has its own account is not moved;
 * the answer names that account and carries a merge token, which POST /v1/me/merge takes to join the two.
 */
export async function linkIdentity(env: Env, user: SessionUser, identity: Identity, nowMs: number) {
  const owner = await ownerOf(env, identity);
  if (!owner) {
    await env.DB.batch([insertIdentity(env, user.id, identity, nowMs), refreshAvatar(env, user.id, nowMs)]);
    return { status: "linked" as const };
  }
  if (owner.user_id === user.id) {
    await env.DB.batch([updateIdentity(env, identity), refreshAvatar(env, user.id, nowMs)]);
    return { status: "linked" as const };
  }
  const other = await env.DB.prepare("SELECT login FROM users WHERE id = ?1").bind(owner.user_id).first<{ login: string }>();
  return { status: "in_use" as const, login: other!.login, merge_token: await mergeToken(env, user.id, owner.user_id, nowMs + MERGE_TOKEN_MS) };
}

const mergeSignature = async (env: Env, payload: string) => hmacHex(await hmacKey(env.COMMIT_MARK_KEY), "merge:" + payload);

/** Proof that the holder signed in to account `from` while signed in to `into`, good until `expiresAt`. */
export async function mergeToken(env: Env, into: number, from: number, expiresAt: number): Promise<string> {
  const payload = into + "." + from + "." + expiresAt;
  return payload + "." + (await mergeSignature(env, payload));
}

/** The account a merge token lets `into` take over, or a 400 when the token is not valid for it now. */
export async function mergeSource(env: Env, into: number, token: unknown, nowMs: number): Promise<number> {
  const parts = typeof token === "string" ? token.split(".") : [];
  const [tokenInto, from, expiresAt, signature] = parts.map(String);
  const valid = parts.length === 4 && Number(tokenInto) === into && Number(expiresAt) > nowMs &&
    signature === (await mergeSignature(env, tokenInto + "." + from + "." + expiresAt));
  if (!valid) throw new HttpError(400, "bad_merge_token", "The merge has expired. Link the account again.");
  return Number(from);
}

/**
 * Moves everything of account `from` into the signed-in account and deletes `from`, in one batch.
 * Where both accounts uploaded the same machine's day, the newer upload wins. The signed-in account
 * keeps its login and settings; `from`'s sign-ins and sessions now open the merged account.
 */
export async function mergeAccounts(env: Env, user: SessionUser, from: number, nowMs: number) {
  const into = user.id;
  const daysReply = await env.DB.prepare(
    `SELECT day FROM device_days WHERE user_id IN (?1, ?2) UNION SELECT day FROM commit_marks WHERE user_id IN (?1, ?2)`,
  ).bind(into, from).all<{ day: string }>();
  const days = daysReply.results.map((row) => row.day);
  // Each statement runs before the rows it compares against are replaced.
  await env.DB.batch([
    // Family rows go with the newer of the two day rows for a machine and day.
    env.DB.prepare(
      `DELETE FROM device_family_days AS f WHERE f.user_id = ?1 AND EXISTS (
         SELECT 1 FROM device_days a JOIN device_days b ON b.user_id = ?2 AND b.device_id = a.device_id AND b.day = a.day
         WHERE a.user_id = ?1 AND a.device_id = f.device_id AND a.day = f.day AND b.updated_at > a.updated_at)`,
    ).bind(into, from),
    env.DB.prepare(
      `INSERT INTO device_family_days (user_id, device_id, day, family, tokens, cost_micros, updated_at)
       SELECT ?1, f.device_id, f.day, f.family, f.tokens, f.cost_micros, f.updated_at FROM device_family_days f
       WHERE f.user_id = ?2 AND NOT EXISTS (
         SELECT 1 FROM device_days a JOIN device_days b ON b.user_id = ?2 AND b.device_id = a.device_id AND b.day = a.day
         WHERE a.user_id = ?1 AND a.device_id = f.device_id AND a.day = f.day AND a.updated_at >= b.updated_at)
       ON CONFLICT DO NOTHING`,
    ).bind(into, from),
    // Model rows the same way as family rows.
    env.DB.prepare(
      `DELETE FROM device_model_days AS f WHERE f.user_id = ?1 AND EXISTS (
         SELECT 1 FROM device_days a JOIN device_days b ON b.user_id = ?2 AND b.device_id = a.device_id AND b.day = a.day
         WHERE a.user_id = ?1 AND a.device_id = f.device_id AND a.day = f.day AND b.updated_at > a.updated_at)`,
    ).bind(into, from),
    env.DB.prepare(
      `INSERT INTO device_model_days (user_id, device_id, day, model, family, tokens, cost_micros, updated_at)
       SELECT ?1, f.device_id, f.day, f.model, f.family, f.tokens, f.cost_micros, f.updated_at FROM device_model_days f
       WHERE f.user_id = ?2 AND NOT EXISTS (
         SELECT 1 FROM device_days a JOIN device_days b ON b.user_id = ?2 AND b.device_id = a.device_id AND b.day = a.day
         WHERE a.user_id = ?1 AND a.device_id = f.device_id AND a.day = f.day AND a.updated_at >= b.updated_at)
       ON CONFLICT DO NOTHING`,
    ).bind(into, from),
    env.DB.prepare(
      `INSERT INTO device_days (user_id, device_id, day, tokens, cost_micros, updated_at)
       SELECT ?1, device_id, day, tokens, cost_micros, updated_at FROM device_days WHERE user_id = ?2
       ON CONFLICT (user_id, device_id, day) DO UPDATE SET tokens = excluded.tokens, cost_micros = excluded.cost_micros,
         updated_at = excluded.updated_at WHERE excluded.updated_at > device_days.updated_at`,
    ).bind(into, from),
    // Commit marks are keyed by account, so a commit both accounts sent counts twice.
    env.DB.prepare("INSERT OR IGNORE INTO commit_marks (user_id, mark, day) SELECT ?1, mark, day FROM commit_marks WHERE user_id = ?2").bind(into, from),
    env.DB.prepare("UPDATE identities SET user_id = ?1 WHERE user_id = ?2").bind(into, from),
    env.DB.prepare("UPDATE sessions SET user_id = ?1 WHERE user_id = ?2").bind(into, from),
    // Leagues: `from`'s memberships and the leagues it made move over.
    env.DB.prepare("INSERT OR IGNORE INTO league_members (league_id, user_id, joined_at) SELECT league_id, ?1, joined_at FROM league_members WHERE user_id = ?2")
      .bind(into, from),
    env.DB.prepare("UPDATE leagues SET owner_id = ?1 WHERE owner_id = ?2").bind(into, from),
    // The rest of `from` (its rows above, its totals) goes with it.
    env.DB.prepare("DELETE FROM users WHERE id = ?1").bind(from),
    refreshAvatar(env, into, nowMs),
    ...refreshTotals(env, into, days, nowMs),
  ]);
}

/** Removes one sign-in from the account; its last one cannot go. */
export async function unlinkIdentity(env: Env, user: SessionUser, provider: string, subject: string, nowMs: number) {
  const count = await env.DB.prepare("SELECT COUNT(*) AS n FROM identities WHERE user_id = ?1").bind(user.id).first<{ n: number }>();
  if ((count?.n ?? 0) <= 1) throw new HttpError(409, "last_identity", "Link another sign-in before removing this one.");
  const removed = await env.DB.prepare("DELETE FROM identities WHERE user_id = ?1 AND provider = ?2 AND subject = ?3")
    .bind(user.id, provider, subject).run();
  if (removed.meta.changes === 0) throw new HttpError(404, "not_found", "No such sign-in on this account.");
  await refreshAvatar(env, user.id, nowMs).run();
}

export async function identitiesOf(env: Env, userId: number) {
  const reply = await env.DB.prepare("SELECT provider, subject, name FROM identities WHERE user_id = ?1 ORDER BY created_at")
    .bind(userId).all<{ provider: Provider; subject: string; name: string | null }>();
  return reply.results;
}

/** Sets the login the owner chose. Logins are unique regardless of case. */
export async function changeLogin(env: Env, user: SessionUser, value: unknown, nowMs: number): Promise<string> {
  const login = checkLogin(value);
  if (await loginTaken(env, login, user.id)) throw new HttpError(409, "login_taken", "Someone already uses that login.");
  await env.DB.prepare("UPDATE users SET login = ?2, login_key = ?4, login_source = 'chosen', updated_at = ?3 WHERE id = ?1").bind(user.id, login, nowMs, loginKey(login)).run();
  return login;
}

// ---- Handles ----

/** A handle: 3 to 20 lowercase letters, digits, "_", "." or "-", starting and ending with a letter or digit. */
const HANDLE = /^[a-z0-9](?:[a-z0-9_.-]{1,18})[a-z0-9]$/;
/** Handles kept for one account: the maker's. */
const RESERVED_HANDLES: Record<string, number> = { bivr: 68423627, admin: 68423627 };
/** Days between two changes of a handle; the first change after the handle was given out needs no wait. */
export const HANDLE_DAYS = 30;

/** The handle as stored (lower case, no spaces around it), or null when it is not one. */
export function handleOf(value: unknown): string | null {
  const handle = typeof value === "string" ? value.trim().toLowerCase() : "";
  return HANDLE.test(handle) ? handle : null;
}

/** Whether a handle is kept for another account, or taken by one. */
async function handleTaken(env: Env, handle: string, exceptUserId = 0): Promise<boolean> {
  const owner = RESERVED_HANDLES[handle];
  if (owner !== undefined) return owner !== exceptUserId;
  const row = await env.DB.prepare("SELECT 1 AS taken FROM users WHERE handle = ?1 AND id != ?2").bind(handle, exceptUserId).first();
  return row !== null;
}

/** Whether the signed-in account could take this handle, for the panel to say so while it is typed. */
export async function handleAvailability(env: Env, user: SessionUser, value: unknown) {
  const handle = handleOf(value);
  if (handle === null) return { available: false, reason: "bad_handle" };
  if (handle === user.handle) return { available: true, reason: null };
  if (await handleTaken(env, handle, user.id)) return { available: false, reason: "handle_taken" };
  return { available: true, reason: null };
}

/** When the account may change its handle again (ms), or null when it may now. */
export const handleChangeableAt = (user: SessionUser) =>
  user.handle_changed_at === null ? null : user.handle_changed_at + HANDLE_DAYS * 24 * 60 * 60 * 1000;

/** Changes the signed-in account's handle, at most once in HANDLE_DAYS, and returns it. */
export async function changeHandle(env: Env, user: SessionUser, value: unknown, nowMs: number): Promise<string> {
  const handle = handleOf(value);
  if (handle === null) throw new HttpError(400, "bad_handle", "Use 3 to 20 lowercase letters, digits, _ . or -, starting and ending with a letter or digit.");
  if (handle === user.handle) return handle;
  const changeable = handleChangeableAt(user);
  if (changeable !== null && changeable > nowMs) throw new HttpError(429, "handle_too_soon", "A handle can be changed once in " + HANDLE_DAYS + " days.");
  if (await handleTaken(env, handle, user.id)) throw new HttpError(409, "handle_taken", "Someone already uses that handle.");
  await env.DB.prepare("UPDATE users SET handle = ?2, handle_changed_at = ?3, updated_at = ?3 WHERE id = ?1").bind(user.id, handle, nowMs).run();
  return handle;
}

/** A new account's handle: from its GitHub login, else its name (Korean romanized), always free. */
async function newHandle(env: Env, userId: number, identity: Identity): Promise<string> {
  return handleFor(env, userId, identity.provider === "github" ? identity.name : null, identity.suggestion ?? identity.name ?? "")
}

/** Hangul in Revised Romanization, syllable by syllable: initial, vowel and final letters. */
const INITIALS = ["g", "kk", "n", "d", "tt", "r", "m", "b", "pp", "s", "ss", "", "j", "jj", "ch", "k", "t", "p", "h"];
const VOWELS = ["a", "ae", "ya", "yae", "eo", "e", "yeo", "ye", "o", "wa", "wae", "oe", "yo", "u", "wo", "we", "wi", "yu", "eu", "ui", "i"];
const FINALS = ["", "k", "k", "k", "n", "n", "n", "t", "l", "k", "m", "p", "l", "l", "p", "l", "m", "p", "p", "t", "t", "ng", "t", "t", "k", "t", "p", "t"];

/**
 * A handle made from a name: Korean romanized, accents dropped, other letters and digits kept, the rest joined by "-",
 * cut to 20 at a syllable or letter; null when nothing usable is left (a name of emoji only, say).
 */
export function handleFrom(name: string): string | null {
  const pieces: string[] = [];
  for (const char of name.normalize("NFC")) {
    const code = char.codePointAt(0)! - 0xac00;
    if (code >= 0 && code < 11172) pieces.push(INITIALS[Math.floor(code / 588)]! + VOWELS[Math.floor((code % 588) / 28)]! + FINALS[code % 28]!);
    else {
      const plain = char.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
      pieces.push(/^[a-z0-9]+$/.test(plain) ? plain : "-");
    }
  }
  let handle = "";
  for (const piece of pieces) {
    if ((handle + piece).replace(/-+/g, "-").length > 20) break;
    handle = (handle + piece).replace(/-+/g, "-");
  }
  return handleOf(handle.replace(/^[-_.]+|[-_.]+$/g, ""));
}

/** The first of base, base2, base3 … that no account has and is not kept, shortening base to fit 20. */
async function freeHandle(env: Env, base: string, userId: number): Promise<string> {
  if (!(await handleTaken(env, base, userId))) return base;
  for (let n = 2; ; n++) {
    const handle = base.slice(0, 20 - String(n).length).replace(/[-_.]+$/, "") + n;
    if (!(await handleTaken(env, handle, userId))) return handle;
  }
}

/** A handle for an account from its GitHub login, else from its name, else a made-up one, always free. */
async function handleFor(env: Env, userId: number, github: string | null, name: string): Promise<string> {
  const base = (github ? handleOf(github) : null) ?? handleFrom(name) ?? "player" + (1000 + (userId % 9000));
  return freeHandle(env, base, userId);
}

/**
 * Accounts still on the placeholder handle the switch to handles gave them ("user" and their id) get one made from
 * their GitHub login or their name. Run by the daily job and when an account loads, so nobody has to pick one.
 */
export async function fillHandles(env: Env, onlyUserId: number | null = null) {
  const { results } = await env.DB.prepare(
    "SELECT u.id, u.login, (SELECT i.name FROM identities i WHERE i.user_id = u.id AND i.provider = 'github' ORDER BY i.created_at LIMIT 1) AS github " +
    "FROM users u WHERE u.handle = 'user' || u.id AND u.handle_changed_at IS NULL AND (?1 IS NULL OR u.id = ?1)",
  ).bind(onlyUserId).all<{ id: number; login: string; github: string | null }>();
  for (const row of results) {
    const handle = await handleFor(env, row.id, row.github, row.login);
    await env.DB.prepare("UPDATE users SET handle = ?2 WHERE id = ?1 AND handle = 'user' || id").bind(row.id, handle).run();
  }
  return results.length;
}
