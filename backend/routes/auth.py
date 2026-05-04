"""
Authentication routes: /login, /register, /me
"""
import traceback
from flask import Blueprint, request, jsonify, current_app
from services.auth_utils import hash_password, create_token
from services.decorators import login_required

auth_bp = Blueprint('auth', __name__)


@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.json or {}
    username = data.get('username', '').strip()
    password = data.get('password', '').strip()
    if not username or not password:
        return jsonify({'error': 'Username and password required'}), 400

    db = current_app.config['get_db']()
    user = db.execute(
        "SELECT * FROM users WHERE username=? AND status='active'", (username,)
    ).fetchone()
    db.close()

    if not user or user['password_hash'] != hash_password(password):
        return jsonify({'error': 'Invalid credentials'}), 401

    token = create_token(user['user_id'], user['user_type'])
    return jsonify({
        'token': token,
        'user': {
            'user_id': user['user_id'],
            'username': user['username'],
            'email': user['email'],
            'user_type': user['user_type']
        }
    })


@auth_bp.route('/me', methods=['GET'])
@login_required
def me():
    db = current_app.config['get_db']()
    user = db.execute(
        "SELECT user_id, username, email, user_type, created_at FROM users WHERE user_id=?",
        (request.user_id,)
    ).fetchone()
    db.close()
    if not user:
        return jsonify({'error': 'User not found'}), 404
    return jsonify(dict(user))


@auth_bp.route('/register', methods=['POST'])
def register():
    try:
        data = request.json or {}

        username = data.get('username', '').strip()
        password = data.get('password', '').strip()
        email = data.get('email', '').strip()

        user_type = data.get('user_type') or data.get('role') or 'customer'

        if not username or not password or not email:
            return jsonify({'error': 'username, password and email are required'}), 400

        if user_type not in ('customer', 'dealer'):
            user_type = 'customer'

        db = current_app.config['get_db']()

        existing = db.execute(
            "SELECT user_id FROM users WHERE username=? OR email=?",
            (username, email)
        ).fetchone()

        if existing:
            db.close()
            return jsonify({'error': 'Username or email already taken'}), 409

        cur = db.execute(
            "INSERT INTO users (username,password_hash,email,user_type,status) VALUES (?,?,?,?,?)",
            (username, hash_password(password), email, user_type, 'active')
        )

        db.commit()
        user_id = cur.lastrowid
        db.close()

        token = create_token(user_id, user_type)

        return jsonify({
            'token': token,
            'user': {
                'user_id': user_id,
                'username': username,
                'email': email,
                'user_type': user_type
            }
        }), 201

    except Exception as e:
        # Print full traceback so you can see exactly which line failed
        print("=" * 60)
        print("REGISTER ERROR:", type(e).__name__, str(e))
        print("FULL TRACEBACK:")
        traceback.print_exc()
        print("=" * 60)
        return jsonify({
            "error": f"{type(e).__name__}: {str(e)}"
        }), 500
