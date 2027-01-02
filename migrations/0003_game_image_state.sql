CREATE TABLE IF NOT EXISTS game_image_state (
  game_key TEXT PRIMARY KEY,
  last_image_id TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
