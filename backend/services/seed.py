"""
Seed initial data into the database.
Category IDs are looked up dynamically after insert so FOREIGN KEY
constraints are always satisfied regardless of auto-increment state.
"""
import hashlib


def hash_password(password):
    return hashlib.sha256(password.encode()).hexdigest()


def seed_data(conn, config):
    cur = conn.cursor()

    # ── Currencies ────────────────────────────────────────────────────────────
    currencies = [('EUR', '€'), ('USD', '$'), ('GBP', '£'),
                  ('SEK', 'kr'), ('NOK', 'kr'), ('DKK', 'kr')]
    cur.executemany("INSERT OR IGNORE INTO currencies VALUES (?,?)", currencies)

    # ── Users ─────────────────────────────────────────────────────────────────
    seed = config.get('seed_data', {})
    users = [
        (seed['customer']['username'], hash_password(seed['customer']['password']),
         seed['customer']['email'], None, 'customer', 'active'),
        (seed['dealer']['username'],   hash_password(seed['dealer']['password']),
         seed['dealer']['email'],   None, 'dealer',   'active'),
        (seed['admin']['username'],    hash_password(seed['admin']['password']),
         seed['admin']['email'],    None, 'admin',    'active'),
    ]
    for u in users:
        cur.execute("""INSERT OR IGNORE INTO users
                       (username,password_hash,email,phone,user_type,status)
                       VALUES (?,?,?,?,?,?)""", u)

    # ── Categories — insert then look up real IDs ────────────────────────────
    category_names = [
        'Broadband',
        'Mobile',
        'TV',
        'VAS',
        'Business',
        'IoT & Smart Home',
        'Roaming & International',
    ]
    for name in category_names:
        cur.execute(
            "INSERT OR IGNORE INTO product_categories (category_name, parent_category) VALUES (?,?)",
            (name, None)
        )

    # Build a name→id map from the actual DB rows
    rows = cur.execute(
        "SELECT category_id, category_name FROM product_categories"
    ).fetchall()
    cat = {row[1]: row[0] for row in rows}

    BB  = cat['Broadband']
    MOB = cat['Mobile']
    TV  = cat['TV']
    VAS = cat['VAS']
    BIZ = cat['Business']
    IOT = cat['IoT & Smart Home']
    ROM = cat['Roaming & International']

    # ── Products (product_name, category_id, product_type, description, status)
    # billing_cycle must be 'monthly' or 'one-time' per schema CHECK constraint
    products = [
        # Broadband
        ('Fiber Home 100',          BB,  'Fiber',    'High-speed home fiber internet at 100 Mbps', 'active'),
        ('Fiber Home 500',          BB,  'Fiber',    'Ultra-fast home fiber internet at 500 Mbps', 'active'),
        ('Fiber Home 1000',         BB,  'Fiber',    'Gigabit home fiber — 1000 Mbps symmetrical', 'active'),
        ('Fiber Business 2000',     BB,  'Fiber',    '2 Gbps dedicated business fiber line', 'active'),
        ('DSL Basic',               BB,  'DSL',      'Affordable ADSL broadband up to 24 Mbps', 'active'),
        ('Fixed 5G Home',           BB,  '5G Fixed', 'Fixed 5G wireless home internet up to 600 Mbps', 'active'),
        # Mobile
        ('5G Mobile Unlimited',     MOB, '5G',       'Unlimited 5G data, calls & texts', 'active'),
        ('5G Mobile 50GB',          MOB, '5G',       '5G plan with 50 GB data per month', 'active'),
        ('4G Mobile Basic 10GB',    MOB, '4G',       'Affordable 4G plan with 10 GB data', 'active'),
        ('4G Mobile Plus 30GB',     MOB, '4G',       '4G plan with 30 GB and EU roaming', 'active'),
        ('Prepaid SIM Nordic',      MOB, 'Prepaid',  'Pay-as-you-go SIM valid across Nordics', 'active'),
        ('eSIM Traveller',          MOB, 'eSIM',     'Digital eSIM for frequent Nordic travellers', 'active'),
        ('Senior Mobile',           MOB, '4G',       'Simple 4G plan with large-button app & priority support', 'active'),
        ('Youth SIM 15GB',          MOB, '4G',       '4G plan for under-26s with 15 GB and social apps free', 'active'),
        # TV
        ('TV Standard',             TV,  'Cable',    '80 channels including sports & news', 'active'),
        ('TV Premium',              TV,  'Cable',    '150+ channels with HBO & streaming apps', 'active'),
        ('TV Nordic Sports',        TV,  'Cable',    'Live Nordic football, hockey & skiing coverage', 'active'),
        ('TV Kids Pack',            TV,  'Cable',    'Safe, ad-free kids channels — Disney+ & NickJr', 'active'),
        ('Streaming Bundle',        TV,  'OTT',      'Netflix + HBO Max + Viaplay in one subscription', 'active'),
        # VAS
        ('Cloud Storage 1TB',       VAS, 'VAS',      '1 TB personal cloud storage', 'active'),
        ('Security Suite',          VAS, 'VAS',      'Antivirus & cybersecurity for all devices', 'active'),
        ('Identity Guard',          VAS, 'VAS',      'Dark-web monitoring & identity theft alerts', 'active'),
        ('Family Safety',           VAS, 'VAS',      'Parental controls & screen-time management', 'active'),
        ('Premium Support',         VAS, 'VAS',      '24/7 priority tech support with same-day home visits', 'active'),
        ('Smart Wi-Fi Boost',       VAS, 'VAS',      'Mesh Wi-Fi extender rental for full-home coverage', 'active'),
        # Business
        ('Business Connect 500',    BIZ, 'Fiber',    'Dedicated 500 Mbps fiber for small offices', 'active'),
        ('Business Mobile Fleet',   BIZ, '5G',       '5G SIM fleet plan per seat with pooled data', 'active'),
        ('SD-WAN Managed',          BIZ, 'Enterprise','Managed SD-WAN with 99.99% SLA uptime', 'active'),
        ('VoIP Business Lines',     BIZ, 'VoIP',     'Cloud PBX with unlimited internal calls', 'active'),
        ('M2M Data SIM',            BIZ, 'IoT',      'Machine-to-machine SIM for POS terminals & kiosks', 'active'),
        # IoT & Smart Home
        ('Smart Home Starter',      IOT, 'IoT',      'Hub + 3 smart plugs + motion sensor bundle', 'active'),
        ('Smart Security Cam',      IOT, 'IoT',      'HD indoor/outdoor IP camera with cloud recording', 'active'),
        ('Connected Alarm',         IOT, 'IoT',      'Cellular home alarm with 24/7 monitoring', 'active'),
        # Roaming & International
        ('Nordic Roam Pass',        ROM, 'Roaming',  'Unlimited calls & 20 GB data across all Nordic countries', 'active'),
        ('Europe Data Pass 10GB',   ROM, 'Roaming',  '10 GB add-on valid in 40 European countries', 'active'),
        ('World Roam 5GB',          ROM, 'Roaming',  '5 GB global roaming add-on for 100+ countries', 'active'),
    ]

    for p in products:
        cur.execute("""INSERT OR IGNORE INTO products
                       (product_name,category_id,product_type,description,status)
                       VALUES (?,?,?,?,?)""", p)

    # Build a product name→id map
    prows = cur.execute("SELECT product_id, product_name FROM products").fetchall()
    pid = {row[1]: row[0] for row in prows}

    # ── Variants ─────────────────────────────────────────────────────────────
    variants = [
        (pid['Fiber Home 100'],          'Fiber 100 Mbps',          '100 Mbps',   'Fiber'),
        (pid['Fiber Home 500'],          'Fiber 500 Mbps',          '500 Mbps',   'Fiber'),
        (pid['Fiber Home 1000'],         'Fiber 1000 Mbps',         '1000 Mbps',  'Fiber'),
        (pid['Fiber Business 2000'],     'Fiber 2 Gbps Business',   '2000 Mbps',  'Fiber'),
        (pid['DSL Basic'],               'DSL 24 Mbps',             '24 Mbps',    'DSL'),
        (pid['Fixed 5G Home'],           'Fixed 5G 600 Mbps',       '600 Mbps',   '5G'),
        (pid['5G Mobile Unlimited'],     'Unlimited 5G',            'Unlimited',  '5G'),
        (pid['5G Mobile 50GB'],          '5G 50 GB',                '50 GB',      '5G'),
        (pid['4G Mobile Basic 10GB'],    '4G 10 GB',                '10 GB',      '4G'),
        (pid['4G Mobile Plus 30GB'],     '4G 30 GB',                '30 GB',      '4G'),
        (pid['Prepaid SIM Nordic'],      'Prepaid Nordic SIM',      None,         'Prepaid'),
        (pid['eSIM Traveller'],          'eSIM Digital',            None,         'eSIM'),
        (pid['Senior Mobile'],           'Senior 4G',               '5 GB',       '4G'),
        (pid['Youth SIM 15GB'],          'Youth 15 GB',             '15 GB',      '4G'),
        (pid['TV Standard'],             'TV Standard 80ch',        None,         'Cable'),
        (pid['TV Premium'],              'TV Premium 150+ch',       None,         'Cable'),
        (pid['TV Nordic Sports'],        'TV Nordic Sports Pack',   None,         'Cable'),
        (pid['TV Kids Pack'],            'TV Kids Pack',            None,         'Cable'),
        (pid['Streaming Bundle'],        'Streaming Triple Bundle', None,         'OTT'),
        (pid['Cloud Storage 1TB'],       '1 TB Cloud',              None,         'Cloud'),
        (pid['Security Suite'],          'Security Full Suite',     None,         'Software'),
        (pid['Identity Guard'],          'Identity Guard Basic',    None,         'Software'),
        (pid['Family Safety'],           'Family Safety',           None,         'Software'),
        (pid['Premium Support'],         'Premium Support Plan',    None,         'Support'),
        (pid['Smart Wi-Fi Boost'],       'Mesh Wi-Fi Rental',       None,         'Hardware'),
        (pid['Business Connect 500'],    'Biz 500 Mbps Fiber',      '500 Mbps',   'Fiber'),
        (pid['Business Mobile Fleet'],   'Fleet 5G per SIM',        'Pooled',     '5G'),
        (pid['SD-WAN Managed'],          'SD-WAN Managed',          None,         'Enterprise'),
        (pid['VoIP Business Lines'],     'VoIP 10 Lines',           None,         'VoIP'),
        (pid['M2M Data SIM'],            'M2M SIM',                 None,         'IoT'),
        (pid['Smart Home Starter'],      'Smart Home Starter Kit',  None,         'IoT'),
        (pid['Smart Security Cam'],      'HD Security Camera',      None,         'IoT'),
        (pid['Connected Alarm'],         'Cellular Alarm',          None,         'IoT'),
        (pid['Nordic Roam Pass'],        'Nordic Roam Pass',        '20 GB',      'Roaming'),
        (pid['Europe Data Pass 10GB'],   'Europe 10 GB Pass',       '10 GB',      'Roaming'),
        (pid['World Roam 5GB'],          'World 5 GB Pass',         '5 GB',       'Roaming'),
    ]
    for v in variants:
        cur.execute("""INSERT OR IGNORE INTO product_variants
                       (product_id,variant_name,speed,technology)
                       VALUES (?,?,?,?)""", v)

    # Build variant_id map: product_id → variant_id (one variant per product)
    vrows = cur.execute("SELECT variant_id, product_id FROM product_variants").fetchall()
    # last inserted variant per product
    vpid = {}
    for variant_id, product_id in vrows:
        vpid[product_id] = variant_id

    # ── Pricing — billing_cycle must be 'monthly' or 'one-time' ──────────────
    pricing = [
        (vpid[pid['Fiber Home 100']],          'EUR',  29.99, 'monthly'),
        (vpid[pid['Fiber Home 500']],          'EUR',  49.99, 'monthly'),
        (vpid[pid['Fiber Home 1000']],         'EUR',  69.99, 'monthly'),
        (vpid[pid['Fiber Business 2000']],     'EUR', 149.99, 'monthly'),
        (vpid[pid['DSL Basic']],               'EUR',   9.99, 'monthly'),
        (vpid[pid['Fixed 5G Home']],           'EUR',  39.99, 'monthly'),
        (vpid[pid['5G Mobile Unlimited']],     'EUR',  39.99, 'monthly'),
        (vpid[pid['5G Mobile 50GB']],          'EUR',  24.99, 'monthly'),
        (vpid[pid['4G Mobile Basic 10GB']],    'EUR',  14.99, 'monthly'),
        (vpid[pid['4G Mobile Plus 30GB']],     'EUR',  22.99, 'monthly'),
        (vpid[pid['Prepaid SIM Nordic']],      'EUR',   5.00, 'one-time'),
        (vpid[pid['eSIM Traveller']],          'EUR',   3.99, 'one-time'),
        (vpid[pid['Senior Mobile']],           'EUR',  12.99, 'monthly'),
        (vpid[pid['Youth SIM 15GB']],          'EUR',  11.99, 'monthly'),
        (vpid[pid['TV Standard']],             'EUR',  19.99, 'monthly'),
        (vpid[pid['TV Premium']],              'EUR',  34.99, 'monthly'),
        (vpid[pid['TV Nordic Sports']],        'EUR',  14.99, 'monthly'),
        (vpid[pid['TV Kids Pack']],            'EUR',   7.99, 'monthly'),
        (vpid[pid['Streaming Bundle']],        'EUR',  27.99, 'monthly'),
        (vpid[pid['Cloud Storage 1TB']],       'EUR',   4.99, 'monthly'),
        (vpid[pid['Security Suite']],          'EUR',   7.99, 'monthly'),
        (vpid[pid['Identity Guard']],          'EUR',   3.99, 'monthly'),
        (vpid[pid['Family Safety']],           'EUR',   5.99, 'monthly'),
        (vpid[pid['Premium Support']],         'EUR',  12.99, 'monthly'),
        (vpid[pid['Smart Wi-Fi Boost']],       'EUR',   6.99, 'monthly'),
        (vpid[pid['Business Connect 500']],    'EUR',  89.99, 'monthly'),
        (vpid[pid['Business Mobile Fleet']],   'EUR',  19.99, 'monthly'),
        (vpid[pid['SD-WAN Managed']],          'EUR', 199.99, 'monthly'),
        (vpid[pid['VoIP Business Lines']],     'EUR',  49.99, 'monthly'),
        (vpid[pid['M2M Data SIM']],            'EUR',   2.99, 'monthly'),
        (vpid[pid['Smart Home Starter']],      'EUR',  49.99, 'one-time'),
        (vpid[pid['Smart Security Cam']],      'EUR',  79.99, 'one-time'),
        (vpid[pid['Connected Alarm']],         'EUR',  19.99, 'monthly'),
        (vpid[pid['Nordic Roam Pass']],        'EUR',  14.99, 'monthly'),
        (vpid[pid['Europe Data Pass 10GB']],   'EUR',   9.99, 'one-time'),
        (vpid[pid['World Roam 5GB']],          'EUR',  14.99, 'one-time'),
    ]
    for p in pricing:
        cur.execute("""INSERT OR IGNORE INTO pricing
                       (variant_id,currency_code,base_price,billing_cycle,effective_from,effective_to)
                       VALUES (?,?,?,?,'2026-01-01',NULL)""", p)

    # ── Campaigns ─────────────────────────────────────────────────────────────
    campaigns = [
        ('Summer Deal',        '20% off all Fiber plans this summer!', 'percentage', 20, '2026-01-01', '2027-12-31'),
        ('5G Launch Offer',    'Flat €5 off any 5G plan',              'fixed',       5, '2026-01-01', '2027-12-31'),
        ('TV Bundle Promo',    '15% off TV packages',                  'percentage', 15, '2026-01-01', '2027-12-31'),
        ('Nordic Roam Deal',   '10% off all roaming passes',           'percentage', 10, '2026-01-01', '2027-12-31'),
        ('Business Boost',     '25% off Business Connect 500',         'percentage', 25, '2026-01-01', '2027-12-31'),
        ('Youth Discount',     '€2 off Youth SIM plan',                'fixed',       2, '2026-01-01', '2027-12-31'),
    ]
    for c in campaigns:
        cur.execute("""INSERT OR IGNORE INTO campaigns
                       (name,description,discount_type,discount_value,valid_from,valid_to)
                       VALUES (?,?,?,?,?,?)""", c)

    # Build campaign name→id map
    crows = cur.execute("SELECT campaign_id, name FROM campaigns").fetchall()
    cid = {row[1]: row[0] for row in crows}

    # ── Product–Campaign mappings ─────────────────────────────────────────────
    mappings = [
        (pid['Fiber Home 100'],        cid['Summer Deal']),
        (pid['Fiber Home 500'],        cid['Summer Deal']),
        (pid['Fiber Home 1000'],       cid['Summer Deal']),
        (pid['Fiber Business 2000'],   cid['Summer Deal']),
        (pid['5G Mobile Unlimited'],   cid['5G Launch Offer']),
        (pid['5G Mobile 50GB'],        cid['5G Launch Offer']),
        (pid['TV Standard'],           cid['TV Bundle Promo']),
        (pid['TV Premium'],            cid['TV Bundle Promo']),
        (pid['TV Nordic Sports'],      cid['TV Bundle Promo']),
        (pid['Nordic Roam Pass'],      cid['Nordic Roam Deal']),
        (pid['Europe Data Pass 10GB'], cid['Nordic Roam Deal']),
        (pid['World Roam 5GB'],        cid['Nordic Roam Deal']),
        (pid['Business Connect 500'],  cid['Business Boost']),
        (pid['Youth SIM 15GB'],        cid['Youth Discount']),
    ]
    for m in mappings:
        cur.execute("INSERT OR IGNORE INTO product_campaign_map (product_id,campaign_id) VALUES (?,?)", m)

    # ── Bundles ───────────────────────────────────────────────────────────────
    bundles_def = [
        ('Home Bundle',       'Fiber 100 + TV Standard combo',                     10),
        ('Ultimate Bundle',   'Fiber 500 + TV Premium + 5G Mobile combo',           15),
        ('Nordic Bundle',     'Fiber 100 + Nordic Roam Pass + Security Suite',      12),
        ('Business Starter',  'Biz 500 Fiber + VoIP Lines + Security Suite',        10),
        ('Smart Home Bundle', 'Fiber 100 + Smart Home Starter + Smart Security Cam', 8),
    ]
    for b in bundles_def:
        cur.execute("""INSERT OR IGNORE INTO bundles (bundle_name,description,discount_percentage)
                       VALUES (?,?,?)""", b)

    brows = cur.execute("SELECT bundle_id, bundle_name FROM bundles").fetchall()
    bid = {row[1]: row[0] for row in brows}

    bundle_products = [
        (bid['Home Bundle'],       pid['Fiber Home 100']),
        (bid['Home Bundle'],       pid['TV Standard']),
        (bid['Ultimate Bundle'],   pid['Fiber Home 500']),
        (bid['Ultimate Bundle'],   pid['TV Premium']),
        (bid['Ultimate Bundle'],   pid['5G Mobile Unlimited']),
        (bid['Nordic Bundle'],     pid['Fiber Home 100']),
        (bid['Nordic Bundle'],     pid['Nordic Roam Pass']),
        (bid['Nordic Bundle'],     pid['Security Suite']),
        (bid['Business Starter'],  pid['Business Connect 500']),
        (bid['Business Starter'],  pid['VoIP Business Lines']),
        (bid['Business Starter'],  pid['Security Suite']),
        (bid['Smart Home Bundle'], pid['Fiber Home 100']),
        (bid['Smart Home Bundle'], pid['Smart Home Starter']),
        (bid['Smart Home Bundle'], pid['Smart Security Cam']),
    ]
    for bp in bundle_products:
        cur.execute("INSERT OR IGNORE INTO bundle_products (bundle_id,product_id) VALUES (?,?)", bp)

    # ── Discount codes ────────────────────────────────────────────────────────
    codes = [
        ('WELCOME10', 'percentage', 10, '2026-01-01', '2028-12-31', 1000),
        ('SAVE5',     'fixed',       5, '2026-01-01', '2028-12-31',  500),
        ('NORDIC20',  'percentage', 20, '2026-01-01', '2027-12-31',  200),
        ('BIZ15',     'percentage', 15, '2026-01-01', '2027-12-31',  100),
    ]
    for c in codes:
        cur.execute("""INSERT OR IGNORE INTO discount_codes
                       (code,discount_type,discount_value,valid_from,valid_to,usage_limit)
                       VALUES (?,?,?,?,?,?)""", c)

    # ── Product configurations ────────────────────────────────────────────────
    configs = [
        (pid['Fiber Home 100'],        'router',        'included'),
        (pid['Fiber Home 100'],        'installation',  'professional'),
        (pid['Fiber Home 500'],        'router',        'wifi6_included'),
        (pid['Fiber Home 500'],        'installation',  'professional'),
        (pid['Fiber Home 1000'],       'router',        'wifi7_included'),
        (pid['Fiber Home 1000'],       'installation',  'professional'),
        (pid['Fiber Business 2000'],   'router',        'enterprise_router'),
        (pid['Fiber Business 2000'],   'installation',  'enterprise'),
        (pid['DSL Basic'],             'modem',         'included'),
        (pid['Fixed 5G Home'],         'router',        '5g_cpe_included'),
        (pid['5G Mobile Unlimited'],   'sim_type',      'nano_sim'),
        (pid['5G Mobile Unlimited'],   'roaming',       'nordic_eu_included'),
        (pid['5G Mobile 50GB'],        'sim_type',      'nano_sim'),
        (pid['4G Mobile Basic 10GB'],  'sim_type',      'nano_sim'),
        (pid['4G Mobile Plus 30GB'],   'sim_type',      'nano_sim'),
        (pid['4G Mobile Plus 30GB'],   'roaming',       'eu_included'),
        (pid['Prepaid SIM Nordic'],    'sim_type',      'nano_sim'),
        (pid['eSIM Traveller'],        'sim_type',      'esim'),
        (pid['TV Standard'],           'set_top_box',   'included'),
        (pid['TV Premium'],            'set_top_box',   '4k_included'),
        (pid['TV Nordic Sports'],      'set_top_box',   '4k_included'),
        (pid['Business Connect 500'],  'router',        'enterprise_router'),
        (pid['Business Connect 500'],  'sla',           '99.9%'),
        (pid['SD-WAN Managed'],        'sla',           '99.99%'),
        (pid['SD-WAN Managed'],        'support',       '24x7'),
        (pid['Smart Home Starter'],    'hub',           'included'),
        (pid['Smart Home Starter'],    'smart_plugs',   '3'),
        (pid['Connected Alarm'],       'monitoring',    '24x7'),
    ]
    for c in configs:
        cur.execute("""INSERT OR IGNORE INTO product_configurations
                       (product_id,config_key,config_value)
                       VALUES (?,?,?)""", c)

    conn.commit()
    print(f"✅ Seed data inserted — {len(products)} products across {len(category_names)} categories.")
