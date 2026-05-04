import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div>
      {/* Hero */}
      <div style={styles.hero}>
        <div className="container" style={styles.heroInner}>
          <div style={styles.heroContent}>
            <div style={styles.heroBadge}>🚀 Next-Gen Telecom Platform</div>
            <h1 style={styles.heroTitle}>
              Connect Faster,<br />
              <span style={styles.heroAccent}>Stay Connected</span>
            </h1>
            <p style={styles.heroSubtitle}>
              Browse ultra-fast broadband, 5G mobile, TV bundles, and value-added services.
              Special pricing for dealers. Simple ordering for everyone.
            </p>
            <div style={styles.heroCTAs}>
              {user ? (
                <Link to="/catalog" className="btn btn-primary btn-lg">Browse Products →</Link>
              ) : (
                <>
                  <Link to="/register?type=customer" className="btn btn-primary btn-lg">👤 Join as Customer</Link>
                  <Link to="/register?type=dealer" className="btn btn-secondary btn-lg">🏢 Join as Dealer</Link>
                </>
              )}
            </div>
          </div>
          <div style={styles.heroVisual}>
            <div style={styles.statsGrid}>
              {[
                { icon: '⚡', value: '500 Mbps', label: 'Max Speed' },
                { icon: '🌐', value: '5G', label: 'Coverage' },
                { icon: '📺', value: '150+', label: 'TV Channels' },
                { icon: '💰', value: '15%', label: 'Bundle Savings' },
              ].map(stat => (
                <div key={stat.label} style={styles.statCard}>
                  <span style={styles.statIcon}>{stat.icon}</span>
                  <span style={styles.statValue}>{stat.value}</span>
                  <span style={styles.statLabel}>{stat.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Features */}
      <div style={styles.features}>
        <div className="container">
          <h2 style={styles.sectionTitle}>Why Choose TelecomHub?</h2>
          <div className="grid grid-3" style={{ marginTop: 40 }}>
            {[
              { icon: '🔒', title: 'Secure & Verified', desc: 'Full credit check and authentication for all orders. Your data is protected.' },
              { icon: '💼', title: 'Dealer Portal', desc: 'Dealers get access to special pricing, campaigns, and bulk ordering capabilities.' },
              { icon: '📦', title: 'Smart Bundles', desc: 'Combine services and save up to 15% with our intelligent bundle system.' },
              { icon: '🗺️', title: 'Availability Check', desc: 'Real-time service availability check for broadband based on your address.' },
              { icon: '🤖', title: 'AI Assistant', desc: 'Get instant help from our AI assistant for product recommendations and queries.' },
              { icon: '📄', title: 'Digital Contracts', desc: 'Sign contracts digitally. Track all your orders from a central dashboard.' },
            ].map(f => (
              <div key={f.title} className="card" style={{ padding: 28 }}>
                <div style={styles.featureIcon}>{f.icon}</div>
                <h3 style={styles.featureTitle}>{f.title}</h3>
                <p style={styles.featureDesc}>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* CTA Banner */}
      <div style={styles.ctaBanner}>
        <div className="container" style={{ textAlign: 'center' }}>
          <h2 style={{ color: '#fff', fontSize: 32, fontWeight: 800 }}>Ready to get connected?</h2>
          <p style={{ color: '#c7d2fe', marginTop: 12, fontSize: 16 }}>Use code <strong>WELCOME10</strong> for 10% off your first order!</p>
          <Link to="/catalog" className="btn btn-lg" style={{ background: '#fff', color: '#6366f1', marginTop: 24 }}>
            Browse All Plans →
          </Link>
        </div>
      </div>
    </div>
  );
}

const styles = {
  hero: { background: 'linear-gradient(135deg, #eef2ff 0%, #e0f2fe 100%)', padding: '80px 0' },
  heroInner: { display: 'flex', alignItems: 'center', gap: 60, flexWrap: 'wrap' },
  heroContent: { flex: 1, minWidth: 300 },
  heroBadge: { display: 'inline-block', background: '#e0e7ff', color: '#6366f1', fontWeight: 700, fontSize: 13, padding: '6px 16px', borderRadius: 20, marginBottom: 20 },
  heroTitle: { fontSize: 52, fontWeight: 800, lineHeight: 1.1, color: '#1e293b', marginBottom: 20 },
  heroAccent: { color: '#6366f1' },
  heroSubtitle: { fontSize: 17, color: '#64748b', lineHeight: 1.7, marginBottom: 36, maxWidth: 480 },
  heroCTAs: { display: 'flex', gap: 16, flexWrap: 'wrap' },
  heroVisual: { flex: 1, minWidth: 280 },
  statsGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 },
  statCard: {
    background: '#fff', borderRadius: 16, padding: 24,
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
    boxShadow: '0 4px 15px rgba(0,0,0,0.08)',
  },
  statIcon: { fontSize: 32 },
  statValue: { fontSize: 28, fontWeight: 800, color: '#6366f1' },
  statLabel: { fontSize: 13, color: '#64748b', fontWeight: 500 },
  features: { padding: '80px 0', background: '#f8fafc' },
  sectionTitle: { fontSize: 36, fontWeight: 800, color: '#1e293b', textAlign: 'center' },
  featureIcon: { fontSize: 40, marginBottom: 16 },
  featureTitle: { fontSize: 18, fontWeight: 700, marginBottom: 10, color: '#1e293b' },
  featureDesc: { color: '#64748b', fontSize: 14, lineHeight: 1.7 },
  ctaBanner: { background: 'linear-gradient(135deg, #6366f1, #4f46e5)', padding: '80px 0' },
};
