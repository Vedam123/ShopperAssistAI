-- ============================================================
-- Telecom Dealer Application - Database Schema
-- ============================================================

PRAGMA foreign_keys = ON;

-- CURRENCIES
CREATE TABLE IF NOT EXISTS currencies (
    currency_code TEXT PRIMARY KEY,
    symbol TEXT NOT NULL
);

-- ADDRESSES
CREATE TABLE IF NOT EXISTS addresses (
    address_id INTEGER PRIMARY KEY AUTOINCREMENT,
    street TEXT NOT NULL,
    city TEXT NOT NULL,
    postal_code TEXT NOT NULL,
    country TEXT NOT NULL
);

-- USERS
CREATE TABLE IF NOT EXISTS users (
    user_id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT,
    user_type TEXT CHECK(user_type IN ('customer','dealer','admin')) NOT NULL DEFAULT 'customer',
    status TEXT CHECK(status IN ('active','inactive')) NOT NULL DEFAULT 'active',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- USER PROFILES
CREATE TABLE IF NOT EXISTS user_profiles (
    profile_id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(user_id),
    first_name TEXT,
    last_name TEXT,
    ssn TEXT,
    company_code TEXT,
    address_id INTEGER REFERENCES addresses(address_id)
);

-- PRODUCT CATEGORIES
CREATE TABLE IF NOT EXISTS product_categories (
    category_id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_name TEXT NOT NULL,
    parent_category TEXT
);

-- PRODUCTS
CREATE TABLE IF NOT EXISTS products (
    product_id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_name TEXT NOT NULL,
    category_id INTEGER REFERENCES product_categories(category_id),
    product_type TEXT,
    description TEXT,
    status TEXT CHECK(status IN ('active','inactive')) DEFAULT 'active'
);

-- PRODUCT VARIANTS
CREATE TABLE IF NOT EXISTS product_variants (
    variant_id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL REFERENCES products(product_id),
    variant_name TEXT NOT NULL,
    speed TEXT,
    technology TEXT
);

-- PRICING
CREATE TABLE IF NOT EXISTS pricing (
    price_id INTEGER PRIMARY KEY AUTOINCREMENT,
    variant_id INTEGER NOT NULL REFERENCES product_variants(variant_id),
    currency_code TEXT NOT NULL REFERENCES currencies(currency_code),
    base_price REAL NOT NULL,
    billing_cycle TEXT CHECK(billing_cycle IN ('monthly','one-time')) DEFAULT 'monthly',
    effective_from DATE,
    effective_to DATE
);

-- CAMPAIGNS
CREATE TABLE IF NOT EXISTS campaigns (
    campaign_id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    discount_type TEXT CHECK(discount_type IN ('percentage','fixed')) NOT NULL,
    discount_value REAL NOT NULL,
    valid_from DATE,
    valid_to DATE
);

-- PRODUCT CAMPAIGN MAP
CREATE TABLE IF NOT EXISTS product_campaign_map (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL REFERENCES products(product_id),
    campaign_id INTEGER NOT NULL REFERENCES campaigns(campaign_id)
);

-- BUNDLES
CREATE TABLE IF NOT EXISTS bundles (
    bundle_id INTEGER PRIMARY KEY AUTOINCREMENT,
    bundle_name TEXT NOT NULL,
    description TEXT,
    discount_percentage REAL NOT NULL DEFAULT 0
);

-- BUNDLE PRODUCTS
CREATE TABLE IF NOT EXISTS bundle_products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    bundle_id INTEGER NOT NULL REFERENCES bundles(bundle_id),
    product_id INTEGER NOT NULL REFERENCES products(product_id)
);

-- CARTS
CREATE TABLE IF NOT EXISTS carts (
    cart_id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(user_id),
    status TEXT CHECK(status IN ('active','checked_out')) DEFAULT 'active',
    discount_code TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- CART ITEMS
CREATE TABLE IF NOT EXISTS cart_items (
    cart_item_id INTEGER PRIMARY KEY AUTOINCREMENT,
    cart_id INTEGER NOT NULL REFERENCES carts(cart_id),
    product_id INTEGER NOT NULL REFERENCES products(product_id),
    variant_id INTEGER NOT NULL REFERENCES product_variants(variant_id),
    quantity INTEGER NOT NULL DEFAULT 1,
    price_at_time REAL NOT NULL
);

-- DISCOUNT CODES
CREATE TABLE IF NOT EXISTS discount_codes (
    code TEXT PRIMARY KEY,
    discount_type TEXT CHECK(discount_type IN ('percentage','fixed')) NOT NULL,
    discount_value REAL NOT NULL,
    valid_from DATE,
    valid_to DATE,
    usage_limit INTEGER,
    times_used INTEGER DEFAULT 0
);

-- AVAILABILITY CHECKS
CREATE TABLE IF NOT EXISTS availability_checks (
    check_id INTEGER PRIMARY KEY AUTOINCREMENT,
    address_id INTEGER REFERENCES addresses(address_id),
    product_id INTEGER REFERENCES products(product_id),
    availability_status TEXT CHECK(availability_status IN ('available','unavailable')) DEFAULT 'available',
    checked_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- PRODUCT CONFIGURATIONS
CREATE TABLE IF NOT EXISTS product_configurations (
    config_id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL REFERENCES products(product_id),
    config_key TEXT NOT NULL,
    config_value TEXT NOT NULL
);

-- ORDERS
CREATE TABLE IF NOT EXISTS orders (
    order_id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(user_id),
    total_amount REAL NOT NULL,
    currency_code TEXT REFERENCES currencies(currency_code),
    status TEXT CHECK(status IN ('pending','completed','cancelled')) DEFAULT 'pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ORDER ITEMS
CREATE TABLE IF NOT EXISTS order_items (
    order_item_id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES orders(order_id),
    product_id INTEGER NOT NULL,
    variant_id INTEGER NOT NULL,
    price REAL NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1
);

-- CREDIT CHECKS
CREATE TABLE IF NOT EXISTS credit_checks (
    check_id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(user_id),
    ssn_or_code TEXT,
    status TEXT CHECK(status IN ('approved','rejected')) DEFAULT 'approved',
    checked_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- CONTRACTS
CREATE TABLE IF NOT EXISTS contracts (
    contract_id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES orders(order_id),
    terms_text TEXT,
    signed INTEGER DEFAULT 0,
    signed_at DATETIME
);

-- AI REQUESTS
CREATE TABLE IF NOT EXISTS ai_requests (
    request_id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(user_id),
    query_text TEXT NOT NULL,
    response_text TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
