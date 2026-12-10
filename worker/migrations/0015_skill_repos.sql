-- Public GitHub repositories of agent skills, found by topic, by curated lists and by search, with a daily count of
-- their stars for the website's skills page. Nothing here comes from users; it is all public on GitHub.
CREATE TABLE skill_repos (
  id INTEGER PRIMARY KEY,           -- GitHub's database id
  node_id TEXT NOT NULL,            -- GitHub's GraphQL id, for refreshing in batches
  full_name TEXT NOT NULL,
  description TEXT,
  owner_avatar TEXT,
  owner_followers INTEGER NOT NULL DEFAULT 0,
  topics TEXT NOT NULL DEFAULT '[]', -- JSON array
  category TEXT NOT NULL,
  language TEXT,
  created_at TEXT NOT NULL,         -- YYYY-MM-DD
  pushed_at TEXT,
  stars INTEGER NOT NULL,
  forks INTEGER NOT NULL,
  listed_in TEXT NOT NULL DEFAULT '[]', -- curated lists that link to it, JSON array of their names
  hn_points INTEGER NOT NULL DEFAULT 0, -- Hacker News points of stories linking to it
  reddit_points INTEGER NOT NULL DEFAULT 0, -- Reddit score of posts linking to it
  hn_checked_at INTEGER,
  first_seen TEXT NOT NULL,
  refreshed_at INTEGER NOT NULL,
  gone INTEGER NOT NULL DEFAULT 0   -- archived, deleted or no longer a skill repository
);
CREATE UNIQUE INDEX skill_repos_node ON skill_repos(node_id);
CREATE INDEX skill_repos_stars ON skill_repos(stars DESC);
CREATE INDEX skill_repos_refreshed ON skill_repos(refreshed_at);

CREATE TABLE skill_stars (
  repo_id INTEGER NOT NULL REFERENCES skill_repos(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  stars INTEGER NOT NULL,
  PRIMARY KEY (repo_id, day)
) WITHOUT ROWID;
CREATE INDEX skill_stars_day ON skill_stars(day);
