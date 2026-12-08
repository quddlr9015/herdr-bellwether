/**
 * Monthly seasons. December 2026 is the first; a season's places are saved for good on the 3rd of the next month (UTC),
 * which leaves two days for late uploads. After that, new accounts, late uploads and people who leave the board change
 * nothing about it.
 *
 * Tiers: December 2026 goes by place alone (Gold the top 50%, Challenger the top 1%). From January 2027, Iron to Diamond
 * go by this month's tokens against thresholds worked out from the season before when it is saved, rounded to readable
 * numbers and fixed for the whole season; Master and up still need Diamond's tokens and a place in the top 6, 3 or 1%.
 */
import { utcDay } from "./dates";
import type { Env } from "./env";

export const FIRST_SEASON = "2026-12";
/** The day of the next month on which a season is saved. */
export const FINAL_DAY = 3;
/** Share of the board each tier reaches, Iron to Challenger. */
export const TIER_TOPS = [1, 0.88, 0.7, 0.5, 0.35, 0.22, 0.12, 0.06, 0.03, 0.01] as const;
export const DIAMOND = 6;
/** Below this many people a season's spread is too thin to set the next one's thresholds; the old ones carry over. */
export const MIN_SAMPLE = 30;
/** Readable steps for a threshold: the nearest of these times a power of ten. */
const STEPS = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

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

/** The nearest readable number: 1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6 or 8 times a power of ten. */
export function readable(value: number): number {
  if (value <= 0) return 0;
  const power = Math.pow(10, Math.floor(Math.log10(value)));
  const scaled = value / power;
  const step = STEPS.reduce((best, candidate) => (Math.abs(candidate - scaled) < Math.abs(best - scaled) ? candidate : best));
  return Math.round(step * power);
}

/** The next readable number above `value`. */
function readableAbove(value: number): number {
  const power = Math.pow(10, Math.floor(Math.log10(value)));
  const step = STEPS.find((candidate) => candidate * power > value) ?? 10;
  return Math.round(step * power);
}

/**
 * Thresholds from a season's tokens, highest first, one per person on the board: for each of Bronze to Diamond, the
 * tokens of the lowest place that tier reached, made readable and kept rising so every tier stays reachable.
 */
export function thresholdsFrom(tokensHighFirst: number[]): number[] {
  const count = tokensHighFirst.length;
  const thresholds = [0];
  for (let tier = 1; tier <= DIAMOND; tier++) {
    const place = Math.max(1, Math.floor(TIER_TOPS[tier]! * count));
    let minimum = Math.max(1, readable(tokensHighFirst[place - 1]!));
    if (minimum <= thresholds[tier - 1]!) minimum = readableAbove(thresholds[tier - 1]!);
    thresholds.push(minimum);
  }
  return thresholds;
}

/** The lowest place a tier reaches on a board of `participants`; first place always reaches every tier. */
const cutoff = (tier: number, participants: number) => Math.max(1, Math.floor(TIER_TOPS[tier]! * participants));

/** A tier from a place alone, as in a season without thresholds. */
export function tierByPlace(rank: number, participants: number): number {
  let tier = 0;
  for (let index = 1; index < TIER_TOPS.length; index++) if (rank <= cutoff(index, participants)) tier = index;
  return tier;
}

/** A tier from this month's tokens and place: tokens up to Diamond, then place for Master and up. */
export function tierOf(tokens: number, rank: number, participants: number, thresholds: number[] | null): number {
  if (!thresholds) return tierByPlace(rank, participants);
  let tier = 0;
  for (let index = 1; index <= DIAMOND; index++) if (tokens >= thresholds[index]!) tier = index;
  return tier < DIAMOND ? tier : Math.max(DIAMOND, tierByPlace(rank, participants));
}

/** A season's thresholds, or null for one that goes by place. */
export async function thresholdsOf(env: Env, season: string): Promise<number[] | null> {
  const row = await env.DB.prepare("SELECT thresholds FROM season_thresholds WHERE season = ?1").bind(season).first<{ thresholds: string }>();
  return row ? (JSON.parse(row.thresholds) as number[]) : null;
}

/**
 * Saves every due season not saved yet. A place is the one the user had on that month's public token board; someone
 * who chose to stay off the board gets the place they would have had, as /v1/me shows it, counted on the board too.
 * Accounts an admin hid get none. Each saved season also fixes everyone's tier in it, and sets the next season's thresholds.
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
    await saveTiers(env, season);
    await setNextThresholds(env, season, nowMs);
    done.push(season);
  }
  return done;
}

/** Fixes the tier of everyone in a saved season, by its thresholds or, without them, by place. */
async function saveTiers(env: Env, season: string) {
  const thresholds = await thresholdsOf(env, season);
  const results = (await env.DB.prepare("SELECT user_id, rank, participants, tokens FROM season_results WHERE season = ?1")
    .bind(season).all<{ user_id: number; rank: number; participants: number; tokens: number }>()).results ?? [];
  const update = env.DB.prepare("UPDATE season_results SET tier = ?3 WHERE season = ?1 AND user_id = ?2");
  const updates = results.map((row) => update.bind(season, row.user_id, tierOf(row.tokens, row.rank, row.participants, thresholds)));
  if (updates.length > 0) await env.DB.batch(updates);
}

/**
 * The next season's thresholds from this one's public board. A board thinner than MIN_SAMPLE keeps this season's
 * thresholds for the next, and with none to keep the next season goes by place.
 */
async function setNextThresholds(env: Env, season: string, nowMs: number) {
  const tokens = ((await env.DB.prepare(
    `SELECT p.tokens FROM period_totals p JOIN users v ON v.id = p.user_id
     WHERE p.period = ?1 AND v.hidden = 0 AND v.listed = 1 AND p.tokens > 0 ORDER BY p.tokens DESC`,
  ).bind("m" + season).all<{ tokens: number }>()).results ?? []).map((row) => row.tokens);
  const enough = tokens.length >= MIN_SAMPLE;
  const thresholds = enough ? thresholdsFrom(tokens) : await thresholdsOf(env, season);
  if (!thresholds) return;
  await env.DB.prepare(
    "INSERT OR IGNORE INTO season_thresholds (season, thresholds, based_on, sample, set_at) VALUES (?1, ?2, ?3, ?4, ?5)",
  ).bind(nextMonth(season), JSON.stringify(thresholds), enough ? season : "carried", tokens.length, nowMs).run();
}

/** The user's saved seasons, newest first, each with the tier it ended on. */
export async function seasonsOf(env: Env, userId: number) {
  const rows = await env.DB.prepare(
    "SELECT season, rank, participants, tokens, tier FROM season_results WHERE user_id = ?1 ORDER BY season DESC LIMIT 24",
  ).bind(userId).all<{ season: string; rank: number; participants: number; tokens: number; tier: number | null }>();
  return rows.results ?? [];
}

