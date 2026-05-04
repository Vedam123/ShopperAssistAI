import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getProducts, getCategories, addToCart } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

const CATEGORY_ICONS = { Broadband: '🌐', Mobile: '📱', TV: '📺', VAS: '⚡' };

export default function CatalogPage() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCat, setSelectedCat] = useState(null);
  const [loading, setLoading] = useState(true);
  const [addingId, setAddingId] = useState(null);
  const [toast, setToast] = useState('');
  const { user } = useAuth();
  const { refreshCart } = useCart();
  const navigate = useNavigate();

  useEffect(() => {
    Promise.all([getCategories(), getProducts({ category_id: selectedCat })])
      .then(([cats, prods]) => {
        setCategories(cats.data);
        setProducts(prods.data);
      }).finally(() => setLoading(false));
  }, [selectedCat]);

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 2500); };

  const handleAddToCart = async (product) => {
    if (!user) { navigate('/login'); return; }
    setAddingId(product.product_id);
    try {
      const variant = product.variants[0];
      await addToCart({ product_id: product.product_id, variant_id: variant.variant_id, quantity: 1 });
      await refreshCart();
      showToast(`✅ ${product.product_name} added to cart!`);
    } catch { showToast('❌ Failed to add to cart.'); }
    finally { setAddingId(null); }
  };

  return (
    <div style={styles.page}>
      {toast && <div style={styles.toast}>{toast}</div>}

      {/* Sidebar */}
      <aside style={styles.sidebar}>
        <h3 style={styles.filterTitle}>Categories</h3>
        <button onClick={() => setSelectedCat(null)}
          style={{ ...styles.catBtn, ...(selectedCat === null ? styles.catBtnActive : {}) }}>
          🛍️ All Products
        </button>
        {categories.map(cat => (
          <button key={cat.category_id}
            onClick={() => setSelectedCat(cat.category_id)}
            style={{ ...styles.catBtn, ...(selectedCat === cat.category_id ? styles.catBtnActive : {}) }}>
            {CATEGORY_ICONS[cat.category_name] || '📦'} {cat.category_name}
          </button>
        ))}
      </aside>

      {/* Main */}
      <main style={styles.main}>
        <div style={styles.topBar}>
          <h1 style={styles.pageTitle}>
            {selectedCat ? categories.find(c => c.category_id === selectedCat)?.category_name : 'All Products'}
          </h1>
          <span style={styles.count}>{products.length} plans available</span>
        </div>

        {loading ? (
          <div className="page-loader"><div className="spinner" /></div>
        ) : (
          <div className="grid grid-3">
            {products.map(product => (
              <ProductCard
                key={product.product_id}
                product={product}
                onAddToCart={handleAddToCart}
                adding={addingId === product.product_id}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

function ProductCard({ product, onAddToCart, adding }) {
  const variant = product.variants[0];
  const campaign = product.campaigns[0];
  const discountedPrice = campaign
    ? campaign.discount_type === 'percentage'
      ? variant?.base_price * (1 - campaign.discount_value / 100)
      : variant?.base_price - campaign.discount_value
    : null;

  return (
    <div className="card" style={styles.card}>
      {campaign && (
        <div style={styles.campaignBadge}>
          🎯 {campaign.name}
        </div>
      )}
      <div style={styles.cardBody}>
        <div style={styles.productIcon}>
          {product.category_name === 'Broadband' ? '🌐' :
           product.category_name === 'Mobile' ? '📱' :
           product.category_name === 'TV' ? '📺' : '⚡'}
        </div>
        <div className="badge badge-primary" style={{ marginBottom: 12 }}>{product.product_type}</div>
        <h3 style={styles.productName}>{product.product_name}</h3>
        <p style={styles.productDesc}>{product.description}</p>

        {variant && (
          <div style={styles.priceBlock}>
            {discountedPrice ? (
              <>
                <span style={styles.originalPrice}>{variant.currency_symbol}{variant.base_price.toFixed(2)}</span>
                <span style={styles.price}>{variant.currency_symbol}{discountedPrice.toFixed(2)}</span>
              </>
            ) : (
              <span style={styles.price}>{variant.currency_symbol}{variant.base_price?.toFixed(2)}</span>
            )}
            <span style={styles.cycle}>/{variant.billing_cycle}</span>
          </div>
        )}

        {product.configurations?.router && (
          <div style={styles.configTag}>✅ Router {product.configurations.router}</div>
        )}

        <div style={styles.cardActions}>
          <Link to={`/product/${product.product_id}`} className="btn btn-secondary btn-sm" style={{ flex: 1 }}>
            Details
          </Link>
          <button onClick={() => onAddToCart(product)} className="btn btn-primary btn-sm" style={{ flex: 1 }} disabled={adding}>
            {adding ? '...' : '🛒 Add'}
          </button>
        </div>
      </div>
    </div>
  );
}

const styles = {
  page: { display: 'flex', minHeight: 'calc(100vh - 64px)' },
  sidebar: { width: 220, background: '#fff', borderRight: '1px solid #e2e8f0', padding: '24px 16px', flexShrink: 0 },
  filterTitle: { fontSize: 13, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#94a3b8', marginBottom: 14 },
  catBtn: { display: 'block', width: '100%', padding: '10px 14px', border: 'none', background: 'none', borderRadius: 10, textAlign: 'left', fontWeight: 500, fontSize: 14, color: '#475569', cursor: 'pointer', marginBottom: 4, transition: 'all 0.15s' },
  catBtnActive: { background: '#e0e7ff', color: '#4f46e5', fontWeight: 700 },
  main: { flex: 1, padding: '28px 32px', background: '#f8fafc' },
  topBar: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28 },
  pageTitle: { fontSize: 26, fontWeight: 800, color: '#1e293b' },
  count: { color: '#94a3b8', fontSize: 14 },
  card: { display: 'flex', flexDirection: 'column', position: 'relative', transition: 'transform 0.2s, box-shadow 0.2s' },
  campaignBadge: { background: 'linear-gradient(135deg, #f59e0b, #d97706)', color: '#fff', padding: '6px 16px', fontSize: 12, fontWeight: 700 },
  cardBody: { padding: 20, flex: 1, display: 'flex', flexDirection: 'column' },
  productIcon: { fontSize: 36, marginBottom: 12 },
  productName: { fontSize: 16, fontWeight: 700, color: '#1e293b', marginBottom: 8 },
  productDesc: { fontSize: 13, color: '#64748b', lineHeight: 1.5, marginBottom: 16, flex: 1 },
  priceBlock: { display: 'flex', alignItems: 'baseline', gap: 6, marginBottom: 12 },
  price: { fontSize: 24, fontWeight: 800, color: '#6366f1' },
  originalPrice: { fontSize: 16, color: '#94a3b8', textDecoration: 'line-through' },
  cycle: { fontSize: 13, color: '#94a3b8' },
  configTag: { fontSize: 12, color: '#059669', background: '#d1fae5', padding: '4px 10px', borderRadius: 6, marginBottom: 16, display: 'inline-block' },
  cardActions: { display: 'flex', gap: 8, marginTop: 'auto' },
  toast: {
    position: 'fixed', top: 80, right: 24, background: '#1e293b', color: '#fff',
    padding: '12px 20px', borderRadius: 10, zIndex: 2000, fontWeight: 600, fontSize: 14,
    boxShadow: '0 8px 20px rgba(0,0,0,0.2)',
  },
};
