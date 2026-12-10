import { hmacHex, hmacKey } from "./crypto";
import { periodsTouching } from "./dates";
import type { Env } from "./env";
import { FAMILIES, costMicros, modelFamily, totalTokens } from "./pricing";
import { publicModelName } from "./models";
import type { Upload, UploadDay } from "./validate";

/**
 * The ISO 3166-1 alpha-2 country Cloudflare reports for a request, or null when it is unknown
 * (`XX`) or the request came through Tor (`T1`).
 */
export function countryOf(cf: object | undefined): string | null {
  const country = (cf as { country?: unknown } | undefined)?.country;
  if (typeof country !== "string" || !/^[A-Z]{2}$/.test(country) || country === "XX") return null;
  return country;
}

/** A day's tokens and cost per model family, families with no usage left out. */
export function familyTotals({ day, rows }: UploadDay) {
  const byFamily = new Map<string, { tokens: number; cost: number }>();
  for (const row of rows) {
    const family = modelFamily(row);
    const total = byFamily.get(family) ?? { tokens: 0, cost: 0 };
    total.tokens += totalTokens(row);
    total.cost += costMicros(row, day);
    byFamily.set(family, total);
  }
  return FAMILIES.filter((family) => byFamily.has(family))
    .map((family) => [day, family, byFamily.get(family)!.tokens, Math.round(byFamily.get(family)!.cost)] as const);
}

/** A day's tokens and cost per model, named as the models board shows it; models with no tokens left out. */
export function modelTotals({ day, rows }: UploadDay) {
  const byModel = new Map<string, { family: string; tokens: number; cost: number }>();
  for (const row of rows) {
    const model = publicModelName(row.model);
    const total = byModel.get(model) ?? { family: modelFamily(row), tokens: 0, cost: 0 };
    total.tokens += totalTokens(row);
    total.cost += costMicros(row, day);
    byModel.set(model, total);
  }
  return [...byModel].filter(([, total]) => total.tokens > 0)
    .map(([model, total]) => [day, model, total.family, total.tokens, Math.round(total.cost)] as const);
}

/**
 * Stores one machine's day totals and refreshes the user's day/week/month totals,
 * all in one D1 batch (a single transaction). Uploading the same data again changes nothing.
 */
export async function saveUpload(env: Env, userId: number, shareCommits: boolean, upload: Upload, nowMs: number, country: string | null) {
  const dayTotals = upload.days.map(({ day, rows }) => {
    const tokens = rows.reduce((sum, row) => sum + totalTokens(row), 0);
    const cost = Math.round(rows.reduce((sum, row) => sum + costMicros(row, day), 0));
    return [day, tokens, cost] as const;
  });

  const key = await hmacKey(env.COMMIT_MARK_KEY);
  // Commits are ignored for accounts that turned commit sharing off.
  const marks = await Promise.all(
    upload.days.flatMap(({ day, commits }) => (shareCommits ? commits : []).map(async (commit) =>
      [(await hmacHex(key, `${userId}:${commit}`)).slice(0, 32), day] as const),
    ),
  );

  const familyDays = upload.days.flatMap(familyTotals);
  const modelDays = upload.days.flatMap(modelTotals);
  const uploadedDays = JSON.stringify(upload.days.map(({ day }) => day));

  await env.DB.batch([
    // The latest upload's country, for accounts that share it; an unknown country keeps the last known one.
    env.DB.prepare("UPDATE users SET country = ?2 WHERE id = ?1 AND share_country = 1 AND ?2 IS NOT NULL").bind(userId, country),
    env.DB.prepare(
      `INSERT INTO device_days (user_id, device_id, day, tokens, cost_micros, updated_at)
       SELECT ?1, ?2, d.value ->> '$[0]', d.value ->> '$[1]', d.value ->> '$[2]', ?3 FROM json_each(?4) AS d WHERE true
       ON CONFLICT (user_id, device_id, day) DO UPDATE SET
         tokens = excluded.tokens, cost_micros = excluded.cost_micros, updated_at = excluded.updated_at`,
    ).bind(userId, upload.deviceId, nowMs, JSON.stringify(dayTotals)),
    env.DB.prepare(
      `INSERT OR IGNORE INTO commit_marks (user_id, mark, day)
       SELECT ?1, c.value ->> '$[0]', c.value ->> '$[1]' FROM json_each(?2) AS c`,
    ).bind(userId, JSON.stringify(marks)),
    // Family rows: the uploaded days are replaced whole, so a family that vanished from a day drops out.
    env.DB.prepare(
      `DELETE FROM device_family_days WHERE user_id = ?1 AND device_id = ?2 AND day IN (SELECT value FROM json_each(?3))`,
    ).bind(userId, upload.deviceId, uploadedDays),
    env.DB.prepare(
      `INSERT INTO device_family_days (user_id, device_id, day, family, tokens, cost_micros, updated_at)
       SELECT ?1, ?2, d.value ->> '$[0]', d.value ->> '$[1]', d.value ->> '$[2]', d.value ->> '$[3]', ?3 FROM json_each(?4) AS d`,
    ).bind(userId, upload.deviceId, nowMs, JSON.stringify(familyDays)),
    // Model rows, replaced whole for the uploaded days in the same way.
    env.DB.prepare(
      `DELETE FROM device_model_days WHERE user_id = ?1 AND device_id = ?2 AND day IN (SELECT value FROM json_each(?3))`,
    ).bind(userId, upload.deviceId, uploadedDays),
    env.DB.prepare(
      `INSERT INTO device_model_days (user_id, device_id, day, model, family, tokens, cost_micros, updated_at)
       SELECT ?1, ?2, d.value ->> '$[0]', d.value ->> '$[1]', d.value ->> '$[2]', d.value ->> '$[3]', d.value ->> '$[4]', ?3 FROM json_each(?4) AS d`,
    ).bind(userId, upload.deviceId, nowMs, JSON.stringify(modelDays)),
    ...refreshTotals(env, userId, upload.days.map(({ day }) => day), nowMs),
  ]);

  return { days: dayTotals.length, commits: marks.length, periods: periodsTouching(upload.days.map(({ day }) => day)).length };
}

