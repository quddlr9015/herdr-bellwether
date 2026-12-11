import { loginKey } from "./accounts";
import { DAY_MS, type PeriodKind, dayStartMs, periodOf, utcDay } from "./dates";
import { avatarUrlOf } from "./avatars";
import type { Env } from "./env";
import type { Family } from "./pricing";
import { thresholdsOf } from "./seasons";

/** "all", or one model family. Family boards have no commits (a commit belongs to no one model). */
export type Board = "all" | Family;

const keyOf = (board: Board, key: string) => (board === "all" ? key : `${board}:${key}`);

export const METRICS = { cost: "cost_micros", tokens: "tokens", commits: "commits" } as const;
export type Metric = keyof typeof METRICS;

const TOP = 100;
const PROFILE_DAYS = 30;

/** Accounts that show on public boards: not hidden by an admin, not opted out by their owner. */
const PUBLIC = "u.hidden = 0 AND u.listed = 1";
/** Accounts whose country is public: they share it and chose to show their flag. Only these are on a country's board. */
const FLAGGED = "u.show_flag = 1 AND u.share_country = 1 AND u.country IS NOT NULL";
/** The condition that narrows a board to one country, whose code is bound at `slot`. */
const inCountry = (country: string | null, slot: number) => (country ? `AND ${FLAGGED} AND u.country = ?${slot}` : "");
/** The country's binding, present only on a country's board (SQLite refuses unused bindings). */
const countryBinding = (country: string | null) => (country ? [country] : []);

interface Totals {
  tokens: number;
  cost_micros: number;
  commits: number;
}

interface TotalsRow extends Totals {
  user_id: number;
  login: string;
  handle: string | null;
  /** Set only for accounts that chose to show their flag (and share their country). */
  flag: string | null;
  avatar_choice: string;
  avatar_version: number;
  avatar_url: string | null;
  /** The partner monster picked in the Monster skin, 0 to 6, or null. */
  partner: number | null;
  previous_rank: number | null;
  /** The GitHub login of a linked GitHub sign-in, for a link to the GitHub profile; null for Google-only accounts. */
  github: string | null;
  /** When any of the account's machines last uploaded, in ms; null before any upload. */
  seen_at: number | null;
}

const present = (row: Totals) => ({ cost_usd: row.cost_micros / 1e6, tokens: row.tokens, commits: row.commits });

/**
 * A running app uploads today's totals every 10 minutes, even unchanged; an account that uploaded within this window
 * has the app open now.
 */
const ONLINE_WINDOW_MS = 15 * 60 * 1000;

/** One board line: its place from the row's position, which the query orders, after `offset` places. */
const entryOf = (origin: string, offset = 0) => (row: TotalsRow, index: number) => ({
  rank: offset + index + 1,
  previous_rank: row.previous_rank,
  login: row.login,
  handle: row.handle,
  avatar_url: avatarUrlOf(origin, { id: row.user_id, ...row }),
  country: row.flag,
  github: row.github,
  partner: row.partner,
  online: (row.seen_at ?? 0) > Date.now() - ONLINE_WINDOW_MS,
  ...present(row),
});

/** The period of the same kind just before the one containing `day`. */
function previousPeriod(kind: PeriodKind, day: string) {
  const start = dayStartMs(periodOf(kind, day).from) ?? 0;
  return periodOf(kind, utcDay(start - DAY_MS));
}

/** A page of a board is this many places at most. */
export const PAGE = TOP;
/** How many places above and below yours the summary of a board shows. */
const AROUND = 2;

/**
 * Board lines in place order, `limit` of them after `offset` places, over the accounts `who` admits (a condition on
 * `u` and `t` whose bindings start at ?3), each with its place in the period before.
 */
function boardRows(env: Env, column: string, who: string, whoBindings: unknown[], period: string, previous: string, limit: number, offset: number) {
  return env.DB.prepare(
    `WITH before AS (
       SELECT t.user_id, ROW_NUMBER() OVER (ORDER BY t.${column} DESC, t.user_id ASC) AS place
       FROM period_totals t JOIN users u ON u.id = t.user_id
       WHERE t.period = ?2 AND ${who} AND t.${column} > 0)
     SELECT t.user_id, u.login, u.handle, u.avatar_url, t.tokens, t.cost_micros, t.commits, before.place AS previous_rank,
       CASE WHEN ${FLAGGED} THEN u.country END AS flag, u.avatar_choice, u.avatar_version, u.partner,
       (SELECT i.name FROM identities i WHERE i.user_id = t.user_id AND i.provider = 'github' ORDER BY i.created_at LIMIT 1) AS github,
       (SELECT MAX(d.updated_at) FROM device_days d WHERE d.user_id = t.user_id) AS seen_at
     FROM period_totals t JOIN users u ON u.id = t.user_id LEFT JOIN before ON before.user_id = t.user_id
     WHERE t.period = ?1 AND ${who} AND t.${column} > 0
     ORDER BY t.${column} DESC, t.user_id ASC LIMIT ${limit} OFFSET ${offset}`,
  ).bind(period, previous, ...whoBindings);
}

