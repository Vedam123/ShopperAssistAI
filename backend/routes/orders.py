"""
Orders, credit check, contract routes.
Stores discount info in contract for display.
"""
import json
import os
import time
from flask import Blueprint, request, jsonify, current_app
from services.decorators import login_required
from datetime import datetime, date

orders_bp = Blueprint('orders', __name__)

_ROUTES_DIR  = os.path.dirname(os.path.abspath(__file__))
_BACKEND_DIR = os.path.dirname(_ROUTES_DIR)
_PROJECT_DIR = os.path.dirname(_BACKEND_DIR)
CONFIG_PATH  = os.path.join(_PROJECT_DIR, 'config.json')

with open(CONFIG_PATH) as f:
    CONFIG = json.load(f)


def get_db():
    return current_app.config['get_db']()


@orders_bp.route('/credit-check', methods=['POST'])
@login_required
def credit_check():
    data = request.json or {}
    ssn_or_code = data.get('ssn') or data.get('company_code', '')
    if not ssn_or_code:
        return jsonify({'error': 'SSN or company code required'}), 400

    delay = CONFIG['mock_apis']['credit_check']['delay_ms'] / 1000
    time.sleep(delay)

    db = get_db()
    db.execute(
        "INSERT INTO credit_checks (user_id, ssn_or_code, status) VALUES (?,?,'approved')",
        (request.user_id, ssn_or_code)
    )
    db.commit()
    db.close()
    return jsonify({'status': 'approved', 'message': 'Credit check passed'})


@orders_bp.route('/create-order', methods=['POST'])
@login_required
def create_order():
    data     = request.json or {}
    currency = data.get('currency', 'EUR')
    address  = data.get('address', {})
    billing  = data.get('billing', {})

    db = get_db()
    cart = db.execute(
        "SELECT * FROM carts WHERE user_id=? AND status='active'", (request.user_id,)
    ).fetchone()
    if not cart:
        db.close()
        return jsonify({'error': 'No active cart found'}), 400

    items = db.execute(
        "SELECT * FROM cart_items WHERE cart_id=?", (cart['cart_id'],)
    ).fetchall()
    if not items:
        db.close()
        return jsonify({'error': 'Cart is empty'}), 400

    subtotal = sum(i['price_at_time'] * i['quantity'] for i in items)
    total    = subtotal

    # Discount code
    discount_info = None
    if cart['discount_code']:
        today = date.today().isoformat()
        discount = db.execute("""
            SELECT * FROM discount_codes WHERE code=?
            AND (valid_to IS NULL OR valid_to >= ?)
        """, (cart['discount_code'], today)).fetchone()
        if discount:
            if discount['discount_type'] == 'percentage':
                discount_amount = total * discount['discount_value'] / 100
                discount_info = {
                    'code': cart['discount_code'],
                    'type': 'percentage',
                    'value': discount['discount_value'],
                    'amount': round(discount_amount, 2)
                }
            else:
                discount_amount = discount['discount_value']
                discount_info = {
                    'code': cart['discount_code'],
                    'type': 'fixed',
                    'value': discount['discount_value'],
                    'amount': round(discount_amount, 2)
                }
            total = max(0, total - discount_amount)
            db.execute("UPDATE discount_codes SET times_used=times_used+1 WHERE code=?",
                       (cart['discount_code'],))

    # Campaign discounts
    campaign_discount = 0
    for item in items:
        campaigns = db.execute("""
            SELECT c.* FROM campaigns c
            JOIN product_campaign_map pcm ON pcm.campaign_id = c.campaign_id
            WHERE pcm.product_id = ?
            AND (c.valid_to IS NULL OR date(c.valid_to) >= date('now'))
        """, (item['product_id'],)).fetchall()
        for c in campaigns:
            if c['discount_type'] == 'percentage':
                campaign_discount += item['price_at_time'] * c['discount_value'] / 100
            else:
                campaign_discount += c['discount_value']

    total = max(0, total - campaign_discount)

    # Create order
    cur = db.execute(
        "INSERT INTO orders (user_id, total_amount, currency_code, status) VALUES (?,?,?,'pending')",
        (request.user_id, round(total, 2), currency)
    )
    order_id = cur.lastrowid

    for item in items:
        db.execute(
            "INSERT INTO order_items (order_id,product_id,variant_id,price,quantity) VALUES (?,?,?,?,?)",
            (order_id, item['product_id'], item['variant_id'], item['price_at_time'], item['quantity'])
        )

    # Build rich contract text with discount info
    addr_str = ''
    if address:
        addr_str = f"\nService Address: {address.get('street','')}, {address.get('city','')} {address.get('postal_code','')}, {address.get('country','')}"

    billing_str = ''
    if billing:
        parts = []
        b_street  = billing.get('billing_street','').strip()
        b_city    = billing.get('billing_city','').strip()
        b_postal  = billing.get('billing_postal','').strip()
        b_country = billing.get('billing_country','').strip()
        b_email   = billing.get('billing_email','').strip()
        b_phone   = billing.get('billing_phone','').strip()
        b_lang    = billing.get('comm_language','').strip()
        if b_street or b_city:
            parts.append(f"Billing Address: {b_street}, {b_city} {b_postal}, {b_country}".strip(', '))
        if b_email:
            parts.append(f"Billing Email: {b_email}")
        if b_phone:
            parts.append(f"Contact Phone: {b_phone}")
        if b_lang:
            parts.append(f"Communication Language: {b_lang.upper()}")
        if parts:
            billing_str = '\n' + '\n'.join(parts)

    discount_str = ''
    if discount_info:
        if discount_info['type'] == 'percentage':
            discount_str = f"\nDiscount Code: {discount_info['code']} ({discount_info['value']}% off) = -€{discount_info['amount']:.2f}"
        else:
            discount_str = f"\nDiscount Code: {discount_info['code']} (€{discount_info['value']} off) = -€{discount_info['amount']:.2f}"

    campaign_str = ''
    if campaign_discount > 0:
        campaign_str = f"\nCampaign Discount: -€{campaign_discount:.2f}"

    terms = (
        f"Order #{order_id} - Telecom Services Agreement\n"
        f"Date: {date.today().isoformat()}"
        f"{addr_str}"
        f"{billing_str}\n"
        f"\nPricing Breakdown:\n"
        f"  Subtotal: {currency} {subtotal:.2f}/month"
        f"{discount_str}"
        f"{campaign_str}\n"
        f"  Total: {currency} {round(total, 2)}/month\n"
        f"\nBy signing, you agree to the terms and conditions of service.\n"
        f"Minimum contract period: 12 months.\n"
        f"Services will be activated within 3-5 business days."
    )

    db.execute(
        "INSERT INTO contracts (order_id, terms_text, signed) VALUES (?,?,0)",
        (order_id, terms)
    )

    db.execute("UPDATE carts SET status='checked_out' WHERE cart_id=?", (cart['cart_id'],))
    db.commit()
    db.close()

    return jsonify({
        'message': 'Order created',
        'order_id': order_id,
        'total': round(total, 2),
        'subtotal': round(subtotal, 2),
        'discount_info': discount_info,
        'campaign_discount': round(campaign_discount, 2)
    })


