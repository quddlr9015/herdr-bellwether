-- What logins that read alike share (accounts.ts loginKey): NFKC, lower case in every script, runs of spaces as one.
-- Filled for existing accounts by the deploy, which computes it in code; 0013 then makes it unique.
ALTER TABLE users ADD COLUMN login_key TEXT;
