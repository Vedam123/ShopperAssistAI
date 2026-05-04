"""
chat_history_db.py
──────────────────
Manages the dedicated AI chat history database (db/chat_history.db).

Behaviour is controlled by config.json:
    ai_assistant.store_chat_history = true   → reads AND writes the DB
    ai_assistant.store_chat_history = false  → DB is never touched;
                                               all public functions are no-ops
                                               that return safe empty values.

The frontend always keeps its own in-browser message list, so the chatbot
remains fully usable whether or not DB storage is enabled.

Public API (imported by ai_routes.py):
    STORE_ENABLED              bool — reflects the config flag
    get_chat_history_db()      → sqlite3.Connection | None
    ensure_schema(conn)        → None
    get_or_create_session(...) → int | None
    persist_messages(...)      → None
    load_session_history(...)  → list[dict]   always safe to call
    get_active_history(...)    → list[dict]   for GET /ai/history
    clear_user_history(...)    → None         for DELETE /ai/history
"""

import os
import json
import sqlite3
import datetime

# ── Resolve paths ────────────────────────────────────────────────────────────
_THIS_DIR    = os.path.dirname(os.path.abspath(__file__))   # backend/services/
_BACKEND_DIR = os.path.dirname(_THIS_DIR)                   # backend/
_PROJECT_DIR = os.path.dirname(_BACKEND_DIR)                # project root

CONFIG_PATH      = os.path.join(_PROJECT_DIR, 'config.json')
SCHEMA_PATH      = os.path.join(_PROJECT_DIR, 'db', 'chat_history_schema.sql')
CHAT_DB_PATH     = os.path.join(_PROJECT_DIR, 'db', 'chat_history.db')

# ── Load config ──────────────────────────────────────────────────────────────
with open(CONFIG_PATH) as _f:
    _CONFIG = json.load(_f)

_AI_CFG = _CONFIG.get('ai_assistant', {})

STORE_ENABLED        : bool = bool(_AI_CFG.get('store_chat_history', True))
_SESSION_TIMEOUT_MIN : int  = int(_CONFIG.get('session_timeout_minutes', 30))
_MAX_HISTORY_TURNS   : int  = int(_AI_CFG.get('max_history_turns', 20))
_ANONYMIZATION       : bool = bool(_CONFIG.get('anonymization_enabled', True))


# ── DB connection ────────────────────────────────────────────────────────────

def get_chat_history_db():
    """
    Return an open sqlite3.Connection to chat_history.db, or None when
    storage is disabled.  Caller is responsible for calling .close().
    """
    if not STORE_ENABLED:
        return None

    os.makedirs(os.path.dirname(CHAT_DB_PATH), exist_ok=True)
    conn = sqlite3.connect(CHAT_DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode = WAL")
    return conn


# ── Schema bootstrap ─────────────────────────────────────────────────────────

def ensure_schema(conn):
    """Create tables if they do not exist yet."""
    if conn is None:
        return
    with open(SCHEMA_PATH) as f:
        conn.executescript(f.read())
    conn.commit()


# ── Session management ───────────────────────────────────────────────────────

def get_or_create_session(conn, user_id: int, lang: str):
    """
    Return the active session_id for user_id, creating a new one when:
      • no active session exists, or
      • the most recent session has been idle longer than session_timeout_minutes.

    Returns None when storage is disabled.
    """
    if conn is None:
        return None

    ensure_schema(conn)
    threshold = (
        datetime.datetime.utcnow()
        - datetime.timedelta(minutes=_SESSION_TIMEOUT_MIN)
    ).isoformat()

    row = conn.execute("""
        SELECT session_id, last_active
        FROM   chat_sessions
        WHERE  user_id = ? AND is_active = 1
        ORDER  BY last_active DESC
        LIMIT  1
    """, (user_id,)).fetchone()

    if row and row['last_active'] > threshold:
        # Resume existing session
        conn.execute("""
            UPDATE chat_sessions
            SET    last_active = CURRENT_TIMESTAMP, language = ?
            WHERE  session_id  = ?
        """, (lang, row['session_id']))
        conn.commit()
        return row['session_id']

    if row:
        # Expire the timed-out session
        conn.execute("UPDATE chat_sessions SET is_active = 0 WHERE session_id = ?",
                     (row['session_id'],))
        conn.commit()

    # Create a fresh session
    cur = conn.execute(
        "INSERT INTO chat_sessions (user_id, language) VALUES (?, ?)",
        (user_id, lang)
    )
    conn.commit()
    return cur.lastrowid


# ── Message persistence ──────────────────────────────────────────────────────

def persist_messages(conn, session_id, user_id: int,
                     user_msg: str, ai_reply: str):
    """
    Write the user message and AI reply to chat_messages.
    No-op when storage is disabled (conn is None).
    """
    if conn is None or session_id is None:
        return

    conn.execute("""
        INSERT INTO chat_messages (session_id, user_id, role, content)
        VALUES (?, ?, 'user', ?)
    """, (session_id, user_id, user_msg))

    conn.execute("""
        INSERT INTO chat_messages (session_id, user_id, role, content)
        VALUES (?, ?, 'assistant', ?)
    """, (session_id, user_id, ai_reply))

    conn.commit()


# ── History retrieval ────────────────────────────────────────────────────────

def load_session_history(conn, session_id, max_turns: int = None) -> list:
    """
    Return the last N turns for a session as a list of
    {'role': '...', 'content': '...'} dicts (chronological order).

    Returns [] when storage is disabled or session_id is None.
    """
    if conn is None or session_id is None:
        return []

    limit = (max_turns or _MAX_HISTORY_TURNS) * 2   # 2 rows per turn
    rows = conn.execute("""
        SELECT role, content
        FROM   chat_messages
        WHERE  session_id = ?
        ORDER  BY created_at DESC
        LIMIT  ?
    """, (session_id, limit)).fetchall()

    return [{'role': r['role'], 'content': r['content']} for r in reversed(rows)]


def get_active_history(conn, user_id: int) -> list:
    """
    Return all messages in the user's current active session as a list of
    {'role', 'content', 'created_at'} dicts (chronological order).

    Used by GET /api/ai/history.  Returns [] when storage is disabled.
    """
    if conn is None:
        return []

    ensure_schema(conn)
    rows = conn.execute("""
        SELECT cm.role, cm.content, cm.created_at
        FROM   chat_messages  cm
        JOIN   chat_sessions  cs ON cs.session_id = cm.session_id
        WHERE  cm.user_id   = ?
          AND  cs.is_active  = 1
        ORDER  BY cm.created_at ASC
        LIMIT  ?
    """, (user_id, _MAX_HISTORY_TURNS * 2)).fetchall()

    return [dict(r) for r in rows]


# ── History clear ────────────────────────────────────────────────────────────

def clear_user_history(conn, user_id: int):
    """
    Mark all active sessions for user_id as inactive.
    No-op when storage is disabled.
    """
    if conn is None:
        return

    ensure_schema(conn)
    conn.execute("UPDATE chat_sessions SET is_active = 0 WHERE user_id = ?",
                 (user_id,))
    conn.commit()
