"""
Cart routes: add, view, remove, apply discount.
"""
from flask import Blueprint, request, jsonify, current_app
from services.decorators import login_required
from datetime import date

cart_bp = Blueprint('cart', __name__)


def get_db():
    return current_app.config['get_db']()


def get_or_create_cart(db, user_id):
    cart = db.execute(
        "SELECT * FROM carts WHERE user_id=? AND status='active'", (user_id,)
    ).fetchone()
    if not cart:
        cur = db.execute(
            "INSERT INTO carts (user_id, status) VALUES (?, 'active')", (user_id,)
        )
        db.commit()
        cart = db.execute("SELECT * FROM carts WHERE cart_id=?", (cur.lastrowid,)).fetchone()
    return cart


@cart_bp.route('/cart/add', methods=['POST'])
@login_required
def add_to_cart():
    data = request.json or {}
    product_id = data.get('product_id')
    variant_id = data.get('variant_id')
    quantity = data.get('quantity', 1)
    currency = data.get('currency', 'EUR')

    db = get_db()
    pricing = db.execute(
        "SELECT base_price FROM pricing WHERE variant_id=? AND currency_code=?",
        (variant_id, currency)
    ).fetchone()
    if not pricing:
        db.close()
        return jsonify({'error': 'Variant or pricing not found'}), 404

    cart = get_or_create_cart(db, request.user_id)
    # Check if item already exists
    existing = db.execute(
        "SELECT * FROM cart_items WHERE cart_id=? AND variant_id=?",
        (cart['cart_id'], variant_id)
    ).fetchone()
    if existing:
        db.execute(
            "UPDATE cart_items SET quantity=quantity+? WHERE cart_item_id=?",
            (quantity, existing['cart_item_id'])
        )
    else:
        db.execute(
            "INSERT INTO cart_items (cart_id,product_id,variant_id,quantity,price_at_time) VALUES (?,?,?,?,?)",
            (cart['cart_id'], product_id, variant_id, quantity, pricing['base_price'])
        )
    db.commit()
    db.close()
    return jsonify({'message': 'Item added to cart'})


@cart_bp.route('/cart', methods=['GET'])
@login_required
def view_cart():
    db = get_db()
    currency = request.args.get('currency', 'EUR')
    cart = get_or_create_cart(db, request.user_id)
    items = db.execute("""
        SELECT ci.*, p.product_name, pv.variant_name, pv.technology,
               pc.category_name
        FROM cart_items ci
        JOIN products p ON p.product_id = ci.product_id
        JOIN product_variants pv ON pv.variant_id = ci.variant_id
        JOIN product_categories pc ON pc.category_id = p.category_id
        WHERE ci.cart_id = ?
    """, (cart['cart_id'],)).fetchall()

    cart_items = [dict(i) for i in items]
    subtotal = sum(i['price_at_time'] * i['quantity'] for i in cart_items)

    # Apply discount
    discount_amount = 0
    discount_code_row = None
    if cart['discount_code']:
        today = date.today().isoformat()
        discount_code_row = db.execute("""
            SELECT * FROM discount_codes WHERE code=?
            AND (valid_from IS NULL OR valid_from <= ?)
            AND (valid_to IS NULL OR valid_to >= ?)
        """, (cart['discount_code'], today, today)).fetchone()
        if discount_code_row:
            if discount_code_row['discount_type'] == 'percentage':
                discount_amount = subtotal * discount_code_row['discount_value'] / 100
            else:
                discount_amount = discount_code_row['discount_value']

    # Campaign discounts per item
    campaign_discount = 0
    for item in cart_items:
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

    total = max(0, subtotal - discount_amount - campaign_discount)
    db.close()
    return jsonify({
        'cart_id': cart['cart_id'],
        'items': cart_items,
        'subtotal': round(subtotal, 2),
        'discount_code': cart['discount_code'],
        'discount_amount': round(discount_amount, 2),
        'campaign_discount': round(campaign_discount, 2),
        'total': round(total, 2),
        'currency': currency
    })


@cart_bp.route('/cart/remove/<int:item_id>', methods=['DELETE'])
@login_required
def remove_from_cart(item_id):
    db = get_db()
    db.execute("DELETE FROM cart_items WHERE cart_item_id=?", (item_id,))
    db.commit()
    db.close()
    return jsonify({'message': 'Item removed'})


@cart_bp.route('/cart/clear', methods=['DELETE'])
@login_required
def clear_cart():
    db = get_db()
    cart = db.execute(
        "SELECT * FROM carts WHERE user_id=? AND status='active'", (request.user_id,)
    ).fetchone()
    if cart:
        db.execute("DELETE FROM cart_items WHERE cart_id=?", (cart['cart_id'],))
        db.execute("UPDATE carts SET discount_code=NULL WHERE cart_id=?", (cart['cart_id'],))
        db.commit()
    db.close()
    return jsonify({'message': 'Cart cleared'})


@cart_bp.route('/apply-discount', methods=['POST'])
@login_required
def apply_discount():
    data = request.json or {}
    code = data.get('code', '').strip().upper()
    today = date.today().isoformat()

    db = get_db()
    discount = db.execute("""
        SELECT * FROM discount_codes WHERE code=?
        AND (valid_from IS NULL OR valid_from <= ?)
        AND (valid_to IS NULL OR valid_to >= ?)
        AND (usage_limit IS NULL OR times_used < usage_limit)
    """, (code, today, today)).fetchone()

    if not discount:
        db.close()
        return jsonify({'error': 'Invalid or expired discount code'}), 400

    cart = get_or_create_cart(db, request.user_id)
    db.execute("UPDATE carts SET discount_code=? WHERE cart_id=?", (code, cart['cart_id']))
    db.commit()
    db.close()
    return jsonify({
        'message': 'Discount applied',
        'discount_type': discount['discount_type'],
        'discount_value': discount['discount_value']
    })
