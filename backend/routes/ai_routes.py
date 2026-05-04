"""
AI Assistant routes.

POST   /api/ai/chat    — multi-turn, context-aware, auto-language-detecting
                         assistant that can add products to cart and guide checkout.
GET    /api/ai/config  — returns supported languages and provider info for the UI.
GET    /api/ai/history — returns persisted chat history for the current user.
                         Always returns the current session messages when DB
                         storage is enabled; returns empty list when disabled
                         (the frontend keeps its own in-memory history regardless).
DELETE /api/ai/history — clears current user's active chat session in the DB.
                         No-op when DB storage is disabled.

DB storage is controlled by:
    config.json > ai_assistant > store_chat_history  (true | false)

When store_chat_history = false:
  - No reads or writes to chat_history.db occur.
  - The chatbot still works: conversation context is maintained via the
    history array the frontend sends with every request.
"""

import json
import os
import re
import datetime
from flask import Blueprint, request, jsonify, current_app
from services.decorators import login_required
from services.llm_client import chat as llm_chat, PROVIDER, AI_ASST_CFG
import services.chat_history_db as chat_db

ai_bp = Blueprint('ai', __name__)

_ROUTES_DIR  = os.path.dirname(os.path.abspath(__file__))
_BACKEND_DIR = os.path.dirname(_ROUTES_DIR)
_PROJECT_DIR = os.path.dirname(_BACKEND_DIR)
CONFIG_PATH  = os.path.join(_PROJECT_DIR, 'config.json')
AI_INST_PATH = os.path.join(_PROJECT_DIR, 'ai_inst.json')

with open(CONFIG_PATH) as f:
    _CONFIG = json.load(f)

def _load_ai_inst():
    try:
        with open(AI_INST_PATH) as f:
            return json.load(f)
    except Exception:
        return {}

LANG_NAMES            = AI_ASST_CFG.get('language_names', {})
SUPPORTED_LANGS       = AI_ASST_CFG.get('supported_languages', ['en', 'fi', 'sv', 'no'])
MAX_HISTORY_TURNS     = AI_ASST_CFG.get('max_history_turns', 20)
SESSION_TIMEOUT_MIN   = _CONFIG.get('session_timeout_minutes', 30)
RETENTION_DAYS        = _CONFIG.get('conversation_retention_days', 90)
ANONYMIZATION_ENABLED = _CONFIG.get('anonymization_enabled', True)

# Reflects config.json > ai_assistant > store_chat_history
STORE_HISTORY = chat_db.STORE_ENABLED


def get_db():
    """Main telecom.db — for products, cart, users, orders."""
    return current_app.config['get_db']()


# ── Language auto-detection ───────────────────────────────────────────────────
_LANG_PATTERNS = [
    ('fi', re.compile(r'\b(hei|moi|kiitos|miksi|min[äa]|sin[äa]|meill[äa]|teill[äa]|hyvää|päivää|haluaisin|tarvitsen|löytää|ostaa)\b', re.I)),
    ('sv', re.compile(r'\b(hej|tack|vad|kan|jag|hur|bra|snälla|köpa|hitta|behöver|vill|prova|priserna)\b', re.I)),
    ('no', re.compile(r'\b(hei|hallo|takk|hva|kan|jeg|god|bra|trenger|kjøpe|finne|vil|prøve|prisen)\b', re.I)),
    ('de', re.compile(r'\b(hallo|danke|bitte|was|kann|ich|gut|kaufen|finden|brauche|möchte|preis|tarife)\b', re.I)),
    ('fr', re.compile(r'\b(bonjour|merci|quoi|peut|je|bon|acheter|trouver|besoin|voudrais|prix|forfait)\b', re.I)),
]

def _detect_language(text: str, current_lang: str = 'en') -> str:
    if not text or len(text.strip()) < 5:
        return current_lang
    scores = {}
    for code, pattern in _LANG_PATTERNS:
        matches = pattern.findall(text)
        if matches:
            scores[code] = len(matches)
    if not scores:
        return current_lang
    best = max(scores, key=scores.get)
    return best if scores[best] >= 1 else current_lang