/** Who is on a public board: public accounts, and with `country` only those in it who show their flag. */
const publicBoard = (country: string | null) => `${PUBLIC} ${inCountry(country, 3)}`;

/**
 * A page of 100 places for a period, from `offset` (0 for the top), over everyone or, with `country`, over the people in it who show their flag.
 * `countries` lists every country with such people on this board, for picking one.
 */
export async function leaderboard(
  env: Env, origin: string, kind: PeriodKind, metric: Metric, day: string, board: Board = "all", country: string | null = null, offset = 0,
) {
  const period = periodOf(kind, day);
  const previous = previousPeriod(kind, day);
  const column = METRICS[metric];
  const [top, count, flagged] = await env.DB.batch<TotalsRow | { participants: number } | CountryCount>([
    boardRows(env, column, publicBoard(country), countryBinding(country), keyOf(board, period.key), keyOf(board, previous.key), PAGE, offset),
    env.DB.prepare(
      `SELECT COUNT(*) AS participants FROM period_totals t JOIN users u ON u.id = t.user_id
       WHERE t.period = ?1 AND ${PUBLIC} AND t.${column} > 0 ${inCountry(country, 2)}`,
    ).bind(keyOf(board, period.key), ...countryBinding(country)),
    env.DB.prepare(
      `SELECT u.country, COUNT(*) AS participants FROM period_totals t JOIN users u ON u.id = t.user_id
       WHERE t.period = ?1 AND ${PUBLIC} AND t.${column} > 0 AND ${FLAGGED}
       GROUP BY u.country ORDER BY participants DESC, u.country ASC`,
    ).bind(keyOf(board, period.key)),
  ]);
  const rows = (top?.results ?? []) as TotalsRow[];
  return {
    period,
    metric,
    family: board,
    country,
    participants: (count?.results?.[0] as { participants: number } | undefined)?.participants ?? 0,
    countries: (flagged?.results ?? []) as CountryCount[],
    offset,
    entries: rows.map(entryOf(origin, offset)),
    // A month is a season: its token thresholds for Iron to Diamond, or null when it goes by place alone.
    thresholds: kind === "month" ? await thresholdsOf(env, period.from.slice(0, 7)) : null,
  };
}

/**
 * A league's board: its top 100 members with usage in the period, and the lines around yours however far down.
 * Members show here even when they keep off the public boards, because joining a league shows you to its members.
 * `mine` is the caller's totals and place, a place of null meaning no usage in this metric.
 */
export async function leagueBoard(
  env: Env, origin: string, leagueId: number, userId: number, kind: PeriodKind, metric: Metric, day: string, board: Board = "all",
) {
  const period = periodOf(kind, day);
  const previous = previousPeriod(kind, day);
  const column = METRICS[metric];
  const members = `u.hidden = 0 AND t.user_id IN (SELECT user_id FROM league_members WHERE league_id = ?3)`;
  const key = keyOf(board, period.key);
  const [top, own, count] = await env.DB.batch<TotalsRow | Totals | { participants: number }>([
    boardRows(env, column, members, [leagueId], key, keyOf(board, previous.key), TOP, 0),
    env.DB.prepare("SELECT tokens, cost_micros, commits FROM period_totals WHERE period = ?1 AND user_id = ?2").bind(key, userId),
    env.DB.prepare(`SELECT COUNT(*) AS participants FROM period_totals t JOIN users u ON u.id = t.user_id WHERE t.period = ?1 AND ${members.replace("?3", "?2")} AND t.${column} > 0`)
      .bind(key, leagueId),
  ]);
  const rows = (top?.results ?? []) as TotalsRow[];
  const totals = ((own?.results ?? [])[0] as Totals | undefined) ?? { tokens: 0, cost_micros: 0, commits: 0 };
  const participants = (count?.results?.[0] as { participants: number } | undefined)?.participants ?? rows.length;
  // Your place, counted when it is past the top 100, and the lines around it for the board's summary.
  let rank: number | null = rows.findIndex((row) => row.user_id === userId) + 1 || null;
  const value = totals[column];
  if (rank === null && value > 0) {
    const ahead = await env.DB.prepare(
      `SELECT COUNT(*) AS ahead FROM period_totals t JOIN users u ON u.id = t.user_id
       WHERE t.period = ?1 AND ${members.replace("?3", "?4")} AND t.user_id != ?3 AND (t.${column} > ?2 OR (t.${column} = ?2 AND t.user_id < ?3))`,
    ).bind(key, value, userId, leagueId).first<{ ahead: number }>();
    rank = (ahead?.ahead ?? 0) + 1;
  }
  let nearby: ReturnType<ReturnType<typeof entryOf>>[] = [];
  if (rank !== null) {
    const offset = Math.max(0, rank - 1 - AROUND);
    const lines = await boardRows(env, column, members, [leagueId], key, keyOf(board, previous.key), AROUND * 2 + 1, offset).all<TotalsRow>();
    nearby = (lines.results ?? []).map(entryOf(origin, offset));
  }
  return {
    period,
    metric,
    family: board,
    participants,
    entries: rows.map(entryOf(origin)),
    mine: { rank, ...present(totals), nearby },
  };
}

