import React, { useEffect, useState } from 'react';
import { getOrders } from '../services/api';
import { Link } from 'react-router-dom';

const STATUS_STYLES = {
  completed: { background: '#d1fae5', color: '#065f46' },
  pending: { background: '#fef3c7', color: '#92400e' },
  cancelled: { background: '#fee2e2', color: '#991b1b' },
};

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getOrders().then(res => setOrders(res.data)).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="page-loader"><div className="spinner" /></div>;

  return (
    <div style={styles.page}>
      <div className="container" style={{ paddingTop: 40, paddingBottom: 60 }}>
        <h1 style={styles.title}>📋 My Orders</h1>
        {orders.length === 0 ? (
          <div style={styles.empty}>
            <div style={{ fontSize: 56 }}>📭</div>
            <h2 style={{ marginTop: 16 }}>No orders yet</h2>
            <p style={{ color: '#64748b', marginTop: 8 }}>Browse our catalog to get started!</p>
            <Link to="/catalog" className="btn btn-primary" style={{ marginTop: 20 }}>Browse Plans</Link>
          </div>
        ) : (
          <div style={styles.list}>
            {orders.map(order => (
              <div key={order.order_id} className="card" style={styles.orderCard}>
                <div style={styles.orderLeft}>
                  <span style={{ fontWeight: 800, fontSize: 16 }}>Order #{order.order_id}</span>
                  <span style={{ color: '#64748b', fontSize: 13 }}>
                    {new Date(order.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                  <span style={{ fontWeight: 800, fontSize: 20, color: '#6366f1' }}>
                    {order.currency_code} {order.total_amount?.toFixed(2)}
                  </span>
                  <span style={{ ...styles.statusBadge, ...(STATUS_STYLES[order.status] || {}) }}>
                    {order.status}
                  </span>
                  {order.status === 'pending' && (
                    <Link to={`/contract?order_id=${order.order_id}`} className="btn btn-primary btn-sm">
                      Sign Contract
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  page: { background: '#f8fafc', minHeight: 'calc(100vh - 64px)' },
  title: { fontSize: 28, fontWeight: 800, marginBottom: 28 },
  empty: { textAlign: 'center', padding: '80px 20px' },
  list: { display: 'flex', flexDirection: 'column', gap: 12 },
  orderCard: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 28px' },
  orderLeft: { display: 'flex', flexDirection: 'column', gap: 4 },
  statusBadge: { padding: '4px 12px', borderRadius: 20, fontWeight: 600, fontSize: 12, textTransform: 'capitalize' },
};
