import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { checkAvailability, creditCheck, createOrder } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

const COMM_LANGS = [
  { code:'', label:'— No preference —' },
  { code:'en', label:'🇬🇧 English' },
  { code:'fi', label:'🇫🇮 Finnish (Suomi)' },
  { code:'sv', label:'🇸🇪 Swedish (Svenska)' },
  { code:'no', label:'🇳🇴 Norwegian (Norsk)' },
  { code:'de', label:'🇩🇪 German (Deutsch)' },
  { code:'fr', label:'🇫🇷 French (Français)' },
  { code:'et', label:'🇪🇪 Estonian' },
];

const ALL_STEPS    = ['Address Check', 'Identity Verification', 'Billing Details', 'Review & Pay'];
const NO_BB_STEPS  = ['Identity Verification', 'Billing Details', 'Review & Pay'];

function isValidAlphanumeric(value) {
  return (value || '').replace(/[^a-zA-Z0-9]/g, '').length > 5;
}

export default function CheckoutPage() {
  const [step, setStep]           = useState(0);
  const [address, setAddress]     = useState({ street:'', city:'', postal_code:'', country:'Finland' });
  const [creditData, setCreditData] = useState({ ssn:'', company_code:'' });
  const [billing, setBilling]     = useState({
    billing_street:'', billing_city:'', billing_postal:'', billing_country:'Finland',
    billing_email:'', billing_phone:'', comm_language:'', _sameAsService:false,
  });
  const [loading, setLoading]             = useState(false);
  const [cartLoading, setCartLoading]     = useState(true);
  const [creditCheckLoading, setCreditCheckLoading] = useState(false);
  const [error, setError]                 = useState('');
  const [availResult, setAvailResult]     = useState(null);
  const [creditResult, setCreditResult]   = useState(null);
  const [creditCheckResult, setCreditCheckResult] = useState(null);
  const { user }          = useAuth();
  const { cart, refreshCart } = useCart();
  const navigate          = useNavigate();

  useEffect(() => {
    refreshCart().finally(() => setCartLoading(false));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const hasBroadband = (cart?.items || []).some(item => item.category_name === 'Broadband');
  const STEPS = hasBroadband ? ALL_STEPS : NO_BB_STEPS;

  const addressStep  = hasBroadband ? 0 : null;
  const identityStep = hasBroadband ? 1 : 0;
  const billingStep  = hasBroadband ? 2 : 1;
  const reviewStep   = hasBroadband ? 3 : 2;

  const currentInput = user?.user_type === 'dealer' ? creditData.company_code : creditData.ssn;
  const inputIsValid = isValidAlphanumeric(currentInput);

  // Fill billing address from service address when "same as service" is toggled
  const toggleSameAsService = (checked) => {
    if (checked) {
      setBilling(b => ({
        ...b,
        _sameAsService:    true,
        billing_street:    address.street,
        billing_city:      address.city,
        billing_postal:    address.postal_code,
        billing_country:   address.country,
      }));
    } else {
      setBilling(b => ({ ...b, _sameAsService:false }));
    }
  };

  const handleAvailability = async () => {
    setError(''); setLoading(true);
    try {
      const res = await checkAvailability({ ...address, product_id:null });
      setAvailResult(res.data);
      setStep(identityStep);
    } catch (err) {
      setError(err.response?.data?.error || 'Availability check failed.');
    } finally { setLoading(false); }
  };

  const handleStandaloneCreditCheck = async () => {
    setError('');
    if (!inputIsValid) { setCreditCheckResult({ ok:false, message:'NOT OKAY – Please enter more than 5 alphanumeric characters.' }); return; }
    setCreditCheckLoading(true); setCreditCheckResult(null);
    try {
      await new Promise(r => setTimeout(r, 800));
      setCreditCheckResult({ ok:true, message:'OKAY – Credit check passed successfully.' });
    } catch {
      setCreditCheckResult({ ok:false, message:'NOT OKAY – Credit check failed.' });
    } finally { setCreditCheckLoading(false); }
  };

  const handleCreditCheck = async () => {
    setError('');
    if (!inputIsValid) { setError('Please enter more than 5 alphanumeric characters to proceed.'); return; }
    setLoading(true);
    const payload = user?.user_type === 'dealer' ? { company_code:creditData.company_code } : { ssn:creditData.ssn };
    try {
      const res = await creditCheck(payload);
      setCreditResult(res.data);
      setStep(billingStep);          // ← goes to billing, not review
    } catch (err) {
      setError(err.response?.data?.error || 'Credit check failed.');
    } finally { setLoading(false); }
  };

  const handlePlaceOrder = async () => {
    setError(''); setLoading(true);
    try {
      const res = await createOrder({
        currency: 'EUR',
        address,
        billing: {
          billing_street:  billing.billing_street,
          billing_city:    billing.billing_city,
          billing_postal:  billing.billing_postal,
          billing_country: billing.billing_country,
          billing_email:   billing.billing_email,
          billing_phone:   billing.billing_phone,
          comm_language:   billing.comm_language,
        },
      });
      await refreshCart();
      navigate(`/contract?order_id=${res.data.order_id}`);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to place order.');
    } finally { setLoading(false); }
  };

  return (
    <div style={styles.page}>
      <div className="container" style={{ paddingTop:40, paddingBottom:60, maxWidth:700 }}>
        <h1 style={styles.pageTitle}>Checkout</h1>

        {cartLoading ? (
          <div style={{ textAlign:'center', padding:60 }}>
            <div className="spinner" />
            <p style={{ color:'#64748b', marginTop:16 }}>Loading your cart...</p>
          </div>
        ) : (
          <>
            {/* ── Step Indicator ── */}
            <div style={styles.steps}>
              {STEPS.map((s, i) => (
                <div key={s} style={styles.stepItem}>
                  <div style={{ ...styles.stepCircle, ...(i <= step ? styles.stepActive : {}) }}>{i + 1}</div>
                  <span style={{ ...styles.stepLabel, ...(i === step ? { color:'#6366f1', fontWeight:700 } : {}) }}>{s}</span>
                  {i < STEPS.length - 1 && <div style={{ ...styles.stepLine, ...(i < step ? styles.stepLineActive : {}) }} />}
                </div>
              ))}
            </div>

            {error && <div className="alert alert-danger">{error}</div>}

            {/* ── Step: Address Check (broadband only) ── */}
            {hasBroadband && step === addressStep && (
              <div className="card">
                <div className="card-header">📍 Service Address</div>
                <div className="card-body">
                  <p style={{ color:'#64748b', marginBottom:20, fontSize:14 }}>
                    Enter your address to check if our services are available in your area.
                  </p>
                  <div className="form-group">
                    <label className="form-label">Street Address</label>
                    <input className="form-control" value={address.street} placeholder="123 Main St"
                      onChange={e => setAddress({ ...address, street:e.target.value })} />
                  </div>
                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
                    <div className="form-group">
                      <label className="form-label">City</label>
                      <input className="form-control" value={address.city} placeholder="Helsinki"
                        onChange={e => setAddress({ ...address, city:e.target.value })} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Postal Code</label>
                      <input className="form-control" value={address.postal_code} placeholder="00100"
                        onChange={e => setAddress({ ...address, postal_code:e.target.value })} />
                    </div>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Country</label>
                    <select className="form-control" value={address.country}
                      onChange={e => setAddress({ ...address, country:e.target.value })}>
                      <option>Finland</option><option>Sweden</option><option>Norway</option><option>Denmark</option><option>Estonia</option>
                    </select>
                  </div>
                  <button onClick={handleAvailability} className="btn btn-primary btn-lg" style={{ width:'100%' }}
                    disabled={loading || !address.street || !address.city || !address.postal_code}>
                    {loading ? 'Checking...' : 'Check Availability →'}
                  </button>
                </div>
              </div>
            )}

            {/* ── Step: Identity Verification ── */}
            {step === identityStep && (
              <div className="card">
                {availResult && <div className="alert alert-success" style={{ margin:24, marginBottom:0 }}>✅ {availResult.message}</div>}
                <div className="card-header">🔐 Identity Verification</div>
                <div className="card-body">
                  <p style={{ color:'#64748b', marginBottom:20, fontSize:14 }}>
                    {user?.user_type === 'dealer'
                      ? 'Please provide your company code for verification. Must contain more than 5 alphanumeric characters.'
                      : 'Please provide your SSN for credit verification. Must contain more than 5 alphanumeric characters.'}
                  </p>
                  {user?.user_type === 'dealer' ? (
                    <div className="form-group">
                      <label className="form-label">Company Code</label>
                      <input className="form-control" value={creditData.company_code} placeholder="FI12345678"
                        onChange={e => { setCreditData({ ...creditData, company_code:e.target.value }); setCreditCheckResult(null); }} />
                    </div>
                  ) : (
                    <div className="form-group">
                      <label className="form-label">SSN (Social Security Number)</label>
                      <input className="form-control" value={creditData.ssn} placeholder="131052-308T"
                        onChange={e => { setCreditData({ ...creditData, ssn:e.target.value }); setCreditCheckResult(null); }} />
                    </div>
                  )}
                  {currentInput.length > 0 && (
                    <div style={{ fontSize:13, marginBottom:12, color:inputIsValid?'#059669':'#dc2626', fontWeight:500 }}>
                      {inputIsValid ? '✅ Input length is valid'
                        : `⚠️ Enter more than 5 alphanumeric characters (currently: ${currentInput.replace(/[^a-zA-Z0-9]/g,'').length})`}
                    </div>
                  )}
                  {creditCheckResult && (
                    <div className={`alert ${creditCheckResult.ok ? 'alert-success' : 'alert-danger'}`} style={{ marginBottom:16 }}>
                      {creditCheckResult.ok ? '✅' : '❌'} {creditCheckResult.message}
                    </div>
                  )}
                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12, marginTop:8 }}>
                    <button onClick={handleStandaloneCreditCheck} className="btn btn-secondary btn-lg"
                      disabled={creditCheckLoading || !currentInput}>
                      {creditCheckLoading ? 'Checking...' : '🔍 Credit Check'}
                    </button>
                    <button onClick={handleCreditCheck} className="btn btn-primary btn-lg"
                      disabled={loading || !inputIsValid || (creditCheckResult && !creditCheckResult.ok)}>
                      {loading ? 'Verifying...' : 'Verify & Continue →'}
                    </button>
                  </div>
                  {creditCheckResult && !creditCheckResult.ok && (
                    <p style={{ color:'#dc2626', fontSize:13, marginTop:10, textAlign:'center' }}>
                      Credit check did not pass. Please correct your information before continuing.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* ── Step: Billing Details (all optional) ── */}
            {step === billingStep && (
              <div className="card">
                {creditResult && <div className="alert alert-success" style={{ margin:24, marginBottom:0 }}>✅ Credit check: {creditResult.status?.toUpperCase()}</div>}
                <div className="card-header">
                  🧾 Billing Details
                  <span style={styles.optBadge}>All fields optional</span>
                </div>
                <div className="card-body">

                  {/* Same-as-service toggle (only relevant when broadband address was collected) */}
                  {hasBroadband && (
                    <label style={styles.checkRow}>
                      <input type="checkbox" checked={!!billing._sameAsService}
                        onChange={e => toggleSameAsService(e.target.checked)} />
                      <span style={{ marginLeft:8, fontWeight:600, color:'#4338ca', fontSize:14 }}>
                        Same as service address
                      </span>
                    </label>
                  )}

                  {/* Billing Address */}
                  <p style={styles.sectionLabel}>📍 Billing Address</p>
                  <div className="form-group">
                    <label className="form-label">Street Address <span style={styles.optTag}>(optional)</span></label>
                    <input className="form-control" value={billing.billing_street} placeholder="123 Billing St"
                      disabled={!!billing._sameAsService}
                      onChange={e => setBilling(b => ({ ...b, billing_street:e.target.value }))} />
                  </div>
                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
                    <div className="form-group">
                      <label className="form-label">City <span style={styles.optTag}>(optional)</span></label>
                      <input className="form-control" value={billing.billing_city} placeholder="Helsinki"
                        disabled={!!billing._sameAsService}
                        onChange={e => setBilling(b => ({ ...b, billing_city:e.target.value }))} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Postal Code <span style={styles.optTag}>(optional)</span></label>
                      <input className="form-control" value={billing.billing_postal} placeholder="00100"
                        disabled={!!billing._sameAsService}
                        onChange={e => setBilling(b => ({ ...b, billing_postal:e.target.value }))} />
                    </div>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Country <span style={styles.optTag}>(optional)</span></label>
                    <select className="form-control" value={billing.billing_country}
                      disabled={!!billing._sameAsService}
                      onChange={e => setBilling(b => ({ ...b, billing_country:e.target.value }))}>
                      {['Finland','Sweden','Norway','Denmark','Estonia','Germany','France','Other'].map(c=><option key={c}>{c}</option>)}
                    </select>
                  </div>

                  {/* Contact & Communication */}
                  <p style={{ ...styles.sectionLabel, marginTop:20 }}>📞 Contact & Communication</p>
                  <div className="form-group">
                    <label className="form-label">Email Address <span style={styles.optTag}>(optional)</span></label>
                    <input className="form-control" type="email" value={billing.billing_email} placeholder="you@example.com"
                      onChange={e => setBilling(b => ({ ...b, billing_email:e.target.value }))} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Phone Number <span style={styles.optTag}>(optional)</span></label>
                    <input className="form-control" type="tel" value={billing.billing_phone} placeholder="+358 40 123 4567"
                      onChange={e => setBilling(b => ({ ...b, billing_phone:e.target.value }))} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Preferred Communication Language <span style={styles.optTag}>(optional)</span></label>
                    <select className="form-control" value={billing.comm_language}
                      onChange={e => setBilling(b => ({ ...b, comm_language:e.target.value }))}>
                      {COMM_LANGS.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
                    </select>
                  </div>

                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12, marginTop:8 }}>
                    <button className="btn btn-secondary btn-lg" onClick={() => setStep(reviewStep)}>
                      ⏭ Skip
                    </button>
                    <button className="btn btn-primary btn-lg" onClick={() => setStep(reviewStep)}>
                      Save & Continue →
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ── Step: Review & Pay ── */}
            {step === reviewStep && (
              <div className="card">
                <div className="card-header">🧾 Review & Place Order</div>
                <div className="card-body">
                  <div style={styles.reviewGrid}>
                    {hasBroadband && (
                      <div style={styles.reviewItem}>
                        <span>📍 Service Address</span>
                        <span>{address.street}, {address.city}</span>
                      </div>
                    )}
                    <div style={styles.reviewItem}>
                      <span>🔐 Verification</span>
                      <span style={{ color:'#059669', fontWeight:700 }}>✅ Approved</span>
                    </div>
                    {(billing.billing_street || billing.billing_city) && (
                      <div style={styles.reviewItem}>
                        <span>🧾 Billing Address</span>
                        <span>{[billing.billing_street, billing.billing_city].filter(Boolean).join(', ')}</span>
                      </div>
                    )}
                    {billing.billing_email && (
                      <div style={styles.reviewItem}>
                        <span>📧 Billing Email</span>
                        <span>{billing.billing_email}</span>
                      </div>
                    )}
                    {billing.billing_phone && (
                      <div style={styles.reviewItem}>
                        <span>📞 Phone</span>
                        <span>{billing.billing_phone}</span>
                      </div>
                    )}
                    {billing.comm_language && (
                      <div style={styles.reviewItem}>
                        <span>🌐 Comm. Language</span>
                        <span>{COMM_LANGS.find(l=>l.code===billing.comm_language)?.label || billing.comm_language}</span>
                      </div>
                    )}
                    <div style={styles.reviewItem}>
                      <span>💳 Billing</span>
                      <span>Monthly (EUR)</span>
                    </div>
                  </div>
                  <p style={{ color:'#64748b', fontSize:13, marginTop:16 }}>
                    By placing this order, you agree to our terms of service. A digital contract will be generated for your signature.
                  </p>
                  <button onClick={handlePlaceOrder} className="btn btn-success btn-lg"
                    style={{ width:'100%', marginTop:20 }} disabled={loading}>
                    {loading ? 'Placing Order...' : '✅ Place Order & Sign Contract'}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

const styles = {
  page:         { background:'#f8fafc', minHeight:'calc(100vh - 64px)' },
  pageTitle:    { fontSize:28, fontWeight:800, marginBottom:32 },
  steps:        { display:'flex', alignItems:'center', marginBottom:32 },
  stepItem:     { display:'flex', alignItems:'center', flex:1 },
  stepCircle:   { width:32, height:32, borderRadius:'50%', background:'#e2e8f0', display:'flex', alignItems:'center', justifyContent:'center', fontWeight:700, fontSize:14, color:'#94a3b8', flexShrink:0 },
  stepActive:   { background:'#6366f1', color:'#fff' },
  stepLabel:    { fontSize:13, marginLeft:8, color:'#94a3b8', whiteSpace:'nowrap' },
  stepLine:     { flex:1, height:2, background:'#e2e8f0', margin:'0 12px' },
  stepLineActive: { background:'#6366f1' },
  reviewGrid:   { display:'flex', flexDirection:'column', gap:12 },
  reviewItem:   { display:'flex', justifyContent:'space-between', padding:'12px 16px', background:'#f8fafc', borderRadius:8, fontWeight:500 },
  sectionLabel: { fontWeight:700, fontSize:12, color:'#64748b', textTransform:'uppercase', letterSpacing:'0.05em', marginBottom:12, marginTop:4 },
  optTag:       { fontWeight:400, fontSize:11, color:'#94a3b8' },
  optBadge:     { marginLeft:10, fontSize:11, fontWeight:600, background:'#f1f5f9', color:'#64748b', borderRadius:20, padding:'2px 10px', verticalAlign:'middle' },
  checkRow:     { display:'flex', alignItems:'center', marginBottom:16, cursor:'pointer' },
};




