-- ============================================================
-- AI Chat History Database Schema
-- Stored in: db/chat_history.db  (separate from telecom.db)
-- Controlled by config.json > ai_assistant > store_chat_history
-- ============================================================

PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

-- One row per contiguous conversation session per user.
-- A session expires after session_timeout_minutes of inactivity
-- (configured in config.json) and a new one is created on next message.
CREATE TABLE IF NOT EXISTS chat_sessions (
    session_id  INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER NOT NULL,
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_active DATETIME DEFAULT CURRENT_TIMESTAMP,
    language    TEXT     DEFAULT 'en',
    is_active   INTEGER  DEFAULT 1   -- 0 = expired/cleared
);

CREATE INDEX IF NOT EXISTS idx_chat_sessions_user
    ON chat_sessions (user_id, is_active, last_active);

-- One row per message (user or assistant) in a session.
CREATE TABLE IF NOT EXISTS chat_messages (
    message_id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL REFERENCES chat_sessions (session_id) ON DELETE CASCADE,
    user_id    INTEGER NOT NULL,
    role       TEXT    NOT NULL CHECK (role IN ('user', 'assistant')),
    content    TEXT    NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_session
    ON chat_messages (session_id, created_at);

CREATE INDEX IF NOT EXISTS idx_chat_messages_user
    ON chat_messages (user_id, created_at);
