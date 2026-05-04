import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { getContractSummary, signContract } from '../services/api';

export default function ContractPage() {
  const [params] = useSearchParams();
  const orderId = params.get('order_id');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [signing, setSigning] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    getContractSummary(orderId)
      .then(res => setData(res.data))
      .finally(() => setLoading(false));
  }, [orderId]);

  const handleSign = async () => {
    setSigning(true);
    await signContract(orderId);
    navigate('/thank-you');
  };

  if (loading) return <div className="page-loader"><div className="spinner" /></div>;
  if (!data) return <div style={{ padding: 40, textAlign: 'center' }}>Contract not found.</div>;

  const { contract, order, items } = data;

  return (
    <div style={styles.page}>
      <div className="container" style={{ paddingTop: 40, paddingBottom: 60, maxWidth: 700 }}>
        <div style={styles.header}>
          <div style={styles.docIcon}>📄</div>
          <h1 style={styles.title}>Contract Summary</h1>
          <p style={styles.subtitle}>Please review and sign your digital contract</p>
        </div>

        {/* Order Items */}
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card-header">📦 Order #{order.order_id} Items</div>
          <div className="card-body" style={{ padding: 0 }}>
            {items.map(item => (
              <div key={item.order_item_id} style={styles.orderItem}>
                <div>
                  <div style={{ fontWeight: 700 }}>{item.product_name}</div>
                  <div style={{ color: '#64748b', fontSize: 14 }}>{item.variant_name} × {item.quantity}</div>
                </div>
                <div style={{ fontWeight: 800, color: '#6366f1' }}>€{(item.price * item.quantity).toFixed(2)}/mo</div>
              </div>
            ))}
            <div style={{ ...styles.orderItem, borderTop: '2px solid #e2e8f0', fontWeight: 800, fontSize: 18 }}>
              <span>Total</span>
              <span style={{ color: '#6366f1' }}>€{order.total_amount?.toFixed(2)}/mo</span>
            </div>
          </div>
        </div>

        {/* Contract Terms */}
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card-header">📋 Terms & Conditions</div>
          <div className="card-body">
            <pre style={styles.terms}>{contract.terms_text}</pre>
            <div style={styles.termsExtra}>
              <p>• Services will be activated within 3-5 business days</p>
              <p>• Early termination fee applies for contracts cancelled before 12 months</p>
              <p>• Prices include VAT at the applicable rate</p>
              <p>• This is a legally binding agreement between you and TelecomHub</p>
            </div>
          </div>
        </div>

        {!contract.signed ? (
          <button onClick={handleSign} className="btn btn-success btn-lg" style={{ width: '100%' }} disabled={signing}>
            {signing ? 'Signing...' : '✍️ Sign & Confirm Contract'}
          </button>
        ) : (
          <div className="alert alert-success" style={{ textAlign: 'center', fontSize: 16 }}>
            ✅ Contract already signed on {new Date(contract.signed_at).toLocaleDateString()}
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  page: { background: '#f8fafc', minHeight: 'calc(100vh - 64px)' },
  header: { textAlign: 'center', marginBottom: 32 },
  docIcon: { fontSize: 56, marginBottom: 12 },
  title: { fontSize: 28, fontWeight: 800, color: '#1e293b' },
  subtitle: { color: '#64748b', marginTop: 8 },
  orderItem: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 24px', borderBottom: '1px solid #f1f5f9' },
  terms: { background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: 16, fontFamily: 'monospace', fontSize: 13, lineHeight: 1.7, whiteSpace: 'pre-wrap', marginBottom: 16 },
  termsExtra: { fontSize: 13, color: '#64748b', lineHeight: 2 },
};
