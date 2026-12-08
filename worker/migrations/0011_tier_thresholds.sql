-- Seasons from January 2027 on: Iron to Diamond are reached by this month's tokens against thresholds set from the
-- season before and fixed for the season; Master and up still go by place. The thresholds a season uses, and the tier
-- each person ends a season with, are saved when seasons are finalized.
CREATE TABLE season_thresholds (
  season TEXT PRIMARY KEY,
  -- JSON array of 7 token minimums, Iron to Diamond: [0, bronze, silver, gold, platinum, emerald, diamond].
  thresholds TEXT NOT NULL,
  -- The season whose usage they came from ('carried' when the previous ones were kept), and its board's size.
  based_on TEXT NOT NULL,
  sample INTEGER NOT NULL,
  set_at INTEGER NOT NULL
);

ALTER TABLE season_results ADD COLUMN tier INTEGER;

