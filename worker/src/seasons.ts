/**
 * Monthly seasons. December 2026 is the first; a season's places are saved for good on the 3rd of the next month (UTC),
 * which leaves two days for late uploads. After that, new accounts, late uploads and people who leave the board change
 * nothing about it. Tiers are worked out by the clients from a place and the number of people on the board.
 */
import { utcDay } from "./dates";
import type { Env } from "./env";

export const FIRST_SEASON = "2026-12";
/** The day of the next month on which a season is saved. */
export const FINAL_DAY = 3;

/** The month after "YYYY-MM". */
export function nextMonth(season: string): string {
  const year = Number(season.slice(0, 4));
  const month = Number(season.slice(5, 7));
  return month === 12 ? (year + 1) + "-01" : year + "-" + String(month + 1).padStart(2, "0");
}

/** The seasons that should be saved by now, oldest first: from the first one up to the last whose saving day has come. */
export function seasonsDue(nowMs: number): string[] {
  const today = utcDay(nowMs);
  const due: string[] = [];
  for (let season = FIRST_SEASON; ; season = nextMonth(season)) {
    const savedOn = nextMonth(season) + "-" + String(FINAL_DAY).padStart(2, "0");
    if (savedOn > today) return due;
    due.push(season);
  }
}

/**
 * Saves every due season not saved yet. A place is the one the user had on that month's public token board; someone
 * who chose to stay off the board gets the place they would have had, as /v1/me shows it, counted on the board too.
 * Accounts an admin hid get none.
 */
export async function finalizeSeasons(env: Env, nowMs: number): Promise<string[]> {
  const saved = new Set(
    ((await env.DB.prepare("SELECT season FROM seasons").all<{ season: string }>()).results ?? []).map((row) => row.season),
  );
  const done: string[] = [];
  for (const season of seasonsDue(nowMs).filter((item) => !saved.has(item))) {
    const period = "m" + season;
    const listed = "v.hidden = 0 AND v.listed = 1";
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO season_results (season, user_id, rank, participants, tokens)
         SELECT ?1, t.user_id,
           1 + (SELECT COUNT(*) FROM period_totals p JOIN users v ON v.id = p.user_id
                WHERE p.period = ?2 AND ${listed} AND p.user_id != t.user_id
                  AND (p.tokens > t.tokens OR (p.tokens = t.tokens AND p.user_id < t.user_id))),
           (SELECT COUNT(*) FROM period_totals p JOIN users v ON v.id = p.user_id WHERE p.period = ?2 AND ${listed} AND p.tokens > 0)
             + CASE WHEN u.listed = 1 THEN 0 ELSE 1 END,
           t.tokens
         FROM period_totals t JOIN users u ON u.id = t.user_id
         WHERE t.period = ?2 AND t.tokens > 0 AND u.hidden = 0`,
      ).bind(season, period),
      env.DB.prepare(
        `INSERT INTO seasons (season, participants, finalized_at)
         SELECT ?1, (SELECT COUNT(*) FROM period_totals p JOIN users v ON v.id = p.user_id WHERE p.period = ?2 AND ${listed} AND p.tokens > 0), ?3`,
      ).bind(season, period, nowMs),
    ]);
    done.push(season);
  }
  return done;
}

/** The user's saved seasons, newest first. */
export async function seasonsOf(env: Env, userId: number) {
  const rows = await env.DB.prepare(
    "SELECT season, rank, participants, tokens FROM season_results WHERE user_id = ?1 ORDER BY season DESC LIMIT 24",
  ).bind(userId).all<{ season: string; rank: number; participants: number; tokens: number }>();
  return rows.results ?? [];
}
