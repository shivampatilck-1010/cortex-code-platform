-- Migration 0014: Per-user cloud private data & encrypted secret storage in D1
CREATE TABLE IF NOT EXISTS user_private_data (
  user_id TEXT PRIMARY KEY,
  preferences_json TEXT NOT NULL DEFAULT '{}',
  ide_state_json TEXT NOT NULL DEFAULT '{}',
  practice_state_json TEXT NOT NULL DEFAULT '{}',
  learn_state_json TEXT NOT NULL DEFAULT '{}',
  classroom_state_json TEXT NOT NULL DEFAULT '{}',
  encrypted_secrets TEXT,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_user_private_data_updated ON user_private_data(updated_at);
