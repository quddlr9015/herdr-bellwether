import * as shared from "../../mods/bellwether/lib/pricing.js";
import pricingJson from "./pricing.json";

/** The tool that wrote the log a row came from. Only a fallback hint: rows are ranked by model maker. */
export const PROVIDERS = ["claude", "codex", "opencode", "gemini", "qwen"] as const;
export type Provider = (typeof PROVIDERS)[number];
export type Bucket = 0 | 1 | 2 | 3;

export interface UsageRow {
  provider: Provider;
  model: string;
  bucket: Bucket;
  /** Input tokens that were neither cache reads nor cache writes. */
  input: number;
  cache_read: number;
  cache_write_5m: number;
  cache_write_1h: number;
  output: number;
}

type Table = { default: string; models: { match: string }[] };

/** DeepSeek has no table of its own in ai-token-monitor's file; its models sit in the OpenCode one. */
const deepseek: Table = {
  default: "deepseek",
  models: pricingJson.opencode.models.filter((entry) => entry.match.startsWith("deepseek")),
};

/**
 * The tables the mod and the server price from. `claude` and `codex` keep their names, since
 * Herdr mods read them; `codex` holds GPT models.
 */
export const PRICING = {
  version: pricingJson.version,
  claude: pricingJson.claude,
  codex: pricingJson.codex,
  gemini: pricingJson.gemini,
  grok: pricingJson.grok,
  kimi: pricingJson.kimi,
  glm: pricingJson.glm,
  deepseek,
};

export const PRICING_VERSION = pricingJson.version;

export const normalizeModel = (model: string): string => shared.normalizeModel(model);

export const FAMILIES = shared.MAKERS as readonly Family[];
export type Family = "claude" | "gpt" | "gemini" | "grok" | "deepseek" | "qwen" | "kimi" | "glm" | "mistral" | "llama" | "other";

/** By the model's maker: a Claude model run through Codex is Claude, a Qwen model through OpenCode is Qwen. */
export const modelFamily = (row: UsageRow): Family => shared.modelMaker(row.model) as Family;

const OWN_TABLES: Partial<Record<Family, Table>> = {
  gemini: PRICING.gemini, grok: PRICING.grok, kimi: PRICING.kimi, glm: PRICING.glm, deepseek,
};

/**
 * Cost of one aggregated usage row in micro-dollars (not rounded). Claude and GPT keep the shared
 * calculation the mod uses; other makers use their own table, and makers without one (Qwen,
 * Mistral, Llama, other) cost nothing here.
 */
export function costMicros(row: UsageRow, day: string): number {
  const family = modelFamily(row);
  if (family === "claude" || family === "gpt") return shared.costMicros(PRICING, row, day);
  const table = OWN_TABLES[family];
  return table ? shared.costFromTable(table, row, day) : 0;
}

export const totalTokens = (row: UsageRow): number => shared.totalTokens(row);

