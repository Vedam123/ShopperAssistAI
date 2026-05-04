"""
Authentication utilities - JWT helpers.
Uses absolute path to config so it works regardless of working directory.
"""
import json
import hashlib
import datetime
import jwt
import os

# Resolve config path relative to this file (services/ -> backend/ -> project/)
_BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_PROJECT_DIR = os.path.dirname(_BACKEND_DIR)
CONFIG_PATH  = os.path.join(_PROJECT_DIR, 'config.json')

with open(CONFIG_PATH) as f:
    _CONFIG = json.load(f)

SECRET       = _CONFIG['jwt']['secret_key']
ALGO         = _CONFIG['jwt']['algorithm']
EXPIRES_HOURS = _CONFIG['jwt']['access_token_expires_hours']


def hash_password(password: str) -> str:
    return hashlib.sha256(password.encode()).hexdigest()


def create_token(user_id: int, user_type: str) -> str:
    payload = {
        'user_id':   user_id,
        'user_type': user_type,
        'exp': datetime.datetime.utcnow() + datetime.timedelta(hours=EXPIRES_HOURS)
    }
    return jwt.encode(payload, SECRET, algorithm=ALGO)


def decode_token(token: str) -> dict:
    return jwt.decode(token, SECRET, algorithms=[ALGO])
