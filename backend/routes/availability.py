"""
Availability check routes (mock API - always returns available).
"""
import json
import os
import time
from flask import Blueprint, request, jsonify, current_app

availability_bp = Blueprint('availability', __name__)

_ROUTES_DIR  = os.path.dirname(os.path.abspath(__file__))
_BACKEND_DIR = os.path.dirname(_ROUTES_DIR)
_PROJECT_DIR = os.path.dirname(_BACKEND_DIR)
CONFIG_PATH  = os.path.join(_PROJECT_DIR, 'config.json')

with open(CONFIG_PATH) as f:
    CONFIG = json.load(f)


def get_db():
    return current_app.config['get_db']()


@availability_bp.route('/check-availability', methods=['POST'])
def check_availability():
    data        = request.json or {}
    street      = data.get('street', '').strip()
    city        = data.get('city', '').strip()
    postal_code = data.get('postal_code', '').strip()
    country     = data.get('country', '').strip()
    product_id  = data.get('product_id')

    if not street or not city or not postal_code:
        return jsonify({'error': 'street, city and postal_code are required'}), 400

    delay = CONFIG['mock_apis']['availability_check']['delay_ms'] / 1000
    time.sleep(delay)

    db  = get_db()
    cur = db.execute(
        "INSERT INTO addresses (street,city,postal_code,country) VALUES (?,?,?,?)",
        (street, city, postal_code, country)
    )
    address_id = cur.lastrowid

    db.execute(
        "INSERT INTO availability_checks (address_id,product_id,availability_status) VALUES (?,?,'available')",
        (address_id, product_id)
    )
    db.commit()
    db.close()

    return jsonify({
        'available':  True,
        'address_id': address_id,
        'message':    f'Service is available at {street}, {city} {postal_code}'
    })
