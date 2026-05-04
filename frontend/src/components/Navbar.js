import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useEffect } from 'react';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { cartCount, refreshCart } = useCart();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) refreshCart();
  }, [user, refreshCart]);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <nav style={styles.nav}>
      <div className="container" style={styles.inner}>
        <Link to="/" style={styles.logo}>
          <span style={styles.logoIcon}>📡</span>
          <span>TelecomHub</span>
        </Link>

        <div style={styles.links}>
          <Link to="/catalog" style={styles.link}>Products</Link>
          {user && <Link to="/orders" style={styles.link}>My Orders</Link>}
        </div>

        <div style={styles.actions}>
          {user ? (
            <>
              <span style={styles.userBadge}>
                {user.user_type === 'dealer' ? '🏢' : '👤'} {user.username}
              </span>
              <Link to="/cart" style={styles.cartBtn}>
                🛒 Cart {cartCount > 0 && <span style={styles.cartBadge}>{cartCount}</span>}
              </Link>
              <button onClick={handleLogout} className="btn btn-secondary btn-sm">Logout</button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-secondary btn-sm">Login</Link>
              <Link to="/register" className="btn btn-primary btn-sm">Get Started</Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}

const styles = {
  nav: {
    background: '#fff', borderBottom: '1px solid #e2e8f0',
    position: 'sticky', top: 0, zIndex: 100,
    boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
  },
  inner: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    height: 64,
  },
  logo: {
    display: 'flex', alignItems: 'center', gap: 8,
    fontWeight: 800, fontSize: 20, color: '#6366f1',
  },
  logoIcon: { fontSize: 24 },
  links: { display: 'flex', gap: 24 },
  link: { color: '#64748b', fontWeight: 500, fontSize: 15, transition: 'color 0.2s' },
  actions: { display: 'flex', alignItems: 'center', gap: 12 },
  userBadge: {
    fontSize: 13, fontWeight: 600, color: '#6366f1',
    background: '#e0e7ff', padding: '4px 12px', borderRadius: 20,
  },
  cartBtn: {
    position: 'relative', display: 'flex', alignItems: 'center', gap: 6,
    fontWeight: 600, fontSize: 14, color: '#475569',
    background: '#f1f5f9', padding: '7px 14px', borderRadius: 8,
  },
  cartBadge: {
    background: '#ef4444', color: '#fff', borderRadius: '50%',
    width: 18, height: 18, display: 'flex', alignItems: 'center',
    justifyContent: 'center', fontSize: 11, fontWeight: 700,
  },
};