@orders_bp.route('/contract/summary', methods=['GET'])
@login_required
def contract_summary():
    order_id = request.args.get('order_id')
    db = get_db()
    contract = db.execute(
        "SELECT * FROM contracts WHERE order_id=?", (order_id,)
    ).fetchone()
    if not contract:
        db.close()
        return jsonify({'error': 'Contract not found'}), 404

    order = db.execute("SELECT * FROM orders WHERE order_id=?", (order_id,)).fetchone()
    items = db.execute("""
        SELECT oi.*, p.product_name, pv.variant_name,
               pc.category_name
        FROM order_items oi
        JOIN products p         ON p.product_id   = oi.product_id
        JOIN product_variants pv ON pv.variant_id  = oi.variant_id
        JOIN product_categories pc ON pc.category_id = p.category_id
        WHERE oi.order_id=?
    """, (order_id,)).fetchall()

    # Also get cart discount info from the cart that generated this order
    cart = db.execute(
        "SELECT discount_code FROM carts WHERE user_id=? AND status='checked_out' ORDER BY cart_id DESC LIMIT 1",
        (order['user_id'],)
    ).fetchone()
    discount_code = cart['discount_code'] if cart else None

    discount_detail = None
    if discount_code:
        d = db.execute("SELECT * FROM discount_codes WHERE code=?", (discount_code,)).fetchone()
        if d:
            discount_detail = dict(d)

    db.close()

    return jsonify({
        'contract':       dict(contract),
        'order':          dict(order),
        'items':          [dict(i) for i in items],
        'discount_detail': discount_detail,
        'discount_code':   discount_code,
    })


@orders_bp.route('/contract/sign', methods=['POST'])
@login_required
def sign_contract():
    data     = request.json or {}
    order_id = data.get('order_id')
    db = get_db()
    db.execute(
        "UPDATE contracts SET signed=1, signed_at=? WHERE order_id=?",
        (datetime.utcnow().isoformat(), order_id)
    )
    db.execute("UPDATE orders SET status='completed' WHERE order_id=?", (order_id,))
    db.commit()
    db.close()
    return jsonify({'message': 'Contract signed. Order completed!'})


@orders_bp.route('/orders', methods=['GET'])
@login_required
def get_orders():
    db     = get_db()
    orders = db.execute(
        "SELECT * FROM orders WHERE user_id=? ORDER BY created_at DESC", (request.user_id,)
    ).fetchall()
    db.close()
    return jsonify([dict(o) for o in orders])
