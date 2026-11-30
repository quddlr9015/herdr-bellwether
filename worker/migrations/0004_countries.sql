-- Per-country totals. `country` is the ISO 3166-1 alpha-2 code Cloudflare reports for the
-- account's latest upload; it is never shown per account, only summed over a country's members.
-- `share_country = 0` leaves the account out of those sums and forgets its country.
ALTER TABLE users ADD COLUMN country TEXT;
ALTER TABLE users ADD COLUMN share_country INTEGER NOT NULL DEFAULT 1;
CREATE INDEX users_country ON users(country);