interface CountryCount {
  country: string;
  participants: number;
}

/** A country appears only once this many public accounts in it have usage in the period. */
export const MIN_COUNTRY_MEMBERS = 3;

interface CountryRow {
  country: string;
  members: number;
  tokens: number;
  cost_micros: number;
}

interface CountryFamilyRow {
  country: string;
  family: string;
  tokens: number;
  cost_micros: number;
}

/** Accounts counted toward a country's totals in a period: public, sharing a known country, with usage. */
const COUNTED = `${PUBLIC} AND u.share_country = 1 AND u.country IS NOT NULL`;

/**
 * Usage summed per country over its public members, split by model family. Countries with fewer
 * than MIN_COUNTRY_MEMBERS members are left out, so no total is one person's.
 */
export async function countries(env: Env, kind: PeriodKind, day: string) {
  const period = periodOf(kind, day);
  const [totals, families] = await env.DB.batch<CountryRow | CountryFamilyRow>([
    env.DB.prepare(
      `SELECT u.country, COUNT(*) AS members, SUM(t.tokens) AS tokens, SUM(t.cost_micros) AS cost_micros
       FROM period_totals t JOIN users u ON u.id = t.user_id
       WHERE t.period = ?1 AND ${COUNTED} AND t.tokens > 0
       GROUP BY u.country HAVING COUNT(*) >= ?2
       ORDER BY tokens DESC, u.country ASC`,
    ).bind(period.key, MIN_COUNTRY_MEMBERS),
    // Family rows are keyed "<family>:<period>"; only members counted above (usage in the period) are summed.
    env.DB.prepare(
      `SELECT u.country, substr(f.period, 1, instr(f.period, ':') - 1) AS family,
         SUM(f.tokens) AS tokens, SUM(f.cost_micros) AS cost_micros
       FROM period_totals f JOIN users u ON u.id = f.user_id
       JOIN period_totals t ON t.user_id = f.user_id AND t.period = ?1 AND t.tokens > 0
       WHERE f.period LIKE '%:' || ?1 AND ${COUNTED} AND f.tokens > 0
       GROUP BY u.country, family`,
    ).bind(period.key),
  ]);
  const byCountry = new Map<string, Record<string, { tokens: number; cost_usd: number }>>();
  for (const row of (families?.results ?? []) as CountryFamilyRow[]) {
    const split = byCountry.get(row.country) ?? {};
    split[row.family] = { tokens: row.tokens, cost_usd: row.cost_micros / 1e6 };
    byCountry.set(row.country, split);
  }
  return {
    period,
    min_members: MIN_COUNTRY_MEMBERS,
    countries: ((totals?.results ?? []) as CountryRow[]).map((row, index) => ({
      rank: index + 1,
      country: row.country,
      members: row.members,
      tokens: row.tokens,
      cost_usd: row.cost_micros / 1e6,
      families: byCountry.get(row.country) ?? {},
    })),
  };
}

/**
 * Everything the user has uploaded, from the months kept for good (daily rows go after 400 days, months stay): tokens,
 * estimated cost and the first month with usage. Uploads reach back about 40 days before an account's first upload.
 */
export async function lifetime(env: Env, userId: number) {
  const row = await env.DB.prepare(
    `SELECT COALESCE(SUM(tokens), 0) AS tokens, COALESCE(SUM(cost_micros), 0) AS cost_micros, MIN(substr(period, 2)) AS since
     FROM period_totals WHERE user_id = ?1 AND period GLOB 'm[0-9][0-9][0-9][0-9]-[0-9][0-9]' AND tokens > 0`,
  ).bind(userId).first<{ tokens: number; cost_micros: number; since: string | null }>();
  return { tokens: row?.tokens ?? 0, cost_usd: (row?.cost_micros ?? 0) / 1e6, since: row?.since ?? null };
}

