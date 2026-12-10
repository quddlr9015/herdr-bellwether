-- The models board. One row per user, machine, UTC day and model, the model named as the public boards show it
-- (gateway prefixes and release dates taken off). Each upload replaces the uploaded days' rows, like the family rows.
CREATE TABLE device_model_days (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_id TEXT NOT NULL,
  day TEXT NOT NULL,
  model TEXT NOT NULL,
  family TEXT NOT NULL,
  tokens INTEGER NOT NULL,
  cost_micros INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, device_id, day, model)
) WITHOUT ROWID;
CREATE INDEX device_model_days_day ON device_model_days(day);
