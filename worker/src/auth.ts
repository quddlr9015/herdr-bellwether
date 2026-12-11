import { AVATAR_CHOICES, type AvatarChoice } from "./avatars";
import { randomToken, sha256Hex } from "./crypto";
import { DAY_MS } from "./dates";
import type { Env } from "./env";
import { HttpError } from "./http";

const SESSION_PREFIX = "htr_";
const SESSION_DAYS = 180;
const RENEW_WITHIN_DAYS = 30;
const MAX_SESSIONS_PER_USER = 20;
const USER_AGENT = "herdr-token-rank";
const DEVICE_GRANT = "urn:ietf:params:oauth:grant-type:device_code";

export const PROVIDERS = ["github", "google"] as const;
export type Provider = (typeof PROVIDERS)[number];

export interface SessionUser {
  id: number;
  login: string;
  /** The account's own name, lowercase letters and digits; the login is the name it shows. */
  handle: string;
  /** When the handle was last changed by its owner (ms), or null while it is the one given out. */
  handle_changed_at: number | null;
  /** 'github' follows the GitHub login, 'chosen' was picked by the owner, 'generated' was made up at sign-up. */
  login_source: string;
  avatar_url: string | null;
  listed: boolean;
  share_commits: boolean;
  share_country: boolean;
  show_flag: boolean;
  country: string | null;
  avatar_choice: string;
  avatar_version: number;
  has_custom_avatar: boolean;
  /** The partner monster picked in the Monster skin, 0 to 6, or null. */
  partner: number | null;
  tokenHash: string;
}

/** Who approved a device flow, as the provider reports it. `suggestion` seeds the login of a new account. */
export interface Identity {
  provider: Provider;
  subject: string;
  /** What the owner recognises it by: the GitHub login or the Google name. */
  name: string;
  avatar_url: string | null;
  suggestion: string;
}

export type PollResult =
  | { status: "pending" | "expired" | "denied" }
  | { status: "slow_down"; interval?: number }
  | { status: "approved"; identity: Identity };

/** Sign-in providers this deployment can use; Google needs its client id and secret. */
export function providersOf(env: Env): Provider[] {
  return env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET ? ["github", "google"] : ["github"];
}

/** A provider from a request body; clients from before Google send none and mean GitHub. */
export function parseProvider(env: Env, value: unknown): Provider {
  const provider = value ?? "github";
  if (!(PROVIDERS as readonly unknown[]).includes(provider)) throw new HttpError(400, "bad_provider");
  if (!providersOf(env).includes(provider as Provider)) throw new HttpError(400, "provider_unavailable", "This server does not offer that sign-in.");
  return provider as Provider;
}

/** Posts a form and reads the JSON answer. OAuth servers answer device-flow states as 4xx JSON, so only 5xx and non-JSON fail. */
async function postForm(service: string, url: string, form: Record<string, string>): Promise<Record<string, unknown>> {
  const response = await fetch(url, {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/x-www-form-urlencoded", "user-agent": USER_AGENT },
    body: new URLSearchParams(form),
  });
  const failed = new HttpError(502, service + "_unavailable", service + " answered " + response.status + ".");
  if (response.status >= 500) throw failed;
  try {
    return (await response.json()) as Record<string, unknown>;
  } catch {
    throw failed;
  }
}

/** Starts the provider's device flow. The person enters `user_code` at `verification_uri`. */
export async function startDeviceFlow(env: Env, provider: Provider) {
  const reply = provider === "google"
    ? await postForm("google", "https://oauth2.googleapis.com/device/code", { client_id: env.GOOGLE_CLIENT_ID!, scope: "openid email profile" })
    : await postForm("github", "https://github.com/login/device/code", { client_id: env.GITHUB_CLIENT_ID, scope: "" });
  if (typeof reply.device_code !== "string") throw new HttpError(502, provider + "_unavailable", String(reply.error ?? "no device code"));
  return {
    provider,
    device_code: reply.device_code,
    user_code: reply.user_code,
    // Google calls it verification_url.
    verification_uri: reply.verification_uri ?? reply.verification_url,
    expires_in: reply.expires_in,
    interval: reply.interval,
  };
}

/** The device-flow states both providers share, or null once there is a token. */
function pendingState(reply: Record<string, unknown>): PollResult | null {
  if (reply.error === "authorization_pending") return { status: "pending" };
  if (reply.error === "slow_down") return { status: "slow_down", interval: reply.interval as number | undefined };
  if (reply.error === "expired_token") return { status: "expired" };
  if (reply.error === "access_denied") return { status: "denied" };
  if (typeof reply.access_token !== "string") throw new HttpError(400, "device_flow_failed", String(reply.error ?? "no token"));
  return null;
}

