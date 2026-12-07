/**
 * What the clients need to know about updating: the plugin version Orca's community catalog installs now, and the
 * versions the server asks clients to update from (set as Worker variables, so they change without new code).
 */
import type { Env } from "./env";

const CATALOG_STATUS_URL = "https://raw.githubusercontent.com/stablyai/orca-community-plugins/main/status.json";
const PLUGIN_REPOSITORY = "quddlr9015/ai-token-ranking";
const VERSION = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/;

/** A version from a variable, or null when it is unset or not x.y.z. */
const versionOf = (value: string | undefined) => (value && VERSION.test(value.trim()) ? value.trim() : null);

/** The version the community catalog lists for the plugin, cached at the edge for 10 minutes; null when unknown. */
async function listedPluginVersion(): Promise<string | null> {
  const response = await fetch(CATALOG_STATUS_URL, { cf: { cacheTtl: 600, cacheEverything: true } }).catch(() => null);
  if (!response?.ok) return null;
  const status = (await response.json().catch(() => null)) as { repos?: Record<string, { state?: string; ref?: string }> } | null;
  const entry = status?.repos?.[PLUGIN_REPOSITORY];
  if (entry?.state !== "listed" || !entry.ref) return null;
  // A listed ref reads "v1.9.1", or "refs/tags/<owner>/<repo>/1.9.1" for mirrored releases.
  return versionOf(entry.ref.split("/").pop()?.replace(/^v/, ""));
}

/**
 * plugin.latest: what Orca installs now. *.minimum: versions below it are asked to update at once.
 * app.force: the desktop app installs an update below the minimum by itself, when its window is closed.
 */
export async function clientUpdates(env: Env) {
  return {
    plugin: { latest: await listedPluginVersion(), minimum: versionOf(env.PLUGIN_MIN_VERSION) },
    app: { minimum: versionOf(env.APP_MIN_VERSION), force: env.APP_FORCE_UPDATE === "true" },
  };
}

