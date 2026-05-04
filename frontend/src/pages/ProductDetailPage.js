import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getProduct, addToCart } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

export default function ProductDetailPage() {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [toast, setToast] = useState('');
  const { user } = useAuth();
  const { refreshCart } = useCart();
  const navigate = useNavigate();

  useEffect(() => {
    getProduct(id).then(res => {
      setProduct(res.data);
      setSelectedVariant(res.data.variants[0]);
    }).finally(() => setLoading(false));
  }, [id]);

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 2500); };

  const handleAdd = async () => {
    if (!user) { navigate('/login'); return; }
    setAdding(true);
    try {
      await addToCart({ product_id: product.product_id, variant_id: selectedVariant.variant_id, quantity: 1 });
      await refreshCart();
      showToast('✅ Added to cart!');
    } catch { showToast('❌ Failed to add.'); }
    finally { setAdding(false); }
  };

  if (loading) return <div className="page-loader"><div className="spinner" /></div>;
  if (!product) return <div style={{ padding: 40, textAlign: 'center' }}>Product not found.</div>;

  const campaign = product.campaigns[0];
  const discountedPrice = campaign && selectedVariant
    ? campaign.discount_type === 'percentage'
      ? selectedVariant.base_price * (1 - campaign.discount_value / 100)
      : selectedVariant.base_price - campaign.discount_value
    : null;

  return (
    <div style={styles.page}>
      {toast && <div style={styles.toast}>{toast}</div>}
      <div className="container" style={{ paddingTop: 40, paddingBottom: 60 }}>
        <button onClick={() => navigate(-1)} style={styles.back}>← Back</button>
        <div style={styles.grid}>
          {/* Left */}
          <div>
            <div style={styles.iconCard}>
              <span style={styles.bigIcon}>
                {product.category_name === 'Broadband' ? '🌐' :
                 product.category_name === 'Mobile' ? '📱' :
                 product.category_name === 'TV' ? '📺' : '⚡'}
              </span>
            </div>
            {campaign && (
              <div className="card" style={{ padding: 20, marginTop: 20 }}>
                <h4 style={{ fontWeight: 700, marginBottom: 8, color: '#d97706' }}>🎯 Active Campaign</h4>
                <p style={{ fontWeight: 700 }}>{campaign.name}</p>
                <p style={{ color: '#64748b', fontSize: 14 }}>{campaign.description}</p>
                <div className="badge badge-warning" style={{ marginTop: 8 }}>
                  {campaign.discount_type === 'percentage' ? `-${campaign.discount_value}%` : `-€${campaign.discount_value}`} OFF
                </div>
              </div>
            )}
          </div>

          {/* Right */}
          <div>
            <div className="badge badge-primary" style={{ marginBottom: 12 }}>{product.category_name}</div>
            <h1 style={styles.title}>{product.product_name}</h1>
            <p style={styles.desc}>{product.description}</p>

            {/* Variants */}
            <h3 style={styles.sectionLabel}>Select Plan</h3>
            <div style={styles.variants}>
              {product.variants.map(v => (
                <button key={v.variant_id}
                  onClick={() => setSelectedVariant(v)}
                  style={{ ...styles.variantBtn, ...(selectedVariant?.variant_id === v.variant_id ? styles.variantBtnActive : {}) }}>
                  <span style={{ fontWeight: 700 }}>{v.variant_name}</span>
                  {v.speed && <span style={{ fontSize: 12, color: '#64748b' }}>Speed: {v.speed}</span>}
                  {v.technology && <span style={{ fontSize: 12, color: '#6366f1' }}>{v.technology}</span>}
                  <span style={{ fontWeight: 700, color: '#6366f1' }}>€{v.base_price?.toFixed(2)}/mo</span>
                </button>
              ))}
            </div>

            {/* Price */}
            {selectedVariant && (
              <div style={styles.priceBlock}>
                {discountedPrice ? (
                  <>
                    <span style={styles.originalPrice}>€{selectedVariant.base_price.toFixed(2)}</span>
                    <span style={styles.price}>€{discountedPrice.toFixed(2)}</span>
                  </>
                ) : (
                  <span style={styles.price}>€{selectedVariant.base_price?.toFixed(2)}</span>
                )}
                <span style={styles.cycle}>/ {selectedVariant.billing_cycle}</span>
              </div>
            )}

            {/* Configurations */}
            {Object.keys(product.configurations || {}).length > 0 && (
              <>
                <h3 style={styles.sectionLabel}>What's included</h3>
                <div style={styles.configGrid}>
                  {Object.entries(product.configurations).map(([key, val]) => (
                    <div key={key} style={styles.configItem}>
                      <span style={{ fontWeight: 600, textTransform: 'capitalize' }}>{key.replace('_', ' ')}</span>
                      <span style={{ color: '#059669', fontWeight: 600 }}>✅ {val}</span>
                    </div>
                  ))}
                </div>
              </>
            )}

            <button onClick={handleAdd} className="btn btn-primary btn-lg" style={{ marginTop: 28, width: '100%' }} disabled={adding}>
              {adding ? 'Adding...' : '🛒 Add to Cart'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const styles = {
  page: { background: '#f8fafc', minHeight: 'calc(100vh - 64px)' },
  back: { background: 'none', border: 'none', color: '#6366f1', fontWeight: 600, cursor: 'pointer', fontSize: 14, marginBottom: 24 },
  grid: { display: 'grid', gridTemplateColumns: '300px 1fr', gap: 40 },
  iconCard: { background: 'linear-gradient(135deg, #eef2ff, #e0f2fe)', borderRadius: 20, padding: 60, textAlign: 'center' },
  bigIcon: { fontSize: 80 },
  title: { fontSize: 32, fontWeight: 800, color: '#1e293b', marginBottom: 14 },
  desc: { color: '#64748b', fontSize: 16, lineHeight: 1.7, marginBottom: 28 },
  sectionLabel: { fontSize: 14, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#94a3b8', marginBottom: 12 },
  variants: { display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 28 },
  variantBtn: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 18px', border: '2px solid #e2e8f0', borderRadius: 12, background: '#fff', cursor: 'pointer', gap: 10 },
  variantBtnActive: { border: '2px solid #6366f1', background: '#eef2ff' },
  priceBlock: { display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 24 },
  price: { fontSize: 40, fontWeight: 800, color: '#6366f1' },
  originalPrice: { fontSize: 24, color: '#94a3b8', textDecoration: 'line-through' },
  cycle: { fontSize: 16, color: '#94a3b8' },
  configGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 },
  configItem: { background: '#f0fdf4', border: '1px solid #a7f3d0', borderRadius: 8, padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 },
  toast: { position: 'fixed', top: 80, right: 24, background: '#1e293b', color: '#fff', padding: '12px 20px', borderRadius: 10, zIndex: 2000, fontWeight: 600, fontSize: 14 },
};
