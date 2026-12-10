import { DAY_MS, dayStartMs, utcDay } from "./dates";
import type { Env } from "./env";
import { type Family, normalizeModel } from "./pricing";

/** The windows the models board covers: this month so far, last month, and the last 7 days. */
export const MODEL_PERIODS = ["month", "last-month", "week"] as const;
export type ModelPeriod = (typeof MODEL_PERIODS)[number];
/** What the models board is ordered by. */
export const MODEL_METRICS = ["tokens", "users", "cost"] as const;
export type ModelMetric = (typeof MODEL_METRICS)[number];

/** A model shows by name once this many public accounts used it; below, it joins "other models", so a private or custom model name is not shown. */
export const MIN_USERS = 2;

/** How a model is named on the boards: the shared normalized id, lowercase, without a release date or a version tag. */
export function publicModelName(model: string): string {
  return normalizeModel(model).toLowerCase()
    .replace(/[-@](?:\d{8}|\d{4}-\d{2}-\d{2})$/, "")
    .replace(/:latest$/, "")
    .slice(0, 80);
}

export interface Window {
  from: string;
  to: string;
}

/**
 * The days a board covers on `today`, and the window it is compared with for "places moved in 7 days": this month
 * so far against this month up to a week ago, the last 7 days against the 7 before them. Last month has no comparison.
 */
export function modelWindows(period: ModelPeriod, today: string): { window: Window; before: Window | null } {
  const start = dayStartMs(today) ?? 0;
  const ago = (days: number) => utcDay(start - days * DAY_MS);
  if (period === "week") return { window: { from: ago(6), to: today }, before: { from: ago(13), to: ago(7) } };
  const date = new Date(start);
  if (period === "last-month") {
    return { window: { from: utcDay(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - 1, 1)), to: utcDay(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 0)) }, before: null };
  }
  const from = utcDay(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
  return { window: { from, to: today }, before: ago(7) >= from ? { from, to: ago(7) } : null };
}

interface ModelRow {
  model: string;
  family: Family;
  tokens: number;
  cost_micros: number;
  users: number;
}

const valueOf = (metric: ModelMetric, row: ModelRow) => (metric === "users" ? row.users : metric === "cost" ? row.cost_micros : row.tokens);

/** Models in board order: by the metric, then tokens, then name. */
function ranked(rows: ModelRow[], metric: ModelMetric) {
  return [...rows].sort((a, b) => valueOf(metric, b) - valueOf(metric, a) || b.tokens - a.tokens || a.model.localeCompare(b.model));
}

/** Every model public accounts used in a window, with how many of them used it. */
async function modelRows(env: Env, window: Window): Promise<ModelRow[]> {
  const reply = await env.DB.prepare(
    `SELECT m.model, m.family, SUM(m.tokens) AS tokens, SUM(m.cost_micros) AS cost_micros, COUNT(DISTINCT m.user_id) AS users
     FROM device_model_days m JOIN users u ON u.id = m.user_id
     WHERE m.day BETWEEN ?1 AND ?2 AND u.hidden = 0 AND u.listed = 1
     GROUP BY m.model, m.family`,
  ).bind(window.from, window.to).all<ModelRow>();
  return reply.results;
}

/**
 * The models board: every model public accounts used in the window that at least MIN_USERS of them used, in order,
 * each with its place a week before (null when it was not on that board, or the window has no comparison);
 * the rest summed as `other`; each maker's share; and how many public accounts used any model.
 */
export async function modelBoard(env: Env, period: ModelPeriod, metric: ModelMetric, today: string) {
  const { window, before } = modelWindows(period, today);
  const [rows, earlier, participants] = await Promise.all([
    modelRows(env, window),
    before ? modelRows(env, before) : Promise.resolve(null),
    env.DB.prepare(
      `SELECT COUNT(DISTINCT m.user_id) AS participants FROM device_model_days m JOIN users u ON u.id = m.user_id
       WHERE m.day BETWEEN ?1 AND ?2 AND u.hidden = 0 AND u.listed = 1`,
    ).bind(window.from, window.to).first<{ participants: number }>(),
  ]);
  const shown = rows.filter((row) => row.users >= MIN_USERS);
  const hidden = rows.filter((row) => row.users < MIN_USERS);
  const placeBefore = new Map((earlier ? ranked(earlier.filter((row) => row.users >= MIN_USERS), metric) : []).map((row, index) => [row.model, index + 1]));
  const makers = new Map<string, number>();
  for (const row of rows) makers.set(row.family, (makers.get(row.family) ?? 0) + row.tokens);
  return {
    period,
    metric,
    window,
    compared: before !== null,
    participants: participants?.participants ?? 0,
    total_tokens: rows.reduce((sum, row) => sum + row.tokens, 0),
    models: ranked(shown, metric).map((row, index) => ({
      rank: index + 1,
      previous_rank: placeBefore.get(row.model) ?? null,
      model: row.model,
      family: row.family,
      tokens: row.tokens,
      cost_usd: row.cost_micros / 1e6,
      users: row.users,
    })),
    other: { models: hidden.length, tokens: hidden.reduce((sum, row) => sum + row.tokens, 0), cost_usd: hidden.reduce((sum, row) => sum + row.cost_micros, 0) / 1e6 },
    makers: [...makers].sort((a, b) => b[1] - a[1]).map(([family, tokens]) => ({ family, tokens })),
  };
}

export type ModelBoard = Awaited<ReturnType<typeof modelBoard>>;
