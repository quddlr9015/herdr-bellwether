-- The picture an account shows: its GitHub avatar (the default), a picture it uploaded, or none
-- (clients draw the initial). An uploaded picture is stored base64-encoded; avatar_version changes
-- with each upload, so its URL can be cached for good.
ALTER TABLE users ADD COLUMN avatar_choice TEXT NOT NULL DEFAULT 'github';
ALTER TABLE users ADD COLUMN custom_avatar TEXT;
ALTER TABLE users ADD COLUMN custom_avatar_type TEXT;
ALTER TABLE users ADD COLUMN avatar_version INTEGER NOT NULL DEFAULT 0;
