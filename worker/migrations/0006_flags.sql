-- An owner can show their country's flag beside their login on the leaderboard. Off by default:
-- accounts joined country totals on the promise that their own country is never shown.
ALTER TABLE users ADD COLUMN show_flag INTEGER NOT NULL DEFAULT 0;