/** One poll of the device flow. On approval it says who signed in and drops the provider's token. */
export async function pollDeviceFlow(env: Env, ctx: ExecutionContext, provider: Provider, deviceCode: string): Promise<PollResult> {
  if (provider === "google") {
    const reply = await postForm("google", "https://oauth2.googleapis.com/token", {
      client_id: env.GOOGLE_CLIENT_ID!, client_secret: env.GOOGLE_CLIENT_SECRET!, device_code: deviceCode, grant_type: DEVICE_GRANT,
    });
    const state = pendingState(reply);
    if (state) return state;
    ctx.waitUntil(postForm("google", "https://oauth2.googleapis.com/revoke", { token: reply.access_token as string })
      .catch((error) => console.error("google revoke failed", String(error))));
    return { status: "approved", identity: googleIdentity(String(reply.id_token ?? "")) };
  }
  const reply = await postForm("github", "https://github.com/login/oauth/access_token", {
    client_id: env.GITHUB_CLIENT_ID, device_code: deviceCode, grant_type: DEVICE_GRANT,
  });
  const state = pendingState(reply);
  if (state) return state;
  const accessToken = reply.access_token as string;
  const user = await fetchGitHubUser(accessToken);
  ctx.waitUntil(revokeGitHubToken(env, accessToken).catch((error) => console.error("token revoke failed", String(error))));
  return {
    status: "approved",
    identity: { provider: "github", subject: String(user.id), name: user.login, avatar_url: user.avatar_url ?? null, suggestion: user.login },
  };
}

/**
 * Who signed in, from the ID token in Google's token reply. It came straight from Google over TLS,
 * so its claims are read without checking the signature (OpenID Connect Core 3.1.3.7).
 */
export function googleIdentity(idToken: string): Identity {
  let claims: { sub?: unknown; name?: unknown; picture?: unknown; email?: unknown };
  try {
    const base64 = idToken.split(".")[1]!.replace(/-/g, "+").replace(/_/g, "/");
    claims = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))));
  } catch {
    throw new HttpError(502, "google_unavailable", "Google sent no readable ID token.");
  }
  if (typeof claims.sub !== "string" || !claims.sub) throw new HttpError(502, "google_unavailable", "Google sent no account id.");
  const name = typeof claims.name === "string" ? claims.name : "";
  const email = typeof claims.email === "string" ? claims.email : "";
  return {
    provider: "google",
    subject: claims.sub,
    name: name || email.split("@")[0] || "Google",
    avatar_url: typeof claims.picture === "string" && claims.picture.startsWith("https://") ? claims.picture : null,
    // The email's local part reads most like a login; the email itself is not stored.
    suggestion: email.split("@")[0] || name,
  };
}

interface GitHubUser {
  id: number;
  login: string;
  avatar_url?: string;
}

async function fetchGitHubUser(accessToken: string): Promise<GitHubUser> {
  const response = await fetch("https://api.github.com/user", {
    headers: {
      authorization: `Bearer ${accessToken}`,
      accept: "application/vnd.github+json",
      "x-github-api-version": "2022-11-28",
      "user-agent": USER_AGENT,
    },
  });
  if (!response.ok) throw new HttpError(502, "github_unavailable", `GitHub user lookup answered ${response.status}.`);
  const user = (await response.json()) as GitHubUser;
  if (!Number.isSafeInteger(user.id) || typeof user.login !== "string") throw new HttpError(502, "github_unavailable");
  return user;
}

/** The GitHub token is only needed to learn who signed in; drop it at GitHub too when we can. */
async function revokeGitHubToken(env: Env, accessToken: string): Promise<void> {
  if (!env.GITHUB_CLIENT_SECRET) return;
  await fetch(`https://api.github.com/applications/${env.GITHUB_CLIENT_ID}/token`, {
    method: "DELETE",
    headers: {
      authorization: `Basic ${btoa(`${env.GITHUB_CLIENT_ID}:${env.GITHUB_CLIENT_SECRET}`)}`,
      accept: "application/vnd.github+json",
      "user-agent": USER_AGENT,
    },
    body: JSON.stringify({ access_token: accessToken }),
  });
}

/** A new session for the account, keeping only its newest MAX_SESSIONS_PER_USER. */
export async function createSession(env: Env, userId: number, nowMs: number): Promise<string> {
  const token = randomToken(SESSION_PREFIX);
  const tokenHash = await sha256Hex(token);
  await env.DB.batch([
    env.DB.prepare("INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?1, ?2, ?3, ?4)")
      .bind(tokenHash, userId, nowMs, nowMs + SESSION_DAYS * DAY_MS),
    env.DB.prepare(
      `DELETE FROM sessions WHERE user_id = ?1 AND token_hash NOT IN
         (SELECT token_hash FROM sessions WHERE user_id = ?1 ORDER BY created_at DESC LIMIT ?2)`,
    ).bind(userId, MAX_SESSIONS_PER_USER),
  ]);
  return token;
}