/**
 * Statements that recompute a user's day/week/month totals, overall and per family, for every
 * period touching `days` from the stored device rows. Run them after the rows change, in the same batch.
 */
export function refreshTotals(env: Env, userId: number, days: string[], nowMs: number): D1PreparedStatement[] {
  const touched = periodsTouching(days);
  const periods = touched.map((p) => [p.key, p.from, p.to]);
  const familyPeriods = touched.flatMap((p) => FAMILIES.map((family) => [`${family}:${p.key}`, family, p.from, p.to]));
  return [
    env.DB.prepare(
      `INSERT INTO period_totals (period, user_id, tokens, cost_micros, commits, updated_at)
       SELECT p.value ->> '$[0]', ?1,
         COALESCE((SELECT SUM(d.tokens) FROM device_days d
                   WHERE d.user_id = ?1 AND d.day BETWEEN p.value ->> '$[1]' AND p.value ->> '$[2]'), 0),
         COALESCE((SELECT SUM(d.cost_micros) FROM device_days d
                   WHERE d.user_id = ?1 AND d.day BETWEEN p.value ->> '$[1]' AND p.value ->> '$[2]'), 0),
         (SELECT COUNT(*) FROM commit_marks c
          WHERE c.user_id = ?1 AND c.day BETWEEN p.value ->> '$[1]' AND p.value ->> '$[2]'),
         ?2
       FROM json_each(?3) AS p WHERE true
       ON CONFLICT (period, user_id) DO UPDATE SET
         tokens = excluded.tokens, cost_micros = excluded.cost_micros,
         commits = excluded.commits, updated_at = excluded.updated_at`,
    ).bind(userId, nowMs, JSON.stringify(periods)),
    env.DB.prepare(
      `INSERT INTO period_totals (period, user_id, tokens, cost_micros, commits, updated_at)
       SELECT p.value ->> '$[0]', ?1,
         COALESCE((SELECT SUM(f.tokens) FROM device_family_days f WHERE f.user_id = ?1 AND f.family = p.value ->> '$[1]'
                   AND f.day BETWEEN p.value ->> '$[2]' AND p.value ->> '$[3]'), 0),
         COALESCE((SELECT SUM(f.cost_micros) FROM device_family_days f WHERE f.user_id = ?1 AND f.family = p.value ->> '$[1]'
                   AND f.day BETWEEN p.value ->> '$[2]' AND p.value ->> '$[3]'), 0),
         0, ?2
       FROM json_each(?3) AS p WHERE true
       ON CONFLICT (period, user_id) DO UPDATE SET
         tokens = excluded.tokens, cost_micros = excluded.cost_micros, updated_at = excluded.updated_at`,
    ).bind(userId, nowMs, JSON.stringify(familyPeriods)),
    // Every family is recomputed for each touched period; keep only the ones with usage.
    env.DB.prepare(
      `DELETE FROM period_totals WHERE user_id = ?1 AND period IN (SELECT value ->> '$[0]' FROM json_each(?2))
         AND tokens = 0 AND cost_micros = 0`,
    ).bind(userId, JSON.stringify(familyPeriods)),
  ];
}
