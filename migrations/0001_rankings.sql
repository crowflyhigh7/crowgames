CREATE TABLE IF NOT EXISTS table123_rankings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nickname TEXT NOT NULL,
  mode TEXT NOT NULL,
  outline TEXT NOT NULL,
  size INTEGER NOT NULL,
  hide_trace INTEGER NOT NULL DEFAULT 0,
  style TEXT NOT NULL,
  final_ms INTEGER NOT NULL,
  raw_ms INTEGER NOT NULL,
  mistakes INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_table123_board
  ON table123_rankings (mode, outline, size, hide_trace, final_ms ASC, created_at ASC);
