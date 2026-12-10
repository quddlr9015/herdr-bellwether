-- Each account gets a handle besides its login: the login becomes a display name anyone may share (Korean, emoji,
-- spaces), and the handle is the account's own name, in lowercase letters, digits, "_", "." and "-", 3 to 20 long,
-- for profile links and telling accounts with the same name apart. handle_changed_at limits changes to one in 30 days.
ALTER TABLE users ADD COLUMN handle TEXT;
ALTER TABLE users ADD COLUMN handle_changed_at INTEGER;

-- Every account first gets a placeholder, then the maker's own, then each account its GitHub login or its login when
-- that fits a handle and no account made before it takes the same one. The rest (Korean names, say) get one made from
-- their name by the server (fillHandles) the next time they load their account or the daily job runs.
UPDATE users SET handle = 'user' || id;
UPDATE users SET handle = 'bivr' WHERE id = 68423627;
UPDATE users SET handle = c.handle FROM (
  SELECT id, handle, ROW_NUMBER() OVER (PARTITION BY handle ORDER BY id) AS nth FROM (
    SELECT id, CASE
      WHEN length(github) BETWEEN 3 AND 20 AND github NOT GLOB '*[^-a-z0-9_.]*' THEN github
      WHEN length(lower(login)) BETWEEN 3 AND 20 AND lower(login) NOT GLOB '*[^-a-z0-9_.]*' THEN lower(login)
    END AS handle
    FROM (SELECT u.id, u.login, lower((SELECT i.name FROM identities i WHERE i.user_id = u.id AND i.provider = 'github' ORDER BY i.created_at LIMIT 1)) AS github FROM users u)
  ) WHERE handle IS NOT NULL AND handle NOT IN ('bivr', 'admin') AND handle NOT GLOB 'user[0-9]*'
) AS c WHERE users.id = c.id AND c.nth = 1 AND users.id != 68423627;

CREATE UNIQUE INDEX users_handle ON users(handle);
