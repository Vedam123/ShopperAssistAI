import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { login as loginAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      const res = await loginAPI(form.username, form.password);
      login(res.data.token, res.data.user);
      navigate('/catalog');
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={styles.header}>
          <div style={styles.logoIcon}>📡</div>
          <h1 style={styles.title}>Welcome back</h1>
          <p style={styles.subtitle}>Sign in to your TelecomHub account</p>
        </div>

        {error && <div className="alert alert-danger">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Username</label>
            <input className="form-control" value={form.username}
              onChange={e => setForm({ ...form, username: e.target.value })}
              placeholder="Enter username" required />
          </div>
          <div className="form-group">
            <label className="form-label">Password</label>
            <input className="form-control" type="password" value={form.password}
              onChange={e => setForm({ ...form, password: e.target.value })}
              placeholder="Enter password" required />
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: 8 }} disabled={loading}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div style={styles.demo}>
          <p style={{ fontWeight: 600, marginBottom: 10, color: '#64748b', fontSize: 13 }}>Demo Accounts:</p>
          <div style={styles.demoGrid}>
            {[
              { label: 'Customer', user: 'user', pass: 'password' },
              { label: 'Dealer', user: 'dealer', pass: 'password' },
              { label: 'Admin', user: 'admin', pass: 'admin123' },
            ].map(d => (
              <button key={d.label} onClick={() => setForm({ username: d.user, password: d.pass })}
                style={styles.demoBtn}>
                {d.label === 'Dealer' ? '🏢' : d.label === 'Admin' ? '🔧' : '👤'} {d.label}
              </button>
            ))}
          </div>
        </div>

        <p style={styles.footer}>
          Don't have an account? <Link to="/register" style={{ color: '#6366f1', fontWeight: 600 }}>Register here</Link>
        </p>
      </div>
    </div>
  );
}

const styles = {
  page: { minHeight: 'calc(100vh - 64px)', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg, #eef2ff, #e0f2fe)', padding: 24 },
  card: { background: '#fff', borderRadius: 20, padding: 40, width: '100%', maxWidth: 420, boxShadow: '0 20px 40px rgba(0,0,0,0.1)' },
  header: { textAlign: 'center', marginBottom: 32 },
  logoIcon: { fontSize: 48, marginBottom: 12 },
  title: { fontSize: 26, fontWeight: 800, color: '#1e293b' },
  subtitle: { color: '#64748b', marginTop: 8, fontSize: 14 },
  demo: { background: '#f8fafc', borderRadius: 12, padding: 16, marginTop: 24 },
  demoGrid: { display: 'flex', gap: 8 },
  demoBtn: { flex: 1, padding: '8px 0', background: '#e0e7ff', border: 'none', borderRadius: 8, color: '#4f46e5', fontWeight: 600, fontSize: 13, cursor: 'pointer' },
  footer: { textAlign: 'center', marginTop: 24, color: '#64748b', fontSize: 14 },
};