# ── Catalogue ─────────────────────────────────────────────────────────────────
def _fetch_catalogue(db) -> str:
    rows = db.execute("""
        SELECT p.product_name, pc.category_name, pv.variant_name,
               pv.speed, pv.technology,
               pr.base_price, pr.billing_cycle, pr.currency_code,
               p.description, p.product_id, pv.variant_id
        FROM products p
        JOIN product_categories pc ON pc.category_id = p.category_id
        JOIN product_variants   pv ON pv.product_id  = p.product_id
        JOIN pricing            pr ON pr.variant_id  = pv.variant_id
        WHERE p.status = 'active' AND pr.currency_code = 'EUR'
        ORDER BY pc.category_name, p.product_name
    """).fetchall()
    campaigns = db.execute("""
        SELECT c.name, c.description, c.discount_type, c.discount_value
        FROM campaigns c
        WHERE c.valid_to IS NULL OR date(c.valid_to) >= date('now')
    """).fetchall()
    bundles = db.execute("SELECT bundle_name, description, discount_percentage FROM bundles").fetchall()

    lines = ["=== PRODUCT CATALOGUE ==="]
    for r in rows:
        cycle = r['billing_cycle']
        price_str = f"EUR{r['base_price']:.2f}/{cycle.replace('one-time','one-time purchase')}"
        speed_str = f" | Speed: {r['speed']}" if r['speed'] else ""
        lines.append(
            f"[ID:{r['product_id']} VID:{r['variant_id']}] "
            f"{r['category_name']} > {r['product_name']}{speed_str} | {price_str} | {r['description']}"
        )

    lines.append("\n=== ACTIVE CAMPAIGNS ===")
    for c in campaigns:
        disc = f"{c['discount_value']}% off" if c['discount_type'] == 'percentage' else f"EUR{c['discount_value']} off"
        lines.append(f"- {c['name']}: {disc} -- {c['description']}")

    lines.append("\n=== BUNDLES ===")
    for b in bundles:
        lines.append(f"- {b['bundle_name']} ({b['discount_percentage']}% discount): {b['description']}")

    ai_inst = _load_ai_inst()
    lines.append("\n=== DISCOUNT CODES ===")
    for dc in ai_inst.get('discount_codes', []):
        lines.append(f"- {dc['code']} -- {dc['description']}")

    return "\n".join(lines)


# ── System prompt ─────────────────────────────────────────────────────────────
def _build_system_prompt(catalogue: str, user_type: str, lang_code: str) -> str:
    ai_inst  = _load_ai_inst()
    sp       = ai_inst.get('system_prompt', {})
    lang_det = ai_inst.get('language_detection', {})

    lang_name = LANG_NAMES.get(lang_code, 'English')
    supported  = ', '.join(LANG_NAMES.get(l, l) for l in SUPPORTED_LANGS)
    identity   = sp.get('identity', 'You are TelecomHub AI -- a brilliant, warm Nordic telecom sales assistant.')
    role_note  = sp.get('role_dealer') if user_type == 'dealer' else sp.get('role_customer', '')
    lang_inst  = sp.get('language_instruction', 'Respond in {lang_name}.') \
                   .replace('{lang_name}', lang_name).replace('{lang_code}', lang_code).replace('{supported}', supported)
    auto_hint  = ""
    if lang_det.get('auto_detect', True):
        auto_hint = "\n\nAUTO-LANGUAGE: " + lang_det.get('detection_hint',
                    'Detect user language automatically and respond in same language.')

    return f"""{identity}

ROLE: {role_note}

LANGUAGE: {lang_inst}{auto_hint}

RESPONSE FORMATTING -- MANDATORY
Use rich markdown formatting in EVERY response. ALWAYS USE:
- **bold** for product names, prices, key terms
- Bullet lists for features and comparisons
- Headings for section titles
- Emojis everywhere
- EUR X.XX/month for price lines (renders as price card)
- --- for section dividers
NEVER write plain wall-of-text paragraphs.

CART ACTION PROTOCOL
Append at the END of your reply only when user clearly agrees to add:
CART_ACTION::{{"action":"add_to_cart","product_id":<int>,"variant_id":<int>,"product_name":"<name>","price":<float>,"currency":"EUR"}}

CHECKOUT FLOW GUIDANCE
The checkout flow depends on what's in the cart. You can see cart contents in CURRENT CART below.

RULES — follow strictly:
- If cart contains ANY Broadband product: start with CHECKOUT_TRIGGER::address (service address check needed for broadband installation)
- If cart contains ONLY Mobile, TV, VAS, IoT, Roaming, or Business products: skip address, start with CHECKOUT_TRIGGER::identity
- NEVER show address check for mobile SIM cards, TV, VAS, or any non-broadband product

When user wants to checkout, append at END of reply:
CHECKOUT_TRIGGER::address   -- ONLY for carts with Broadband products
CHECKOUT_TRIGGER::identity  -- for all other product types (mobile, TV, VAS, etc.)

PROACTIVE SELLING
- Always mention active campaigns. Suggest bundles. Recommend WELCOME10 at checkout.
- Upsell naturally: mobile -> broadband bundle; broadband -> TV or security.
- For dealers: highlight fleet plans, enterprise SLAs, BIZ15 code.

CONVERSATION JOURNEY
1. DISCOVER -> 2. RECOMMEND (2-3 options) -> 3. CONFIRM (add to cart) -> 4. UPSELL -> 5. CHECKOUT -> 6. CELEBRATE

{catalogue}"""


