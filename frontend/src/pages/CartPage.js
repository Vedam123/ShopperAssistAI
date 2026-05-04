import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { viewCart, removeFromCart, applyDiscount, clearCart } from '../services/api';
import { useCart } from '../context/CartContext';

export default function CartPage() {
  const [cart, setCartData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [discountCode, setDiscountCode] = useState('');
  const [discountMsg, setDiscountMsg] = useState('');
  const { refreshCart } = useCart();
  const navigate = useNavigate();

  const loadCart = async () => {
    try { const res = await viewCart(); setCartData(res.data); }
    catch { setCartData(null); }
    finally { setLoading(false); }
  };

  useEffect(() => { loadCart(); }, []);

  const handleRemove = async (itemId) => {
    await removeFromCart(itemId);
    loadCart(); refreshCart();
  };

  const handleApplyDiscount = async () => {
    try {
      const res = await applyDiscount(discountCode);
      setDiscountMsg(`✅ Applied: ${res.data.discount_type === 'percentage' ? res.data.discount_value + '%' : '€' + res.data.discount_value} off`);
      loadCart();
    } catch (err) {
      setDiscountMsg('❌ ' + (err.response?.data?.error || 'Invalid code'));
    }
  };

  const handleClear = async () => { await clearCart(); loadCart(); refreshCart(); };

  if (loading) return <div className="page-loader"><div className="spinner" /></div>;

  const isEmpty = !cart?.items?.length;

  return (
    <div style={styles.page}>
      <div className="container" style={{ paddingTop: 40, paddingBottom: 60 }}>
        <h1 style={styles.pageTitle}>🛒 Shopping Cart</h1>

        {isEmpty ? (
          <div style={styles.emptyState}>
            <div style={{ fontSize: 64 }}>🛒</div>
            <h2>Your cart is empty</h2>
            <p style={{ color: '#64748b' }}>Browse our plans and add something!</p>
            <button onClick={() => navigate('/catalog')} className="btn btn-primary" style={{ marginTop: 20 }}>Browse Plans</button>
          </div>
        ) : (
          <div style={styles.grid}>
            {/* Items */}
            <div>
              {cart.items.map(item => (
                <div key={item.cart_item_id} className="card" style={styles.cartItem}>
                  <div style={styles.itemInfo}>
                    <h3 style={styles.itemName}>{item.product_name}</h3>
                    <p style={{ color: '#64748b', fontSize: 14 }}>{item.variant_name} · {item.technology}</p>
                  </div>
                  <div style={styles.itemRight}>
                    <span style={styles.itemPrice}>€{(item.price_at_time * item.quantity).toFixed(2)}</span>
                    <span style={{ color: '#94a3b8', fontSize: 13 }}>Qty: {item.quantity}</span>
                    <button onClick={() => handleRemove(item.cart_item_id)} className="btn btn-danger btn-sm">Remove</button>
                  </div>
                </div>
              ))}

              <button onClick={handleClear} style={styles.clearBtn}>🗑 Clear cart</button>

              {/* Discount */}
              <div className="card" style={{ padding: 20, marginTop: 16 }}>
                <h4 style={{ fontWeight: 700, marginBottom: 14 }}>🎟 Discount Code</h4>
                <div style={{ display: 'flex', gap: 10 }}>
                  <input className="form-control" placeholder="e.g. WELCOME10"
                    value={discountCode} onChange={e => setDiscountCode(e.target.value.toUpperCase())} />
                  <button onClick={handleApplyDiscount} className="btn btn-primary">Apply</button>
                </div>
                {discountMsg && <p style={{ marginTop: 10, fontWeight: 600, fontSize: 14 }}>{discountMsg}</p>}
                <p style={{ fontSize: 12, color: '#94a3b8', marginTop: 8 }}>Try: WELCOME10 or SAVE5</p>
              </div>
            </div>

            {/* Summary */}
            <div>
              <div className="card" style={{ padding: 24 }}>
                <h3 style={{ fontWeight: 800, marginBottom: 20 }}>Order Summary</h3>
                <div style={styles.summaryRow}><span>Subtotal</span><span>€{cart.subtotal?.toFixed(2)}</span></div>
                {cart.campaign_discount > 0 && (
                  <div style={{ ...styles.summaryRow, color: '#059669' }}>
                    <span>Campaign discount</span><span>-€{cart.campaign_discount?.toFixed(2)}</span>
                  </div>
                )}
                {cart.discount_amount > 0 && (
                  <div style={{ ...styles.summaryRow, color: '#059669' }}>
                    <span>Promo code ({cart.discount_code})</span><span>-€{cart.discount_amount?.toFixed(2)}</span>
                  </div>
                )}
                <div style={styles.divider} />
                <div style={{ ...styles.summaryRow, fontWeight: 800, fontSize: 20 }}>
                  <span>Total</span><span style={{ color: '#6366f1' }}>€{cart.total?.toFixed(2)}</span>
                </div>
                <button onClick={() => navigate('/checkout')} className="btn btn-primary btn-lg" style={{ width: '100%', marginTop: 20 }}>
                  Proceed to Checkout →
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  page: { background: '#f8fafc', minHeight: 'calc(100vh - 64px)' },
  pageTitle: { fontSize: 28, fontWeight: 800, marginBottom: 28 },
  emptyState: { textAlign: 'center', padding: '80px 20px' },
  grid: { display: 'grid', gridTemplateColumns: '1fr 360px', gap: 28, alignItems: 'start' },
  cartItem: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 24px', marginBottom: 12 },
  itemInfo: { flex: 1 },
  itemName: { fontWeight: 700, fontSize: 16, marginBottom: 4 },
  itemRight: { display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 },
  itemPrice: { fontWeight: 800, fontSize: 18, color: '#6366f1' },
  clearBtn: { background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: 13, marginTop: 8 },
  summaryRow: { display: 'flex', justifyContent: 'space-between', fontSize: 15, marginBottom: 12 },
  divider: { height: 1, background: '#e2e8f0', margin: '16px 0' },
};