/**
 * The signed-in user's totals and place, over everyone or one country's board, and the places around it (`nearby`:
 * up to two above and two below, with yours), so a summary of a board can show them however far down they are.
 * Someone who keeps off the public boards has the place they would have, and is not among the nearby lines. Rank is
 * null when the user has nothing in this metric, or is not on that country's board (it lists only people showing their flag).
 */
export async function standing(
  env: Env, origin: string, userId: number, kind: PeriodKind, metric: Metric, day: string, board: Board = "all", country: string | null = null,
) {
  const period = periodOf(kind, day);
  const key = keyOf(board, period.key);
  const column = METRICS[metric];
  const mine = await env.DB.prepare("SELECT tokens, cost_micros, commits FROM period_totals WHERE period = ?1 AND user_id = ?2")
    .bind(key, userId).first<Totals>();
  const totals = mine ?? { tokens: 0, cost_micros: 0, commits: 0 };
  const value = totals[column];
  const onBoard = country === null ||
    (await env.DB.prepare(`SELECT 1 AS yes FROM users u WHERE u.id = ?1 AND ${FLAGGED} AND u.country = ?2`).bind(userId, country).first()) !== null;
  let rank: number | null = null;
  if (value > 0 && onBoard) {
    const ahead = await env.DB.prepare(
      `SELECT COUNT(*) AS ahead FROM period_totals t JOIN users u ON u.id = t.user_id
       WHERE t.period = ?1 AND ${PUBLIC} AND t.user_id != ?3 AND (t.${column} > ?2 OR (t.${column} = ?2 AND t.user_id < ?3)) ${inCountry(country, 4)}`,
    ).bind(key, value, userId, ...countryBinding(country)).first<{ ahead: number }>();
    rank = (ahead?.ahead ?? 0) + 1;
  }
  let nearby: ReturnType<ReturnType<typeof entryOf>>[] = [];
  if (rank !== null) {
    // Off the public boards, you are not among their lines: those from your place on come one place lower.
    const listed = (await env.DB.prepare(`SELECT 1 AS yes FROM users u WHERE u.id = ?1 AND ${PUBLIC}`).bind(userId).first()) !== null;
    const offset = Math.max(0, rank - 1 - AROUND);
    const previous = previousPeriod(kind, day);
    const rows = await boardRows(env, column, publicBoard(country), countryBinding(country), key, keyOf(board, previous.key), AROUND * 2 + (listed ? 1 : 0), offset).all<TotalsRow>();
    nearby = (rows.results ?? []).map(entryOf(origin, offset)).map((line) => (!listed && line.rank >= rank! ? { ...line, rank: line.rank + 1 } : line));
  }
  return { period, metric, family: board, country, rank, ...present(totals), nearby };
}

/** A public account's last 30 days and its week and month totals, by its login or its handle, or null when it is not public. */
export async function profile(env: Env, origin: string, login: string, nowMs: number) {
  const user = await env.DB.prepare(
    `SELECT u.id, u.login, u.handle, u.avatar_url, u.avatar_choice, u.avatar_version, u.created_at FROM users u
     WHERE (u.login_key = ?1 OR u.handle = ?2) AND ${PUBLIC} ORDER BY u.handle = ?2 DESC LIMIT 1`,
  ).bind(loginKey(login), login.replace(/^@/, "").toLowerCase()).first<{ id: number; login: string; handle: string | null; avatar_url: string | null; avatar_choice: string; avatar_version: number; created_at: number }>();
  if (!user) return null;
  const today = utcDay(nowMs);
  const from = utcDay(nowMs - (PROFILE_DAYS - 1) * DAY_MS);
  const week = periodOf("week", today).key;
  const month = periodOf("month", today).key;
  const { results } = await env.DB.prepare(
    `SELECT period, tokens, cost_micros, commits FROM period_totals
     WHERE user_id = ?1 AND ((period BETWEEN ?2 AND ?3) OR period IN (?4, ?5))`,
  ).bind(user.id, `d${from}`, `d${today}`, week, month).all<Totals & { period: string }>();
  const byPeriod = new Map(results.map((row) => [row.period, row]));
  const empty = { tokens: 0, cost_micros: 0, commits: 0 };
  const days = Array.from({ length: PROFILE_DAYS }, (_, i) => {
    const day = utcDay(nowMs - (PROFILE_DAYS - 1 - i) * DAY_MS);
    return { day, ...present(byPeriod.get(`d${day}`) ?? empty) };
  });
  return {
    login: user.login,
    handle: user.handle,
    avatar_url: avatarUrlOf(origin, user),
    joined: new Date(user.created_at).toISOString().slice(0, 10),
    week: present(byPeriod.get(week) ?? empty),
    month: present(byPeriod.get(month) ?? empty),
    days,
  };
}




