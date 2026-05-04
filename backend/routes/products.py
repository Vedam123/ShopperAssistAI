"""
Products, categories, pricing, campaigns, bundles routes.
"""
from flask import Blueprint, request, jsonify, current_app

products_bp = Blueprint('products', __name__)


def get_db():
    return current_app.config['get_db']()


@products_bp.route('/categories', methods=['GET'])
def get_categories():
    db = get_db()
    # FIX: deduplicate by category_name, return only the lowest category_id per name
    cats = db.execute("""
        SELECT MIN(category_id) AS category_id, category_name, parent_category
        FROM product_categories
        GROUP BY category_name
        ORDER BY MIN(category_id)
    """).fetchall()
    db.close()
    return jsonify([dict(c) for c in cats])


@products_bp.route('/products', methods=['GET'])
def get_products():
    db = get_db()
    category_id = request.args.get('category_id')
    currency = request.args.get('currency', 'EUR')

    query = """
        SELECT p.*, pc.category_name,
               pv.variant_id, pv.variant_name, pv.speed, pv.technology,
               pr.base_price, pr.billing_cycle, pr.currency_code,
               c.symbol AS currency_symbol
        FROM products p
        JOIN product_categories pc ON p.category_id = pc.category_id
        JOIN product_variants pv ON pv.product_id = p.product_id
        JOIN pricing pr ON pr.variant_id = pv.variant_id
        JOIN currencies c ON c.currency_code = pr.currency_code
        WHERE p.status = 'active' AND pr.currency_code = ?
    """
    params = [currency]

    # FIX: when filtering by category, match ALL category_ids with the same name
    if category_id:
        query += """
            AND p.category_id IN (
                SELECT category_id FROM product_categories
                WHERE category_name = (
                    SELECT category_name FROM product_categories WHERE category_id = ?
                )
            )
        """
        params.append(category_id)

    rows = db.execute(query, params).fetchall()

    # Group by product
    products = {}
    for row in rows:
        pid = row['product_id']
        if pid not in products:
            products[pid] = {
                'product_id': pid,
                'product_name': row['product_name'],
                'category_id': row['category_id'],
                'category_name': row['category_name'],
                'product_type': row['product_type'],
                'description': row['description'],
                'variants': [],
                'campaigns': [],
            }
        products[pid]['variants'].append({
            'variant_id': row['variant_id'],
            'variant_name': row['variant_name'],
            'speed': row['speed'],
            'technology': row['technology'],
            'base_price': row['base_price'],
            'billing_cycle': row['billing_cycle'],
            'currency_code': row['currency_code'],
            'currency_symbol': row['currency_symbol'],
        })

    # Attach campaigns and configs
    for pid, prod in products.items():
        campaigns = db.execute("""
            SELECT c.* FROM campaigns c
            JOIN product_campaign_map pcm ON pcm.campaign_id = c.campaign_id
            WHERE pcm.product_id = ?
            AND (c.valid_to IS NULL OR date(c.valid_to) >= date('now'))
        """, (pid,)).fetchall()
        prod['campaigns'] = [dict(c) for c in campaigns]

        configs = db.execute(
            "SELECT config_key, config_value FROM product_configurations WHERE product_id=?", (pid,)
        ).fetchall()
        prod['configurations'] = {c['config_key']: c['config_value'] for c in configs}

    db.close()
    return jsonify(list(products.values()))


@products_bp.route('/products/<int:product_id>', methods=['GET'])
def get_product(product_id):
    db = get_db()
    currency = request.args.get('currency', 'EUR')
    product = db.execute("SELECT * FROM products WHERE product_id=?", (product_id,)).fetchone()
    if not product:
        db.close()
        return jsonify({'error': 'Product not found'}), 404

    variants = db.execute("""
        SELECT pv.*, pr.base_price, pr.billing_cycle, pr.currency_code
        FROM product_variants pv
        JOIN pricing pr ON pr.variant_id = pv.variant_id
        WHERE pv.product_id = ? AND pr.currency_code = ?
    """, (product_id, currency)).fetchall()

    campaigns = db.execute("""
        SELECT c.* FROM campaigns c
        JOIN product_campaign_map pcm ON pcm.campaign_id = c.campaign_id
        WHERE pcm.product_id = ?
        AND (c.valid_to IS NULL OR date(c.valid_to) >= date('now'))
    """, (product_id,)).fetchall()

    configs = db.execute(
        "SELECT config_key, config_value FROM product_configurations WHERE product_id=?", (product_id,)
    ).fetchall()

    # Category name for this product
    cat = db.execute(
        "SELECT category_name FROM product_categories WHERE category_id=?", (product['category_id'],)
    ).fetchone()

    db.close()
    result = dict(product)
    result['variants'] = [dict(v) for v in variants]
    result['campaigns'] = [dict(c) for c in campaigns]
    result['configurations'] = {c['config_key']: c['config_value'] for c in configs}
    result['category_name'] = cat['category_name'] if cat else ''
    return jsonify(result)


@products_bp.route('/campaigns', methods=['GET'])
def get_campaigns():
    db = get_db()
    camps = db.execute("""
        SELECT * FROM campaigns WHERE valid_to IS NULL OR date(valid_to) >= date('now')
    """).fetchall()
    db.close()
    return jsonify([dict(c) for c in camps])


@products_bp.route('/bundles', methods=['GET'])
def get_bundles():
    db = get_db()
    bundles = db.execute("SELECT * FROM bundles").fetchall()
    result = []
    for b in bundles:
        prods = db.execute("""
            SELECT p.product_id, p.product_name FROM products p
            JOIN bundle_products bp ON bp.product_id = p.product_id
            WHERE bp.bundle_id = ?
        """, (b['bundle_id'],)).fetchall()
        bd = dict(b)
        bd['products'] = [dict(p) for p in prods]
        result.append(bd)
    db.close()
    return jsonify(result)
