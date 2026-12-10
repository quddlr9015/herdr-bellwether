export interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface Env {
  DB: D1Database;
  AUTH_LIMITER: RateLimiter;
  WRITE_LIMITER: RateLimiter;
  READ_LIMITER: RateLimiter;
  /** Public client id of the GitHub OAuth app (device flow enabled). */
  GITHUB_CLIENT_ID: string;
  /** Optional. When set, the GitHub token is revoked right after sign-in. */
  GITHUB_CLIENT_SECRET?: string;
  /** Optional. A Google OAuth client of the "TVs and Limited Input devices" type; with its secret, Google sign-in is offered. */
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  /** Secret key for the commit hashes stored in commit_marks. */
  COMMIT_MARK_KEY: string;
  /** Optional, "x.y.z": plugins below it show an update notice at once. */
  PLUGIN_MIN_VERSION?: string;
  /** Optional, "x.y.z": desktop apps below it check for an update at once and offer to restart into it. */
  APP_MIN_VERSION?: string;
  /** Optional, "true": desktop apps below APP_MIN_VERSION install the update by themselves while their window is closed. */
  APP_FORCE_UPDATE?: string;
  /** Optional. A GitHub token that can read public repositories; with it the daily run collects skill repositories for the skills page. */
  GITHUB_COLLECT_TOKEN?: string;
  /** Optional. A Reddit "script" app's id and secret; with them the daily run also asks Reddit about promising new skills. */
  REDDIT_CLIENT_ID?: string;
  REDDIT_CLIENT_SECRET?: string;
}