/** The signed-in user for a `Bearer htr_…` header. Renews sessions that are close to expiring. */
export async function requireUser(request: Request, env: Env, nowMs: number): Promise<SessionUser> {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer (htr_[A-Za-z0-9_-]{43})$/.exec(header);
  if (!match?.[1]) throw new HttpError(401, "unauthorized");
  const tokenHash = await sha256Hex(match[1]);
  const row = await env.DB.prepare(
    `SELECT s.expires_at, u.id, u.login, u.handle, u.handle_changed_at, u.login_source, u.avatar_url, u.listed, u.share_commits, u.share_country, u.show_flag, u.country,
       u.avatar_choice, u.avatar_version, u.custom_avatar IS NOT NULL AS has_custom_avatar, u.partner FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?1`,
  ).bind(tokenHash).first<{ expires_at: number; id: number; login: string; handle: string; handle_changed_at: number | null; login_source: string; avatar_url: string | null; listed: number; share_commits: number; share_country: number; show_flag: number; country: string | null;
    avatar_choice: string; avatar_version: number; has_custom_avatar: number; partner: number | null }>();
  if (!row || row.expires_at <= nowMs) throw new HttpError(401, "unauthorized");
  if (row.expires_at - nowMs < RENEW_WITHIN_DAYS * DAY_MS) {
    await env.DB.prepare("UPDATE sessions SET expires_at = ?2 WHERE token_hash = ?1")
      .bind(tokenHash, nowMs + SESSION_DAYS * DAY_MS).run();
  }
  return {
    id: row.id,
    login: row.login,
    handle: row.handle,
    handle_changed_at: row.handle_changed_at,
    login_source: row.login_source,
    avatar_url: row.avatar_url,
    listed: row.listed === 1,
    share_commits: row.share_commits === 1,
    share_country: row.share_country === 1,
    show_flag: row.show_flag === 1,
    country: row.country,
    avatar_choice: row.avatar_choice,
    avatar_version: row.avatar_version,
    has_custom_avatar: row.has_custom_avatar === 1,
    partner: row.partner,
    tokenHash,
  };
}

/** How many partner monsters the Monster skin has. */
const PARTNERS = 7;

/** Applies the owner's settings. Turning commit sharing off forgets the commits already sent. */
export async function updateSettings(env: Env, user: SessionUser, body: unknown, nowMs: number) {
  const { listed, share_commits: shareCommits, share_country: shareCountry, show_flag: showFlag, avatar, partner } =
    (body ?? {}) as { listed?: unknown; share_commits?: unknown; share_country?: unknown; show_flag?: unknown; avatar?: unknown; partner?: unknown };
  if (partner !== undefined && partner !== null && !(Number.isInteger(partner) && (partner as number) >= 0 && (partner as number) < PARTNERS)) {
    throw new HttpError(400, "bad_settings", "partner must be a monster from 0 to " + (PARTNERS - 1) + ", or null.");
  }
  if (avatar !== undefined && !(AVATAR_CHOICES as readonly unknown[]).includes(avatar)) {
    throw new HttpError(400, "bad_settings", "avatar must be github, custom or initials.");
  }
  if (avatar === "custom" && !user.has_custom_avatar) throw new HttpError(400, "no_avatar", "Upload a picture first.");
  if ([listed, shareCommits, shareCountry, showFlag].some((value) => value !== undefined && typeof value !== "boolean")) {
    throw new HttpError(400, "bad_settings", "listed, share_commits, share_country and show_flag must be booleans.");
  }
  const next = {
    listed: (listed as boolean | undefined) ?? user.listed,
    share_commits: (shareCommits as boolean | undefined) ?? user.share_commits,
    share_country: (shareCountry as boolean | undefined) ?? user.share_country,
    show_flag: (showFlag as boolean | undefined) ?? user.show_flag,
    avatar: (avatar as AvatarChoice | undefined) ?? (user.avatar_choice as AvatarChoice),
    partner: partner === undefined ? user.partner : (partner as number | null),
  };
  const statements = [
    // Turning country sharing off also forgets the country; the next upload records it again once it is back on.
    env.DB.prepare(
      `UPDATE users SET listed = ?2, share_commits = ?3, share_country = ?4, show_flag = ?6, avatar_choice = ?7, partner = ?8,
         country = CASE WHEN ?4 = 1 THEN country ELSE NULL END, updated_at = ?5 WHERE id = ?1`,
    ).bind(user.id, next.listed ? 1 : 0, next.share_commits ? 1 : 0, next.share_country ? 1 : 0, nowMs, next.show_flag ? 1 : 0, next.avatar, next.partner),
  ];
  if (!next.share_commits) {
    statements.push(
      env.DB.prepare("DELETE FROM commit_marks WHERE user_id = ?1").bind(user.id),
      env.DB.prepare("UPDATE period_totals SET commits = 0, updated_at = ?2 WHERE user_id = ?1").bind(user.id, nowMs),
    );
  }
  await env.DB.batch(statements);
  return next;
}

export async function endSession(env: Env, user: SessionUser): Promise<void> {
  await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?1").bind(user.tokenHash).run();
}

/** Removes the account and everything uploaded for it (sessions and totals cascade). */
export async function deleteAccount(env: Env, user: SessionUser): Promise<void> {
  await env.DB.prepare("DELETE FROM users WHERE id = ?1").bind(user.id).run();
}
