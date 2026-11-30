-- An account can sign in with GitHub, Google or both. users.id stays the account id: accounts
-- from before keep their GitHub numeric id as it, and new accounts take the next free id.
CREATE TABLE identities (
  provider TEXT NOT NULL,
  subject TEXT NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- What the owner recognises the identity by in Settings: the GitHub login or the Google name.
  name TEXT,
  avatar_url TEXT,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (provider, subject)
) WITHOUT ROWID;
CREATE INDEX identities_user ON identities(user_id);

INSERT INTO identities (provider, subject, user_id, name, avatar_url, created_at)
  SELECT 'github', CAST(id AS TEXT), id, login, avatar_url, created_at FROM users;

-- Where the login came from: 'github' follows the GitHub login at each sign-in, 'chosen' was
-- picked by the owner, 'generated' was made up at sign-up and the owner is asked to pick one.
ALTER TABLE users ADD COLUMN login_source TEXT NOT NULL DEFAULT 'github';
-- Logins are now picked by people, so the lookup index from 0002 becomes a uniqueness rule.
DROP INDEX users_login;
CREATE UNIQUE INDEX users_login ON users(login COLLATE NOCASE);
