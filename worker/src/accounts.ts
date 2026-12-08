import { type Identity, type Provider, type SessionUser, createSession } from "./auth";
import { hmacHex, hmacKey } from "./crypto";
import type { Env } from "./env";
import { HttpError } from "./http";
import { refreshTotals } from "./usage";

/**
 * Logins are 2 to 39 letters (of any language), digits and hyphens, starting and ending with a letter or digit.
 * Marks are allowed after the first character, for scripts such as Hindi and Thai that write vowels with them.
 */
/** 2 to 39 letters in any language, digits, hyphens, underscores and single spaces, starting and ending with a letter or digit. */
const LOGIN = /^[\p{L}\p{N}](?:[\p{L}\p{M}\p{N}_-]| (?! )){0,37}[\p{L}\p{M}\p{N}]$/u;
const MERGE_TOKEN_MS = 10 * 60 * 1000;

/** Checks a login in its composed (NFC) form, so the same name typed on different systems is one login. */
export function checkLogin(value: unknown): string {
  const login = typeof value === "string" ? value.normalize("NFC") : "";
  if (!LOGIN.test(login)) {
    throw new HttpError(400, "bad_login", "Use 2 to 39 letters, digits, hyphens, underscores or single spaces, starting and ending with a letter or digit.");
  }
  return login;
}

/** A login-shaped version of a name or email local part, as the start of a new account's login. */
export function loginSeed(text: string): string {
  const words = text.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "");
  const seed = [...words].slice(0, 30).join("").replace(/-+$/, "");
  return LOGIN.test(seed) ? seed : "user";
}

async function loginTaken(env: Env, login: string, exceptUserId = 0): Promise<boolean> {
  const row = await env.DB.prepare("SELECT 1 AS taken FROM users WHERE login = ?1 COLLATE NOCASE AND id != ?2").bind(login, exceptUserId).first();
  return row !== null;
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
    if (identity.provider === "github") {
      statements.push(env.DB.prepare(
        `UPDATE users SET login = ?2 WHERE id = ?1 AND login_source = 'github'
           AND NOT EXISTS (SELECT 1 FROM users o WHERE o.login = ?2 COLLATE NOCASE AND o.id != ?1)`,
      ).bind(userId, identity.name));
    }
    await env.DB.batch(statements);
  } else {
    const keepsGitHubLogin = identity.provider === "github" && LOGIN.test(identity.suggestion) && !(await loginTaken(env, identity.suggestion));
    const login = keepsGitHubLogin ? identity.suggestion : await freeLogin(env, loginSeed(identity.suggestion));
    const created = await env.DB.prepare(
      `INSERT INTO users (login, login_source, avatar_url, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?4) RETURNING id`,
    ).bind(login, keepsGitHubLogin ? "github" : "generated", identity.avatar_url, nowMs).first<{ id: number }>();
    userId = created!.id;
    await insertIdentity(env, userId, identity, nowMs).run();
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
  await env.DB.prepare("UPDATE users SET login = ?2, login_source = 'chosen', updated_at = ?3 WHERE id = ?1").bind(user.id, login, nowMs).run();
  return login;
}
