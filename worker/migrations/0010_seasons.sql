-- Monthly seasons: each one's final places, saved once on the 3rd of the next month so later uploads,
-- new accounts or people leaving the board never change a past season's tiers.
CREATE TABLE seasons (
  season TEXT PRIMARY KEY,
  participants INTEGER NOT NULL,
  finalized_at INTEGER NOT NULL
);

CREATE TABLE season_results (
  season TEXT NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rank INTEGER NOT NULL,
  participants INTEGER NOT NULL,
  tokens INTEGER NOT NULL,
  PRIMARY KEY (season, user_id)
) WITHOUT ROWID;
CREATE INDEX season_results_user ON season_results(user_id, season);
