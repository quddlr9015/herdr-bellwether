-- The account's partner monster in the Monster skin: 0 to 6, the monsters in the app's order; NULL until one is picked.
-- Boards show it beside each person's picture.
ALTER TABLE users ADD COLUMN partner INTEGER;
