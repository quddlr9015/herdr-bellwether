import type { Env } from "./env";
import { HttpError } from "./http";

/** A league holds at most this many people, so its whole board fits in the top 100 every board shows. */
export const MAX_MEMBERS = 100;
/** How many leagues one person can be in, counting the ones they made. */
export const MAX_LEAGUES = 20;
const NAME_MAX = 40;
/** Invite codes leave out letters and digits that look alike (I, L, O, U, 0, 1). */
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTVWXYZ23456789";
const CODE_LENGTH = 8;

interface LeagueRow {
  id: number;
  name: string;
  invite_code: string;
  owner: number;
  members: number;
}

/** What the caller sees of a league: `owner` says whether the caller made it. */
const LEAGUE_COLUMNS = `l.id, l.name, l.invite_code, l.owner_id = ?1 AS owner,
  (SELECT COUNT(*) FROM league_members c WHERE c.league_id = l.id) AS members`;

const present = (row: LeagueRow) => ({ id: row.id, name: row.name, invite_code: row.invite_code, owner: row.owner === 1, members: row.members });

export function newInviteCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  return Array.from(bytes, (byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length]).join("");
}

/** Reads an invite code as people paste it: any case, with a dash or spaces, or the whole invite link. */
export function parseInviteCode(input: unknown): string {
  const code = (typeof input === "string" ? input.trim().split("/").pop() ?? "" : "").toUpperCase().replace(/[\s-]/g, "");
  if (code.length !== CODE_LENGTH || [...code].some((char) => !CODE_ALPHABET.includes(char))) {
    throw new HttpError(400, "bad_invite_code", "That is not an invite code.");
  }
  return code;
}

export function parseLeagueName(input: unknown): string {
  const name = typeof input === "string" ? input.trim().replace(/\s+/g, " ") : "";
  if (name.length === 0 || name.length > NAME_MAX || /[\u0000-\u001f\u007f]/.test(name)) {
    throw new HttpError(400, "bad_league_name", `Name the league in 1 to ${NAME_MAX} characters.`);
  }
  return name;
}

/** The leagues the user is in, oldest membership first. */
export async function myLeagues(env: Env, userId: number) {
  const { results } = await env.DB.prepare(
    `SELECT ${LEAGUE_COLUMNS} FROM leagues l JOIN league_members m ON m.league_id = l.id AND m.user_id = ?1 ORDER BY m.joined_at ASC, l.id ASC`,
  ).bind(userId).all<LeagueRow>();
  return results.map(present);
}

async function leagueById(env: Env, userId: number, leagueId: number) {
  const row = await env.DB.prepare(`SELECT ${LEAGUE_COLUMNS} FROM leagues l WHERE l.id = ?2`).bind(userId, leagueId).first<LeagueRow>();
  return row ? present(row) : null;
}

async function checkRoom(env: Env, userId: number) {
  const mine = await env.DB.prepare("SELECT COUNT(*) AS leagues FROM league_members WHERE user_id = ?1").bind(userId).first<{ leagues: number }>();
  if ((mine?.leagues ?? 0) >= MAX_LEAGUES) throw new HttpError(409, "too_many_leagues", `You can be in at most ${MAX_LEAGUES} leagues.`);
}

/** Makes a league with the user as its owner and first member. */
export async function createLeague(env: Env, userId: number, name: string, nowMs: number) {
  await checkRoom(env, userId);
  const code = newInviteCode();
  // One batch is one transaction, so the league never exists without its owner in it.
  await env.DB.batch([
    env.DB.prepare("INSERT INTO leagues (name, owner_id, invite_code, created_at) VALUES (?1, ?2, ?3, ?4)").bind(name, userId, code, nowMs),
    env.DB.prepare("INSERT INTO league_members (league_id, user_id, joined_at) SELECT id, ?2, ?3 FROM leagues WHERE invite_code = ?1")
      .bind(code, userId, nowMs),
  ]);
  const created = await env.DB.prepare("SELECT id FROM leagues WHERE invite_code = ?1").bind(code).first<{ id: number }>();
  return (await leagueById(env, userId, created!.id))!;
}

/** Adds the user to the league with this invite code; joining one you are in already changes nothing. */
export async function joinLeague(env: Env, userId: number, code: string, nowMs: number) {
  const league = await env.DB.prepare(
    `SELECT l.id, EXISTS (SELECT 1 FROM league_members m WHERE m.league_id = l.id AND m.user_id = ?2) AS joined,
       (SELECT COUNT(*) FROM league_members c WHERE c.league_id = l.id) AS members
     FROM leagues l WHERE l.invite_code = ?1`,
  ).bind(code, userId).first<{ id: number; joined: number; members: number }>();
  if (!league) throw new HttpError(404, "no_league", "No league has that invite code.");
  if (league.joined === 0) {
    if (league.members >= MAX_MEMBERS) throw new HttpError(409, "league_full", `This league already has ${MAX_MEMBERS} people.`);
    await checkRoom(env, userId);
    await env.DB.prepare("INSERT OR IGNORE INTO league_members (league_id, user_id, joined_at) VALUES (?1, ?2, ?3)").bind(league.id, userId, nowMs).run();
  }
  return (await leagueById(env, userId, league.id))!;
}

/** Throws unless the user is in the league, so a league's board and code stay with its members. */
export async function requireMember(env: Env, userId: number, leagueId: number) {
  const member = await env.DB.prepare("SELECT 1 AS yes FROM league_members WHERE league_id = ?1 AND user_id = ?2").bind(leagueId, userId).first();
  if (!member) throw new HttpError(404, "not_found", "You are not in that league.");
}

/** A member leaves the league; when its owner leaves, the league is deleted for everyone. */
export async function leaveLeague(env: Env, userId: number, leagueId: number) {
  await requireMember(env, userId, leagueId);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM leagues WHERE id = ?1 AND owner_id = ?2").bind(leagueId, userId),
    env.DB.prepare("DELETE FROM league_members WHERE league_id = ?1 AND user_id = ?2").bind(leagueId, userId),
  ]);
}

/** Renames the league; only its owner can. */
export async function renameLeague(env: Env, userId: number, leagueId: number, name: string) {
  await requireMember(env, userId, leagueId);
  const { meta } = await env.DB.prepare("UPDATE leagues SET name = ?3 WHERE id = ?1 AND owner_id = ?2").bind(leagueId, userId, name).run();
  if (meta.changes === 0) throw new HttpError(403, "not_owner", "Only the league's owner can rename it.");
  return (await leagueById(env, userId, leagueId))!;
}