# ── Anonymisation ─────────────────────────────────────────────────────────────
def _anonymize(content: str) -> str:
    content = re.sub(r'\b\d{6}-?\d{3,4}[A-Z]?\b', '[SSN REDACTED]', content)
    content = re.sub(r'\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b', '[CARD REDACTED]', content)
    content = re.sub(r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b', '[EMAIL REDACTED]', content)
    return content


# ── Routes ────────────────────────────────────────────────────────────────────

@ai_bp.route('/ai/config', methods=['GET'])
def ai_config():
    ai_inst = _load_ai_inst()
    return jsonify({
        'provider':                PROVIDER,
        'supported_languages':     SUPPORTED_LANGS,
        'language_names':          {k: LANG_NAMES[k] for k in SUPPORTED_LANGS if k in LANG_NAMES},
        'auto_detect_language':    ai_inst.get('language_detection', {}).get('auto_detect', True),
        'session_timeout_minutes': SESSION_TIMEOUT_MIN,
        'store_chat_history':      STORE_HISTORY,
    })


@ai_bp.route('/ai/history', methods=['GET'])
@login_required
def ai_history():
    """
    Returns the current user's active session messages from chat_history.db.
    Returns an empty list (not an error) when store_chat_history = false.
    The frontend keeps its own in-memory display regardless of this setting.
    """
    conn = chat_db.get_chat_history_db()
    try:
        messages = chat_db.get_active_history(conn, request.user_id)
        return jsonify({
            'messages':        messages,
            'storage_enabled': STORE_HISTORY,
        })
    finally:
        if conn:
            conn.close()


@ai_bp.route('/ai/history', methods=['DELETE'])
@login_required
def clear_ai_history():
    """
    Clears the current user's active chat session in chat_history.db.
    No-op (returns success) when store_chat_history = false.
    """
    conn = chat_db.get_chat_history_db()
    try:
        chat_db.clear_user_history(conn, request.user_id)
        return jsonify({'success': True, 'storage_enabled': STORE_HISTORY})
    finally:
        if conn:
            conn.close()


@ai_bp.route('/ai/chat', methods=['POST'])
@login_required
def ai_chat():
    data    = request.json or {}
    message = (data.get('message') or '').strip()
    history = data.get('history', [])      # client-side history (always sent)
    lang    = data.get('language', 'auto')
    cart_fb = data.get('cart_action_result')

    if not message:
        return jsonify({'error': 'message is required'}), 400

    # ── Main DB (products / cart / user) ─────────────────────────────────────
    main_db   = get_db()
    user_row  = main_db.execute("SELECT user_type FROM users WHERE user_id=?",
                                (request.user_id,)).fetchone()
    user_type = user_row['user_type'] if user_row else 'customer'

    # ── Language detection ────────────────────────────────────────────────────
    if lang == 'auto' or lang not in SUPPORTED_LANGS:
        lang = _detect_language(message, 'en')
        if lang not in SUPPORTED_LANGS:
            lang = 'en'

    # ── Chat history DB (separate db/chat_history.db, optional) ──────────────
    # get_chat_history_db() returns None when store_chat_history = false.
    # All chat_db.* functions are safe no-ops when conn is None.
    chat_conn  = chat_db.get_chat_history_db()
    session_id = chat_db.get_or_create_session(chat_conn, request.user_id, lang)

    # Build effective conversation history:
    #   When DB enabled  -> load from DB (most reliable; survives page refresh)
    #   When DB disabled -> use history[] sent by frontend (works within session)
    if STORE_HISTORY and chat_conn and session_id:
        server_history    = chat_db.load_session_history(chat_conn, session_id, MAX_HISTORY_TURNS)
        effective_history = server_history if server_history else history[-(MAX_HISTORY_TURNS * 2):]
    else:
        effective_history = history[-(MAX_HISTORY_TURNS * 2):]

    # ── Cart summary for system prompt ────────────────────────────────────────
    cart = main_db.execute(
        "SELECT * FROM carts WHERE user_id=? AND status='active'",
        (request.user_id,)
    ).fetchone()
    cart_summary = ""
    if cart:
        items = main_db.execute("""
            SELECT ci.quantity, ci.price_at_time, p.product_name
            FROM cart_items ci JOIN products p ON p.product_id = ci.product_id
            WHERE ci.cart_id = ?
        """, (cart['cart_id'],)).fetchall()
        if items:
            total = sum(i['price_at_time'] * i['quantity'] for i in items)
            cart_summary = "\n\nCURRENT CART:\n" + "\n".join(
                f"  - {i['product_name']} x{i['quantity']} = EUR{i['price_at_time']*i['quantity']:.2f}/mo"
                for i in items
            ) + f"\n  TOTAL: EUR{total:.2f}/mo"

    # ── Build messages for LLM ────────────────────────────────────────────────
    catalogue     = _fetch_catalogue(main_db)
    system_prompt = _build_system_prompt(catalogue, user_type, lang) + cart_summary
    if cart_fb:
        system_prompt += f"\n\nLAST CART ACTION RESULT: {cart_fb}"

    llm_messages = [{'role': 'system', 'content': system_prompt}]
    for turn in effective_history:
        if turn.get('role') in ('user', 'assistant'):
            llm_messages.append({'role': turn['role'], 'content': turn.get('content', '')})
    llm_messages.append({'role': 'user', 'content': message})

    # ── Call LLM ─────────────────────────────────────────────────────────────
    try:
        raw_reply = llm_chat(llm_messages)
    except Exception as e:
        main_db.close()
        if chat_conn:
            chat_conn.close()
        return jsonify({'error': f'LLM error ({PROVIDER}): {str(e)}'}), 503

    # ── Parse structured tokens from reply ───────────────────────────────────
    cart_actions  = []
    checkout_step = None
    clean_lines   = []
    for line in raw_reply.splitlines():
        s = line.strip()
        if s.startswith('CART_ACTION::'):
            try:
                cart_actions.append(json.loads(s[len('CART_ACTION::'):]))
            except json.JSONDecodeError:
                clean_lines.append(line)
        elif s.startswith('CHECKOUT_TRIGGER::'):
            step = s[len('CHECKOUT_TRIGGER::'):].strip()
            if step in ('address', 'identity', 'review'):
                checkout_step = step
        else:
            clean_lines.append(line)

    clean_reply = '\n'.join(clean_lines).strip()

    # ── Persist to chat_history.db (when store_chat_history = true) ───────────
    u_msg = _anonymize(message)     if ANONYMIZATION_ENABLED else message
    a_msg = _anonymize(clean_reply) if ANONYMIZATION_ENABLED else clean_reply
    chat_db.persist_messages(chat_conn, session_id, request.user_id, u_msg, a_msg)

    # Lightweight audit trail always written to main telecom.db ai_requests table
    try:
        main_db.execute(
            "INSERT INTO ai_requests (user_id, query_text, response_text) VALUES (?,?,?)",
            (request.user_id, message, clean_reply)
        )
        main_db.commit()
    except Exception:
        pass

    main_db.close()
    if chat_conn:
        chat_conn.close()

    return jsonify({
        'reply':           clean_reply,
        'cart_actions':    cart_actions,
        'checkout_step':   checkout_step,
        'language':        lang,
        'session_id':      session_id,
        'storage_enabled': STORE_HISTORY,
    })


@ai_bp.route('/ai/ask', methods=['POST'])
@login_required
def ask_ai_legacy():
    data  = request.json or {}
    query = data.get('query', '').strip()
    if not query:
        return jsonify({'error': 'Query is required'}), 400
    request._cached_json = {'message': query, 'history': [], 'language': 'auto'}
    return ai_chat()
