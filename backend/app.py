"""
Telecom Dealer Application - Flask Backend
Run from: DealerApp/backend/  OR  any directory (paths are absolute)
"""
import json
import os
import sys
import sqlite3
from flask import Flask
from flask_cors import CORS

# ── Resolve absolute paths so the app works from any working directory ──────
BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_DIR = os.path.dirname(BACKEND_DIR)

CONFIG_PATH = os.path.join(PROJECT_DIR, 'config.json')
with open(CONFIG_PATH) as f:
    CONFIG = json.load(f)

app = Flask(__name__)
app.config['SECRET_KEY'] = CONFIG['jwt']['secret_key']
app.config['CONFIG'] = CONFIG
CORS(app, origins=CONFIG['server']['cors_origins'])

# ── Health Check Endpoint ─────────────────────────────────────────────
@app.route('/health')
def health():
    return {"status": "ok"}

# DB path is relative to backend dir (e.g. "db/telecom.db")
DB_PATH = os.path.join(BACKEND_DIR, CONFIG['database']['sqlite']['path'])


@app.route('/favicon.ico')
def favicon():
    return '', 204

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


app.config['DB_PATH'] = DB_PATH
app.config['get_db'] = get_db

# ── Register blueprints ──────────────────────────────────────────────────────
from routes.auth import auth_bp
from routes.products import products_bp
from routes.cart import cart_bp
from routes.orders import orders_bp
from routes.availability import availability_bp
from routes.ai_routes import ai_bp
from routes.swagger import swagger_bp

app.register_blueprint(auth_bp,          url_prefix='/api')
app.register_blueprint(products_bp,      url_prefix='/api')
app.register_blueprint(cart_bp,          url_prefix='/api')
app.register_blueprint(orders_bp,        url_prefix='/api')
app.register_blueprint(availability_bp,  url_prefix='/api')
app.register_blueprint(ai_bp,            url_prefix='/api')
app.register_blueprint(swagger_bp,       url_prefix='/api')


def init_db():
    """Initialize database schema and seed demo data."""
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    # Schema lives in the db folder (now outside backend)
    schema_path = os.path.join(PROJECT_DIR, 'db', 'schema.sql')
    conn = sqlite3.connect(DB_PATH)
    with open(schema_path) as f:
        conn.executescript(f.read())
    conn.commit()

    from services.seed import seed_data
    seed_data(conn, CONFIG)
    conn.close()
    print("✅ Database initialized and seeded.")


if __name__ == '__main__':
    if '--init-db' in sys.argv:
        init_db()
    else:
        if not os.path.exists(DB_PATH):
            print("🔧 Database not found. Initializing...")
            init_db()
        host  = CONFIG['server']['host']
        port  = CONFIG['server']['port']
        debug = CONFIG['server']['debug']
        print(f"🚀 Starting server on http://localhost:{port}")
        app.run(host=host, port=port, debug=False, use_reloader=False)
