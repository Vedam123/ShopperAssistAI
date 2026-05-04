import React from 'react';
import { Link } from 'react-router-dom';

export default function ThankYouPage() {
  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={styles.successIcon}>🎉</div>
        <h1 style={styles.title}>Order Confirmed!</h1>
        <p style={styles.subtitle}>
          Thank you for choosing TelecomHub. Your services will be activated within 3–5 business days.
          You'll receive a confirmation email shortly.
        </p>
        <div style={styles.steps}>
          {[
            { icon: '📧', label: 'Confirmation email sent' },
            { icon: '🔧', label: 'Service activation in 3-5 days' },
            { icon: '📦', label: 'Equipment shipped (if applicable)' },
            { icon: '✅', label: 'Enjoy your service!' },
          ].map(s => (
            <div key={s.label} style={styles.step}>
              <span style={styles.stepIcon}>{s.icon}</span>
              <span>{s.label}</span>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginTop: 32 }}>
          <Link to="/orders" className="btn btn-secondary">View My Orders</Link>
          <Link to="/catalog" className="btn btn-primary">Continue Shopping</Link>
        </div>
      </div>
    </div>
  );
}

const styles = {
  page: { minHeight: 'calc(100vh - 64px)', background: 'linear-gradient(135deg, #eef2ff, #d1fae5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { background: '#fff', borderRadius: 24, padding: 48, maxWidth: 520, width: '100%', textAlign: 'center', boxShadow: '0 20px 40px rgba(0,0,0,0.1)' },
  successIcon: { fontSize: 72, marginBottom: 20, animation: 'bounce 1s ease' },
  title: { fontSize: 32, fontWeight: 800, color: '#1e293b', marginBottom: 16 },
  subtitle: { color: '#64748b', lineHeight: 1.7, marginBottom: 28 },
  steps: { display: 'flex', flexDirection: 'column', gap: 12, textAlign: 'left' },
  step: { display: 'flex', alignItems: 'center', gap: 12, background: '#f8fafc', padding: '12px 16px', borderRadius: 10, fontSize: 14, fontWeight: 500 },
  stepIcon: { fontSize: 20, flexShrink: 0 },
};
