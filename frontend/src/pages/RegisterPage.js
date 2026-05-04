import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { register } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function RegisterPage() {
  const [params] = useSearchParams();
  const [form, setForm] = useState({
    username: '', password: '', email: '',
    user_type: params.get('type') || 'customer'
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      const res = await register(form);
      login(res.data.token, res.data.user);
      navigate('/catalog');
    } catch (err) {
      if (!err.response) {
        setError('Cannot reach the server. Make sure the backend is running on port 5000.');
      } else {
        setError(err.response.data?.error || `Server error (${err.response.status}). Please try again.`);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={styles.header}>
          <div style={styles.logoIcon}>📡</div>
          <h1 style={styles.title}>Create Account</h1>
          <p style={styles.subtitle}>Join TelecomHub today</p>
        </div>

        <div style={styles.typeToggle}>
          {['customer', 'dealer'].map(type => (
            <button key={type}
              onClick={() => setForm({ ...form, user_type: type })}
              style={{ ...styles.typeBtn, ...(form.user_type === type ? styles.typeBtnActive : {}) }}>
              {type === 'customer' ? '👤 Customer' : '🏢 Dealer'}
            </button>
          ))}
        </div>

        {error && <div className="alert alert-danger">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Username</label>
            <input className="form-control" value={form.username}
              onChange={e => setForm({ ...form, username: e.target.value })} required />
          </div>
          <div className="form-group">
            <label className="form-label">Email</label>
            <input className="form-control" type="email" value={form.email}
              onChange={e => setForm({ ...form, email: e.target.value })} required />
          </div>
          <div className="form-group">
            <label className="form-label">Password</label>
            <input className="form-control" type="password" value={form.password}
              onChange={e => setForm({ ...form, password: e.target.value })} required />
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: 8 }} disabled={loading}>
            {loading ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p style={styles.footer}>
          Already have an account? <Link to="/login" style={{ color: '#6366f1', fontWeight: 600 }}>Sign in</Link>
        </p>
      </div>
    </div>
  );
}

const styles = {
  page: { minHeight: 'calc(100vh - 64px)', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg, #eef2ff, #e0f2fe)', padding: 24 },
  card: { background: '#fff', borderRadius: 20, padding: 40, width: '100%', maxWidth: 420, boxShadow: '0 20px 40px rgba(0,0,0,0.1)' },
  header: { textAlign: 'center', marginBottom: 28 },
  logoIcon: { fontSize: 48, marginBottom: 12 },
  title: { fontSize: 26, fontWeight: 800, color: '#1e293b' },
  subtitle: { color: '#64748b', marginTop: 8, fontSize: 14 },
  typeToggle: { display: 'flex', gap: 8, marginBottom: 24 },
  typeBtn: { flex: 1, padding: '10px', border: '2px solid #e2e8f0', borderRadius: 10, background: '#f8fafc', fontWeight: 600, fontSize: 14, cursor: 'pointer', color: '#64748b' },
  typeBtnActive: { border: '2px solid #6366f1', background: '#e0e7ff', color: '#4f46e5' },
  footer: { textAlign: 'center', marginTop: 24, color: '#64748b', fontSize: 14 },
};
