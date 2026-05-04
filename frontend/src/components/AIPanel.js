import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { addToCart, checkAvailability, creditCheck, createOrder, signContract, applyDiscount, viewCart, getContractSummary } from '../services/api';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

const API_BASE = '/api';
const AI_INST_PATH = '/ai_inst.json'; // served from public folder

// ── Load ai_inst.json at runtime ──────────────────────────────────────────────
let _aiInst = null;
async function loadAiInst() {
  if (_aiInst) return _aiInst;
  try {
    const r = await fetch(AI_INST_PATH);
    _aiInst = await r.json();
  } catch {
    _aiInst = {};
  }
  return _aiInst;
}

function getInst(path, fallback) {
  if (!_aiInst) return fallback;
  const parts = path.split('.');
  let val = _aiInst;
  for (const p of parts) { val = val?.[p]; if (val === undefined) return fallback; }
  return val ?? fallback;
}

// ── AI Avatar — Circuit Eye ───────────────────────────────────────────────────
function AIAvatar({ size = 32, animate = true, pulse = false }) {
  const uid = `av${size}${pulse ? 'p' : ''}`;
  return (
    <svg width={size} height={size} viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg"
      style={{ display: 'block', borderRadius: '50%', flexShrink: 0 }}>
      <defs>
        <clipPath id={uid}><circle cx="30" cy="30" r="29"/></clipPath>
        <radialGradient id={`rg${uid}`} cx="40%" cy="35%" r="60%">
          <stop offset="0%" stopColor="#1a1760"/>
          <stop offset="100%" stopColor="#080720"/>
        </radialGradient>
      </defs>

      {/* Background */}
      <circle cx="30" cy="30" r="30" fill={`url(#rg${uid})`}/>
      <circle cx="30" cy="30" r="28" fill="none" stroke="#4338ca" strokeWidth="1.5"/>

      {/* Circuit grid */}
      <g clipPath={`url(#${uid})`} stroke="#1e1c52" strokeWidth="0.7">
        <line x1="2" y1="18" x2="58" y2="18"/>
        <line x1="2" y1="30" x2="58" y2="30"/>
        <line x1="2" y1="42" x2="58" y2="42"/>
        <line x1="18" y1="2" x2="18" y2="58"/>
        <line x1="30" y1="2" x2="30" y2="58"/>
        <line x1="42" y1="2" x2="42" y2="58"/>
      </g>

      {/* Corner brackets */}
      <path d="M8,13 L4,13 L4,9"   fill="none" stroke="#6366f1" strokeWidth="1.4" strokeLinecap="round"/>
      <path d="M52,13 L56,13 L56,9" fill="none" stroke="#6366f1" strokeWidth="1.4" strokeLinecap="round"/>
      <path d="M8,47 L4,47 L4,51"  fill="none" stroke="#6366f1" strokeWidth="1.4" strokeLinecap="round"/>
      <path d="M52,47 L56,47 L56,51" fill="none" stroke="#6366f1" strokeWidth="1.4" strokeLinecap="round"/>

      {/* Eyelid */}
      <ellipse cx="30" cy="30" rx="20" ry="13" fill="#1a174a" stroke="#5b5fe8" strokeWidth="1.3"/>

      {/* Iris */}
      <circle cx="30" cy="30" r="9.5" fill="#2a2680" stroke="#818cf8" strokeWidth="1.3"/>
      <line x1="30" y1="20.5" x2="30" y2="39.5" stroke="#5b5fe8" strokeWidth="0.6" opacity="0.5"/>
      <line x1="20.5" y1="30" x2="39.5" y2="30" stroke="#5b5fe8" strokeWidth="0.6" opacity="0.5"/>
      <line x1="23.3" y1="23.3" x2="36.7" y2="36.7" stroke="#5b5fe8" strokeWidth="0.6" opacity="0.35"/>
      <line x1="36.7" y1="23.3" x2="23.3" y2="36.7" stroke="#5b5fe8" strokeWidth="0.6" opacity="0.35"/>

      {/* Pupil */}
      <circle cx="30" cy="30" r="4.8" fill="#dde4ff"/>
      <circle cx="30" cy="30" r="2.8" fill="#080720"/>
      <circle cx="27.5" cy="27.8" r="1.2" fill="white" opacity="0.8"/>

      {/* Pulse ring */}
      {animate && (
        <circle cx="30" cy="30" r="5" fill="none" stroke="#a5b4fc" strokeWidth="0.9">
          <animate attributeName="r"       values="5;9;5"     dur="2.6s" repeatCount="indefinite"/>
          <animate attributeName="opacity" values="0.8;0;0.8" dur="2.6s" repeatCount="indefinite"/>
        </circle>
      )}

      {/* Scan line */}
      <line x1="10" y1="34" x2="50" y2="34" stroke="#7c7fff" strokeWidth="0.7" opacity="0.35"/>

      {/* Corner dots */}
      <circle cx="18" cy="18" r="1.5" fill="#4338ca" stroke="#818cf8" strokeWidth="0.5"/>
      <circle cx="42" cy="18" r="1.5" fill="#4338ca" stroke="#818cf8" strokeWidth="0.5"/>
      <circle cx="18" cy="42" r="1.5" fill="#4338ca" stroke="#818cf8" strokeWidth="0.5"/>
      <circle cx="42" cy="42" r="1.5" fill="#4338ca" stroke="#818cf8" strokeWidth="0.5"/>
    </svg>
  );
}

// ── Rich Text renderer ────────────────────────────────────────────────────────
// ── Product colour palette (cycles through for each numbered product) ─────────
const CARD_PALETTES = [
  { bg:'linear-gradient(135deg,#eff6ff,#dbeafe)', border:'#93c5fd', title:'#1d4ed8', price:'#1e40af', badge:'#dbeafe', badgeText:'#1d4ed8' },
  { bg:'linear-gradient(135deg,#f0fdf4,#dcfce7)', border:'#86efac', title:'#15803d', price:'#166534', badge:'#dcfce7', badgeText:'#15803d' },
  { bg:'linear-gradient(135deg,#fdf4ff,#fae8ff)', border:'#d8b4fe', title:'#7e22ce', price:'#6b21a8', badge:'#f3e8ff', badgeText:'#7e22ce' },
  { bg:'linear-gradient(135deg,#fff7ed,#ffedd5)', border:'#fdba74', title:'#c2410c', price:'#9a3412', badge:'#ffedd5', badgeText:'#c2410c' },
  { bg:'linear-gradient(135deg,#fdf2f8,#fce7f3)', border:'#f9a8d4', title:'#be185d', price:'#9d174d', badge:'#fce7f3', badgeText:'#be185d' },
  { bg:'linear-gradient(135deg,#f0fdfa,#ccfbf1)', border:'#5eead4', title:'#0f766e', price:'#115e59', badge:'#ccfbf1', badgeText:'#0f766e' },
];

function ProductListCard({ number, lines, paletteIndex }) {
  const pal = CARD_PALETTES[paletteIndex % CARD_PALETTES.length];
  // First line is the product title (may include emoji, bold etc.)
  const titleLine = lines[0] || '';
  const rest = lines.slice(1);

  // Split rest into price lines and feature lines
  const priceLines = rest.filter(l => /EUR\s*[\d,]+\.?\d*|€[\d,]+\.?\d*|\/month|\/mo/i.test(l));
  const featureLines = rest.filter(l => !priceLines.includes(l) && l.trim());

  return (
    <div style={{ background: pal.bg, border: `1.5px solid ${pal.border}`, borderRadius: 14, padding: '12px 14px', margin: '8px 0', position: 'relative' }}>
      {/* Number badge */}
      <div style={{ position:'absolute', top:10, right:12, background: pal.badge, color: pal.badgeText, borderRadius: '50%', width:24, height:24, display:'flex', alignItems:'center', justifyContent:'center', fontSize:12, fontWeight:800, border:`1px solid ${pal.border}` }}>
        {number}
      </div>
      {/* Title */}
      <div style={{ fontWeight:800, fontSize:14, color: pal.title, marginBottom: 6, paddingRight:28 }}>
        {renderInline(titleLine.replace(/^\*\*|\*\*$/g,''))}
      </div>
      {/* Price lines */}
      {priceLines.map((pl, i) => (
        <div key={i} style={{ background: pal.badge, border:`1px solid ${pal.border}`, borderRadius:8, padding:'4px 10px', marginBottom:5, fontWeight:700, fontSize:13, color: pal.price, display:'inline-block' }}>
          {renderInline(pl.replace(/^[-•*]\s*/,''))}
        </div>
      ))}
      {/* Feature bullets */}
      {featureLines.length > 0 && (
        <ul style={{ margin:'6px 0 0', paddingLeft:16 }}>
          {featureLines.map((fl, i) => (
            <li key={i} style={{ fontSize:12.5, color:'#374151', lineHeight:1.55, marginBottom:2 }}>
              {renderInline(fl.replace(/^[-•*]\s*/,''))}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function RichText({ text }) {
  if (!text) return null;
  const lines = text.split('\n');
  const elements = [];
  let i = 0;
  let productCounter = 0; // tracks product card palette index

  while (i < lines.length) {
    const line = lines[i];

    // Horizontal rule
    if (/^---+$/.test(line.trim())) {
      elements.push(<hr key={i} style={RS.hr}/>);
      productCounter = 0; // reset colours after a divider
      i++; continue;
    }

    // Headings
    if (line.startsWith('## ')) { elements.push(<div key={i} style={RS.h2}>{renderInline(line.slice(3))}</div>); i++; continue; }
    if (line.startsWith('### ')) { elements.push(<div key={i} style={RS.h3}>{renderInline(line.slice(4))}</div>); i++; continue; }

    // EUR price card (single line: starts with product emoji and contains EUR price)
    if (/^[📦💳🏷️]/.test(line) && line.includes('€')) {
      elements.push(<div key={i} style={RS.priceCard}>{renderInline(line)}</div>); i++; continue;
    }

    // ── Numbered product block ──────────────────────────────────────────────
    // Detect: "1. Product Name" or "1. **Product Name**"
    const numMatch = line.match(/^(\d+)\.\s+(.+)/);
    if (numMatch) {
      const num = parseInt(numMatch[1], 10);
      const titleText = numMatch[2];
      i++;
      // Collect indented sub-lines (bullet children of this item)
      const subLines = [];
      while (i < lines.length) {
        const sub = lines[i];
        // Sub-lines: indented bullet/dash, or bare dash at start, or blank continuation
        if (/^\s+[-•*]\s+/.test(sub) || /^[-•*]\s+/.test(sub)) {
          subLines.push(sub.trim().replace(/^[-•*]\s*/,''));
          i++;
        } else if (sub.trim() === '') {
          // peek ahead — if next is another numbered item or heading, stop
          const next = lines[i+1] || '';
          if (/^\d+\./.test(next.trim()) || next.startsWith('#') || next.trim() === '') {
            i++; break;
          }
          i++; break;
        } else {
          break;
        }
      }
      elements.push(
        <ProductListCard key={`pcard-${i}`} number={num} lines={[titleText, ...subLines]} paletteIndex={productCounter} />
      );
      productCounter++;
      continue;
    }

    // Unordered list
    if (/^[•\-\*] /.test(line)) {
      const bullets = [];
      while (i < lines.length && /^[•\-\*] /.test(lines[i])) { bullets.push(lines[i].replace(/^[•\-\*] /, '')); i++; }
      elements.push(<ul key={`ul-${i}`} style={RS.ul}>{bullets.map((b,bi) => <li key={bi} style={RS.li}>{renderInline(b)}</li>)}</ul>);
      continue;
    }

    // Callout lines (emoji-prefixed)
    if (/^[ℹ️⚠️✅❌🎉💡🔥🎯]/.test(line) && line.length > 3) {
      const extra = line.startsWith('✅') ? RS.calloutSuccess : line.startsWith('❌') ? RS.calloutError :
                    line.startsWith('⚠️') ? RS.calloutWarn : line.startsWith('🎉') || line.startsWith('🔥') ? RS.calloutPromo : RS.calloutInfo;
      elements.push(<div key={i} style={{...RS.callout,...extra}}>{renderInline(line)}</div>); i++; continue;
    }

    // Empty line → small spacer
    if (line.trim() === '') { elements.push(<div key={i} style={{height:6}}/>); i++; continue; }

    // Default paragraph
    elements.push(<p key={i} style={RS.p}>{renderInline(line)}</p>); i++;
  }
  return <div style={RS.root}>{elements}</div>;
}

function renderInline(text) {
  const parts = [];
  const regex = /(\*\*(.+?)\*\*|\*(.+?)\*|`(.+?)`|\[(.+?)\]\((.+?)\))/g;
  let last = 0, m;
  while ((m = regex.exec(text)) !== null) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    if (m[2]) parts.push(<strong key={m.index} style={{fontWeight:700}}>{m[2]}</strong>);
    else if (m[3]) parts.push(<em key={m.index}>{m[3]}</em>);
    else if (m[4]) parts.push(<code key={m.index} style={RS.code}>{m[4]}</code>);
    else if (m[5]) parts.push(<a key={m.index} href={m[6]} style={RS.link} target="_blank" rel="noreferrer">{m[5]}</a>);
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts.length ? parts : text;
}

const RS = {
  root: { fontSize: 13.5, lineHeight: 1.65, color: '#1e293b' },
  h2: { fontWeight: 800, fontSize: 15, color: '#4f46e5', marginBottom: 6, marginTop: 4 },
  h3: { fontWeight: 700, fontSize: 13.5, color: '#334155', marginBottom: 4, marginTop: 6, borderBottom: '1px solid #e2e8f0', paddingBottom: 3 },
  p: { margin: '2px 0', lineHeight: 1.65 },
  ul: { margin: '4px 0', paddingLeft: 18 },
  ol: { margin: '4px 0', paddingLeft: 20 },
  li: { marginBottom: 3, lineHeight: 1.6 },
  hr: { border: 'none', borderTop: '1px solid #e2e8f0', margin: '8px 0' },
  priceCard: { background: 'linear-gradient(135deg,#f0f9ff,#e0f2fe)', border: '1px solid #bae6fd', borderRadius: 10, padding: '8px 12px', margin: '6px 0', fontWeight: 600, fontSize: 13, color: '#0c4a6e' },
  callout: { borderRadius: 10, padding: '8px 12px', margin: '6px 0', fontSize: 13, fontWeight: 500 },
  calloutSuccess: { background: '#f0fdf4', border: '1px solid #86efac', color: '#166534' },
  calloutError:   { background: '#fef2f2', border: '1px solid #fca5a5', color: '#991b1b' },
  calloutWarn:    { background: '#fffbeb', border: '1px solid #fcd34d', color: '#92400e' },
  calloutPromo:   { background: 'linear-gradient(135deg,#fdf4ff,#fae8ff)', border: '1px solid #d8b4fe', color: '#6b21a8' },
  calloutInfo:    { background: '#f0f9ff', border: '1px solid #bae6fd', color: '#0c4a6e' },
  code: { background: '#f1f5f9', padding: '1px 5px', borderRadius: 4, fontFamily: 'monospace', fontSize: 12 },
  link: { color: '#4f46e5', textDecoration: 'underline' },
};

// ── Product Card ──────────────────────────────────────────────────────────────
function ProductCard({ product, onAdd, isAdding }) {
  const icon = product.category?.includes('Broadband') || product.category?.includes('Fiber') ? '📶' :
               product.category?.includes('Mobile') ? '📱' : product.category?.includes('TV') ? '📺' :
               product.category?.includes('Business') ? '💼' : product.category?.includes('IoT') ? '🏠' :
               product.category?.includes('Roaming') ? '🌍' : '⭐';
  return (
    <div style={PC.card}>
      <div style={PC.left}>
        <div style={PC.icon}>{icon}</div>
        <div>
          <div style={PC.name}>{product.product_name}</div>
          <div style={PC.desc}>{product.description}</div>
        </div>
      </div>
      <div style={PC.right}>
        <div style={PC.price}>€{product.price?.toFixed(2)}</div>
        <div style={PC.cycle}>{product.billing_cycle === 'one-time' ? 'one-time' : '/mo'}</div>
        <button onClick={() => onAdd(product)} disabled={isAdding}
          style={{...PC.btn, ...(isAdding ? PC.btnDisabled : {})}}>
          {isAdding ? '⏳' : '🛒 Add'}
        </button>
      </div>
    </div>
  );
}
const PC = {
  card: { display:'flex', justifyContent:'space-between', alignItems:'center', background:'#fff', border:'1px solid #e2e8f0', borderRadius:14, padding:'11px 13px', margin:'4px 0', boxShadow:'0 2px 8px rgba(79,70,229,0.07)', gap:8 },
  left: { display:'flex', alignItems:'center', gap:10, flex:1, minWidth:0 },
  icon: { fontSize:22, flexShrink:0 },
  name: { fontWeight:700, fontSize:13, color:'#1e293b', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' },
  desc: { fontSize:11, color:'#64748b', marginTop:1, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', maxWidth:180 },
  right: { display:'flex', flexDirection:'column', alignItems:'flex-end', flexShrink:0, gap:2 },
  price: { fontWeight:800, fontSize:15, color:'#4f46e5' },
  cycle: { fontSize:10, color:'#94a3b8' },
  btn: { background:'linear-gradient(135deg,#4f46e5,#7c3aed)', color:'#fff', border:'none', borderRadius:8, padding:'5px 10px', fontSize:11, fontWeight:700, cursor:'pointer', marginTop:2 },
  btnDisabled: { background:'#cbd5e1', cursor:'not-allowed' },
};

// ── Contract Card ─────────────────────────────────────────────────────────────
function ContractCard({ orderId, onSigned }) {
  const [contractData, setContractData] = useState(null);
  const [loading, setLoading]           = useState(true);
  const [signing, setSigning]           = useState(false);
  const [signed, setSigned]             = useState(false);
  const [error, setError]               = useState(null);

  useEffect(() => {
    if (!orderId) return;
    getContractSummary(orderId)
      .then(res => { setContractData(res.data); setSigned(!!res.data?.contract?.signed); })
      .catch(() => setError('Could not load contract.'))
      .finally(() => setLoading(false));
  }, [orderId]);

  const handleSign = async () => {
    setSigning(true);
    try { await signContract(orderId); setSigned(true); if (onSigned) onSigned(orderId); }
    catch { setError('Signing failed.'); }
    finally { setSigning(false); }
  };

  if (loading) return (
    <div style={CT.card}><div style={CT.loadingRow}><div style={CT.spinner}/><span style={{color:'#64748b',fontSize:13}}>Loading contract…</span></div></div>
  );
  if (error) return <div style={{...CT.card,border:'1px solid #fca5a5',background:'#fef2f2'}}><div style={{color:'#dc2626',fontSize:13}}>❌ {error}</div></div>;
  if (!contractData) return null;

  const { contract, order, items, discount_detail, discount_code } = contractData;
  const subtotal = items.reduce((s,i) => s + i.price * i.quantity, 0);
  const discountAmt = discount_detail
    ? (discount_detail.discount_type === 'percentage' ? subtotal * discount_detail.discount_value/100 : discount_detail.discount_value)
    : 0;

  return (
    <div style={CT.card}>
      <div style={CT.header}>
        <div style={CT.headerLeft}><span style={CT.docIcon}>📄</span>
          <div><div style={CT.title}>Service Contract</div>
            <div style={CT.subtitle}>Order #{order.order_id} · {new Date(order.created_at).toLocaleDateString()}</div>
          </div>
        </div>
        {signed && <span style={CT.signedBadge}>✅ Signed</span>}
      </div>
      <div style={CT.section}>
        <div style={CT.sectionTitle}>📦 Services Ordered</div>
        {items.map((item, i) => (
          <div key={i} style={CT.itemRow}>
            <div><div style={CT.itemName}>{item.product_name}</div><div style={CT.itemVariant}>{item.variant_name} × {item.quantity}</div></div>
            <div style={CT.itemPrice}>€{(item.price*item.quantity).toFixed(2)}<span style={CT.itemCycle}>/mo</span></div>
          </div>
        ))}
      </div>
      <div style={CT.section}>
        <div style={CT.sectionTitle}>💰 Pricing</div>
        <div style={CT.priceRow}><span style={CT.priceLabel}>Subtotal</span><span style={CT.priceValue}>€{subtotal.toFixed(2)}/mo</span></div>
        {discountAmt > 0 && (
          <div style={{...CT.priceRow,...CT.discountRow}}>
            <span style={CT.discountLabel}>🏷️ Discount {discount_code && `(${discount_code})`}</span>
            <span style={CT.discountValue}>−€{discountAmt.toFixed(2)}</span>
          </div>
        )}
        <div style={CT.totalRow}>
          <span style={CT.totalLabel}>💳 Monthly Total</span>
          <span style={CT.totalValue}>€{order.total_amount.toFixed(2)}<span style={CT.totalCycle}>/mo</span></span>
        </div>
        {discountAmt > 0 && <div style={CT.savingsBadge}>🎉 You're saving <strong>€{discountAmt.toFixed(2)}</strong>/month!</div>}
      </div>
      <div style={CT.section}>
        <div style={CT.sectionTitle}>📋 Key Terms</div>
        <div style={CT.termsList}>
          {['⏱️ Activation within 3–5 business days','📅 Minimum contract period: 12 months','💶 All prices include VAT','⚠️ Early termination fees may apply'].map((t,i) => (
            <div key={i} style={CT.termItem}>{t}</div>
          ))}
        </div>
      </div>
      {signed
        ? <div style={CT.alreadySigned}>✅ Signed on {contract.signed_at ? new Date(contract.signed_at).toLocaleDateString() : 'today'}</div>
        : <button style={{...CT.signBtn,...(signing?CT.signBtnDisabled:{})}} onClick={handleSign} disabled={signing}>
            {signing ? '⏳ Signing…' : '✍️ Sign & Confirm Contract'}
          </button>
      }
    </div>
  );
}
const CT = {
  card: { background:'#fff', border:'1.5px solid #e2e8f0', borderRadius:16, overflow:'hidden', margin:'6px 0', boxShadow:'0 4px 20px rgba(0,0,0,0.08)' },
  header: { background:'linear-gradient(135deg,#4338ca,#7c3aed)', padding:'14px 16px', display:'flex', justifyContent:'space-between', alignItems:'center' },
  headerLeft: { display:'flex', alignItems:'center', gap:10 },
  docIcon: { fontSize:28, lineHeight:1 },
  title: { color:'#fff', fontWeight:800, fontSize:15 },
  subtitle: { color:'rgba(255,255,255,0.7)', fontSize:11, marginTop:2 },
  signedBadge: { background:'#22c55e', color:'#fff', borderRadius:20, padding:'4px 10px', fontSize:11, fontWeight:700 },
  section: { padding:'12px 16px', borderBottom:'1px solid #f1f5f9' },
  sectionTitle: { fontWeight:700, fontSize:11, color:'#64748b', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:8 },
  itemRow: { display:'flex', justifyContent:'space-between', alignItems:'center', padding:'6px 0', borderBottom:'1px solid #f8fafc' },
  itemName: { fontWeight:700, fontSize:13, color:'#1e293b' },
  itemVariant: { fontSize:11, color:'#94a3b8', marginTop:1 },
  itemPrice: { fontWeight:800, fontSize:14, color:'#4f46e5' },
  itemCycle: { fontSize:10, color:'#94a3b8', fontWeight:400 },
  priceRow: { display:'flex', justifyContent:'space-between', alignItems:'center', padding:'4px 0', fontSize:13 },
  priceLabel: { color:'#64748b' },
  priceValue: { fontWeight:600, color:'#374151' },
  discountRow: { background:'#f0fdf4', borderRadius:8, padding:'6px 8px', margin:'4px 0' },
  discountLabel: { color:'#059669', fontWeight:600, fontSize:12 },
  discountValue: { color:'#059669', fontWeight:800, fontSize:13 },
  totalRow: { display:'flex', justifyContent:'space-between', alignItems:'center', background:'linear-gradient(135deg,#ede9fe,#ddd6fe)', border:'2px solid #a78bfa', borderRadius:12, padding:'12px 14px', marginTop:8 },
  totalLabel: { fontWeight:800, fontSize:14, color:'#4f46e5' },
  totalValue: { fontWeight:900, fontSize:22, color:'#4f46e5' },
  totalCycle: { fontSize:12, fontWeight:500, color:'#7c3aed' },
  savingsBadge: { background:'linear-gradient(135deg,#fdf4ff,#fae8ff)', border:'1px solid #d8b4fe', borderRadius:10, padding:'7px 12px', fontSize:12, color:'#6b21a8', marginTop:8, textAlign:'center' },
  termsList: { display:'flex', flexDirection:'column', gap:5 },
  termItem: { fontSize:12, color:'#475569', lineHeight:1.5 },
  signBtn: { width:'100%', background:'linear-gradient(135deg,#059669,#047857)', color:'#fff', border:'none', borderRadius:0, padding:14, fontSize:14, fontWeight:800, cursor:'pointer', letterSpacing:'0.02em' },
  signBtnDisabled: { background:'#94a3b8', cursor:'not-allowed' },
  alreadySigned: { background:'#f0fdf4', color:'#166534', padding:'14px 16px', fontWeight:700, fontSize:13, textAlign:'center' },
  loadingRow: { display:'flex', alignItems:'center', gap:10, padding:16 },
  spinner: { width:18, height:18, border:'2px solid #e2e8f0', borderTopColor:'#4f46e5', borderRadius:'50%', animation:'spin 0.8s linear infinite' },
};

// ── Checkout Step Card ─────────────────────────────────────────────────────────
function CheckoutStepCard({ step, data, onAction, loading }) {
  const [form, setForm] = useState(data || {});
  const update = (k, v) => setForm(f => ({...f,[k]:v}));

  if (step === 'address') return (
    <div style={CK.card}>
      <div style={CK.title}>📍 Service Address</div>
      <input style={CK.input} placeholder="Street address" value={form.street||''} onChange={e=>update('street',e.target.value)}/>
      <div style={{display:'flex',gap:8}}>
        <input style={CK.input} placeholder="City" value={form.city||''} onChange={e=>update('city',e.target.value)}/>
        <input style={{...CK.input,width:100}} placeholder="Postal" value={form.postal_code||''} onChange={e=>update('postal_code',e.target.value)}/>
      </div>
      <select style={CK.input} value={form.country||'Finland'} onChange={e=>update('country',e.target.value)}>
        {['Finland','Sweden','Norway','Denmark','Estonia'].map(c=><option key={c}>{c}</option>)}
      </select>
      <button style={CK.btn} disabled={loading||!form.street||!form.city||!form.postal_code} onClick={()=>onAction('check_availability',form)}>
        {loading ? '⏳ Checking…' : '✅ Check Availability'}
      </button>
    </div>
  );

  if (step === 'identity') {
    const isDealer = data?.user_type === 'dealer';
    const val = form.ssn || form.company_code || '';
    const valid = val.replace(/[^a-zA-Z0-9]/g,'').length > 5;
    return (
      <div style={CK.card}>
        <div style={CK.title}>🔐 Identity Verification</div>
        <p style={{fontSize:12,color:'#64748b',margin:'0 0 10px'}}>{isDealer?'Enter your company code (>5 alphanumeric chars)':'Enter your SSN (>5 alphanumeric chars)'}</p>
        <input style={CK.input} placeholder={isDealer?'Company code e.g. FI12345678':'SSN e.g. 131052-308T'} value={val}
          onChange={e=>update(isDealer?'company_code':'ssn',e.target.value)}/>
        {val && <div style={{fontSize:12,color:valid?'#059669':'#dc2626',marginBottom:8}}>{valid?'✅ Valid format':'⚠️ Need more than 5 alphanumeric characters'}</div>}
        <div style={{display:'flex',gap:8}}>
          <button style={{...CK.btn,background:'#6366f1'}} disabled={loading||!val} onClick={()=>onAction('credit_check_only',form)}>🔍 Credit Check</button>
          <button style={CK.btn} disabled={loading||!valid} onClick={()=>onAction('verify_identity',form)}>{loading?'⏳ Verifying…':'🔐 Verify & Continue'}</button>
        </div>
      </div>
    );
  }

  if (step === 'billing') {
    const LANGS = [
      { code:'', label:'— No preference —' },
      { code:'en', label:'🇬🇧 English' },
      { code:'fi', label:'🇫🇮 Finnish (Suomi)' },
      { code:'sv', label:'🇸🇪 Swedish (Svenska)' },
      { code:'no', label:'🇳🇴 Norwegian (Norsk)' },
      { code:'de', label:'🇩🇪 German (Deutsch)' },
      { code:'fr', label:'🇫🇷 French (Français)' },
      { code:'et', label:'🇪🇪 Estonian' },
    ];
    const sameAsService = form._sameAsService;
    return (
      <div style={CK.card}>
        <div style={CK.title}>🧾 Billing Details <span style={CK.optBadge}>All optional</span></div>

        {/* ── Same as service address toggle ── */}
        <label style={CK.checkRow}>
          <input type="checkbox" checked={!!sameAsService}
            onChange={e => {
              if (e.target.checked) {
                update('_sameAsService', true);
                update('billing_street',  data?.serviceAddress?.street  || '');
                update('billing_city',    data?.serviceAddress?.city    || '');
                update('billing_postal',  data?.serviceAddress?.postal_code || '');
                update('billing_country', data?.serviceAddress?.country || 'Finland');
              } else {
                update('_sameAsService', false);
              }
            }}
          />
          <span style={CK.checkLabel}>Same as service address</span>
        </label>

        {/* ── Billing address fields ── */}
        <div style={CK.sectionLabel}>📍 Billing Address</div>
        <input style={CK.input} placeholder="Street address (optional)" value={form.billing_street||''}
          disabled={!!sameAsService} onChange={e=>update('billing_street',e.target.value)}/>
        <div style={{display:'flex',gap:8}}>
          <input style={CK.input} placeholder="City" value={form.billing_city||''}
            disabled={!!sameAsService} onChange={e=>update('billing_city',e.target.value)}/>
          <input style={{...CK.input,width:100}} placeholder="Postal" value={form.billing_postal||''}
            disabled={!!sameAsService} onChange={e=>update('billing_postal',e.target.value)}/>
        </div>
        <select style={CK.input} value={form.billing_country||'Finland'}
          disabled={!!sameAsService} onChange={e=>update('billing_country',e.target.value)}>
          {['Finland','Sweden','Norway','Denmark','Estonia','Germany','France','Other'].map(c=><option key={c}>{c}</option>)}
        </select>

        {/* ── Contact & Communication ── */}
        <div style={{...CK.sectionLabel, marginTop:6}}>📞 Contact & Communication</div>
        <input style={CK.input} placeholder="Email address (optional)" type="email"
          value={form.billing_email||''} onChange={e=>update('billing_email',e.target.value)}/>
        <input style={CK.input} placeholder="Phone number (optional)" type="tel"
          value={form.billing_phone||''} onChange={e=>update('billing_phone',e.target.value)}/>
        <div style={CK.sectionLabel}>🌐 Preferred communication language</div>
        <select style={CK.input} value={form.comm_language||''} onChange={e=>update('comm_language',e.target.value)}>
          {LANGS.map(l=><option key={l.code} value={l.code}>{l.label}</option>)}
        </select>

        <div style={{display:'flex',gap:8,marginTop:4}}>
          <button style={{...CK.btn,background:'#64748b',flex:'0 0 auto',padding:'9px 14px'}}
            onClick={()=>onAction('skip_billing',{})}>⏭ Skip</button>
          <button style={CK.btn} onClick={()=>onAction('save_billing',form)}>
            {loading?'⏳ Saving…':'✅ Save & Continue'}
          </button>
        </div>
      </div>
    );
  }

  if (step === 'review') return (
    <div style={CK.card}>
      <div style={CK.title}>🧾 Order Review</div>
      {data?.items?.map((item,i) => (
        <div key={i} style={CK.reviewRow}><span>{item.product_name}</span><span style={{fontWeight:700,color:'#4f46e5'}}>€{(item.price_at_time??item.price??0).toFixed(2)}/mo</span></div>
      ))}
      <div style={{...CK.reviewRow,borderTop:'2px solid #e2e8f0',marginTop:6,paddingTop:8,fontWeight:800}}>
        <span>Total</span><span style={{color:'#4f46e5'}}>€{(data?.total??0).toFixed(2)}/mo</span>
      </div>
      <button style={CK.btn} disabled={loading} onClick={()=>onAction('place_order',{})}>
        {loading?'⏳ Placing order…':'🎉 Place Order & View Contract'}
      </button>
    </div>
  );

  return null;
}
const CK = {
  card: { background:'#fafafa', border:'1px solid #e2e8f0', borderRadius:14, padding:14, margin:'6px 0', display:'flex', flexDirection:'column', gap:8 },
  title: { fontWeight:800, fontSize:14, color:'#1e293b', marginBottom:4, display:'flex', alignItems:'center', gap:8 },
  optBadge: { fontSize:10, fontWeight:600, background:'#f1f5f9', color:'#64748b', borderRadius:20, padding:'2px 8px' },
  sectionLabel: { fontSize:11, fontWeight:700, color:'#64748b', textTransform:'uppercase', letterSpacing:'0.05em', marginTop:2, marginBottom:-2 },
  checkRow: { display:'flex', alignItems:'center', gap:8, cursor:'pointer', fontSize:13 },
  checkLabel: { color:'#4338ca', fontWeight:600 },
  input: { padding:'8px 10px', border:'1.5px solid #e2e8f0', borderRadius:8, fontSize:13, fontFamily:'inherit', outline:'none', width:'100%', boxSizing:'border-box' },
  btn: { background:'linear-gradient(135deg,#4f46e5,#7c3aed)', color:'#fff', border:'none', borderRadius:9, padding:'9px 14px', fontSize:13, fontWeight:700, cursor:'pointer', flex:1 },
  reviewRow: { display:'flex', justifyContent:'space-between', fontSize:13, padding:'4px 0' },
};

// ── Language auto-detect pill (visible when language is auto-detected) ─────────
function LangDetectedPill({ lang }) {
  const flags = { en:'🇬🇧', fi:'🇫🇮', sv:'🇸🇪', no:'🇳🇴', de:'🇩🇪', fr:'🇫🇷', et:'🇪🇪' };
  const names = { en:'English', fi:'Suomi', sv:'Svenska', no:'Norsk', de:'Deutsch', fr:'Français' };
  if (!lang || lang === 'en') return null;
  return (
    <div style={LD.pill}>
      <span>{flags[lang]||'🌐'}</span>
      <span>Detected: {names[lang]||lang}</span>
    </div>
  );
}
const LD = {
  pill: { display:'inline-flex', alignItems:'center', gap:5, background:'#ede9fe', color:'#5b21b6', fontSize:11, fontWeight:600, borderRadius:20, padding:'3px 10px', marginBottom:4 }
};

// ── Session status indicator ──────────────────────────────────────────────────
function SessionBadge({ sessionId, hasHistory }) {
  if (!sessionId && !hasHistory) return null;
  return (
    <div style={SB.badge}>
      <div style={SB.dot}/>
      {hasHistory ? 'Resumed session' : 'New session'}
    </div>
  );
}
const SB = {
  badge: { display:'flex', alignItems:'center', gap:4, fontSize:10, color:'#059669', fontWeight:600 },
  dot: { width:6, height:6, borderRadius:'50%', background:'#22c55e' },
};

// ── Main AIPanel ──────────────────────────────────────────────────────────────
export default function AIPanel() {
  const [open, setOpen]           = useState(false);
  const [lang, setLang]           = useState('en');
  const [detectedLang, setDetectedLang] = useState(null);
  const [messages, setMessages]   = useState([]);
  const [input, setInput]         = useState('');
  const [loading, setLoading]     = useState(false);
  const [addingIds, setAddingIds] = useState(new Set());
  const [toast, setToast]         = useState('');
  const [toastType, setToastType] = useState('info');
  const [provider, setProvider]   = useState('');
  const [sessionId, setSessionId] = useState(null);
  const [hasRestoredSession, setHasRestoredSession] = useState(false);
  const [instLoaded, setInstLoaded] = useState(false);
  const [checkoutState, setCheckoutState] = useState({ step:null, addressData:null, verified:false, orderId:null });

  const bottomRef  = useRef(null);
  const inputRef   = useRef(null);
  const historyRef = useRef([]);
  const { cart, refreshCart } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  // True if any item in the cart belongs to the Broadband category
  const hasBroadband = (cart?.items || []).some(item => item.category_name === 'Broadband');

  // Load ai_inst.json on mount
  useEffect(() => {
    loadAiInst().then(() => setInstLoaded(true));
  }, []);

  // Fetch AI config + restore session
  useEffect(() => {
    fetch(`${API_BASE}/ai/config`)
      .then(r => r.json())
      .then(cfg => { if (cfg.provider) setProvider(cfg.provider); })
      .catch(()=>{});

    // Restore persistent session history on mount
    const token = localStorage.getItem('token');
    if (token) {
      fetch(`${API_BASE}/ai/history`, { headers:{ Authorization:`Bearer ${token}` }})
        .then(r => r.ok ? r.json() : null)
        .then(data => {
          if (data?.messages?.length) {
            const restored = data.messages.map(m => ({ role: m.role==='assistant'?'ai':m.role, text: m.content }));
            setMessages(restored);
            historyRef.current = data.messages.map(m => ({ role: m.role, content: m.content }));
            setHasRestoredSession(true);
          }
        })
        .catch(()=>{});
    }
  }, []);

  // Greeting on first open
  useEffect(() => {
    if (open && messages.length === 0 && instLoaded) {
      const greeting = getInst(`greetings.${lang}`, getInst('greetings.en',
        '👋 **Welcome to TelecomHub!** I\'m your AI Assistant.\n\nHow can I help you today?'));
      setMessages([{ role:'ai', text: greeting }]);
    }
    if (open) setTimeout(() => inputRef.current?.focus(), 120);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, instLoaded]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior:'smooth' }); }, [messages, loading]);

  const showToast = useCallback((msg, type='info', duration=3500) => {
    setToast(msg); setToastType(type);
    setTimeout(() => setToast(''), duration);
  }, []);

  const addAiMessage = useCallback((text, extra={}) => {
    setMessages(m => [...m, { role:'ai', text, ...extra }]);
  }, []);

  // ── Cart helpers ────────────────────────────────────────────────────────────
  const executeCartActions = useCallback(async (actions) => {
    if (!actions?.length) return null;
    const results = [];
    for (const act of actions) {
      if (act.action !== 'add_to_cart') continue;
      const id = act.variant_id;
      setAddingIds(s => new Set(s).add(id));
      try {
        await addToCart({ product_id:act.product_id, variant_id:act.variant_id, quantity:1 });
        await refreshCart();
        results.push(`✅ **${act.product_name}** added — €${act.price?.toFixed(2)}/mo`);
        showToast(`🛒 ${act.product_name} added to cart!`, 'success');
      } catch(err) {
        const msg = err.response?.data?.error || 'Failed to add';
        results.push(`❌ ${act.product_name}: ${msg}`);
        showToast(`❌ Could not add ${act.product_name}`, 'error');
      } finally {
        setAddingIds(s => { const n=new Set(s); n.delete(id); return n; });
      }
    }
    return results.join('\n');
  }, [refreshCart, showToast]);

  const handleManualAdd = useCallback(async (product) => {
    const id = product.variant_id;
    setAddingIds(s => new Set(s).add(id));
    try {
      await addToCart({ product_id:product.product_id, variant_id:id, quantity:1 });
      await refreshCart();
      showToast(`🛒 ${product.product_name} added!`, 'success');
      addAiMessage(`✅ **${product.product_name}** has been added to your cart at **€${product.price?.toFixed(2)}/mo**.\n\nWould you like to continue browsing or proceed to **checkout**? 🛒`);
      historyRef.current.push({ role:'assistant', content:`Added ${product.product_name} to cart.` });
    } catch { showToast('❌ Failed to add product', 'error'); }
    finally { setAddingIds(s => { const n=new Set(s); n.delete(id); return n; }); }
  }, [refreshCart, showToast, addAiMessage]);

  // ── Contract signed ─────────────────────────────────────────────────────────
  const handleContractSigned = useCallback((orderId) => {
    showToast('🎉 Contract signed! Your order is confirmed.', 'success', 5000);
    addAiMessage(`🎉 **Contract signed successfully!**\n\nYour order **#${orderId}** is now fully confirmed. Services will be activated within **3–5 business days**.\n\n💡 You can view your order details in the **Orders** section anytime.`);
    historyRef.current.push({ role:'assistant', content:`Contract for order #${orderId} signed.` });
    setCheckoutState({ step:null, addressData:null, verified:false, orderId });
  }, [addAiMessage, showToast]);

  // ── Checkout flow ───────────────────────────────────────────────────────────
  const handleCheckoutAction = useCallback(async (action, data) => {
    const token = localStorage.getItem('token');
    const headers = { 'Content-Type':'application/json', ...(token?{Authorization:`Bearer ${token}`}:{}) };

    if (action === 'check_availability') {
      setLoading(true);
      try {
        await checkAvailability(data);
        setCheckoutState(s => ({...s, step:'identity', addressData:data}));
        addAiMessage(`✅ **Great news!** Service is available at **${data.street}, ${data.city}**!\n\nNow I need to verify your identity to proceed.`,
          { checkoutStep:'identity', checkoutData:{ user_type:user?.user_type } });
      } catch(err) {
        addAiMessage(`❌ **Address check failed.** ${err.response?.data?.error||'Please try a different address.'}`);
      } finally { setLoading(false); }
    }

    else if (action === 'credit_check_only') {
      setLoading(true);
      try {
        const payload = user?.user_type==='dealer' ? {company_code:data.company_code} : {ssn:data.ssn};
        await fetch(`${API_BASE}/credit-check`, {method:'POST', headers, body:JSON.stringify(payload)});
        addAiMessage('✅ **Credit Check: OKAY** — Your credit profile looks good!\n\nYou can now proceed with identity verification.');
      } catch { addAiMessage('❌ **Credit Check: NOT OKAY** — Please verify your details and try again.'); }
      finally { setLoading(false); }
    }

    else if (action === 'verify_identity') {
      setLoading(true);
      try {
        const payload = user?.user_type==='dealer' ? {company_code:data.company_code} : {ssn:data.ssn};
        await creditCheck(payload);
        setCheckoutState(s => ({...s, step:'billing', verified:true}));
        addAiMessage('🎉 **Identity Verified!** Great news!\n\nPlease fill in your billing details below — all fields are optional. You can skip if not needed.',
          { checkoutStep:'billing', checkoutData:{ user_type:user?.user_type, serviceAddress: checkoutState.addressData } });
      } catch(err) {
        addAiMessage(`❌ **Verification failed.** ${err.response?.data?.error||'Please check your details.'}`);
      } finally { setLoading(false); }
    }

    else if (action === 'save_billing' || action === 'skip_billing') {
      const billingData = action === 'save_billing' ? data : {};
      const cartRes = await viewCart();
      const items = cartRes.data?.items || [];
      const total = items.reduce((s,i) => s + (i.price_at_time||0)*(i.quantity||1), 0);
      setCheckoutState(s => ({...s, step:'review', billingData}));
      const billingMsg = action === 'skip_billing'
        ? '⏭ Billing details skipped.'
        : `✅ Billing details saved${billingData.billing_email ? ` — we'll contact you at **${billingData.billing_email}**` : ''}.`;
      addAiMessage(`${billingMsg}\n\nHere's your order summary — please review and confirm!`,
        { checkoutStep:'review', checkoutData:{items, total} });
    }

    else if (action === 'place_order') {
      setLoading(true);
      try {
        const res = await createOrder({
          currency:'EUR',
          address: checkoutState.addressData,
          billing: checkoutState.billingData || {},
        });
        const orderId = res.data.order_id;
        await refreshCart();
        setCheckoutState(s => ({...s, step:'contract', orderId}));
        addAiMessage(`🎉 **Order #${orderId} created!**\n\nPlease review your contract below and sign to confirm!`,
          { contractOrderId: orderId });
      } catch(err) {
        addAiMessage(`❌ **Order failed.** ${err.response?.data?.error||'Please try again.'}`);
      } finally { setLoading(false); }
    }
  }, [user, addAiMessage, refreshCart]);

  const send = useCallback(async (textOverride) => {
    const text = (textOverride || input).trim();
    if (!text || loading) return;
    setInput('');
    setMessages(m => [...m, { role:'user', text }]);
    setLoading(true);

    const checkoutImmediate = /\b(checkout|check out|💳 checkout)\b/i;
    let immediateStep = null;
    if (checkoutState.step === null && checkoutImmediate.test(text)) {
      immediateStep = hasBroadband ? 'address' : 'identity';
      setCheckoutState(s => ({...s, step: immediateStep}));
    }

    historyRef.current = [...historyRef.current, { role:'user', content:text }];
    const token = localStorage.getItem('token');

    try {
      const resp = await fetch(`${API_BASE}/ai/chat`, {
        method:'POST',
        headers: { 'Content-Type':'application/json', ...(token?{Authorization:`Bearer ${token}`}:{}) },
        body: JSON.stringify({
          message: text,
          history: historyRef.current.slice(0,-1),
          language: 'auto',           // always auto — server detects
          cart_action_result: null,
          checkout_state: checkoutState,
        }),
      });

      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error||'Server error');

      const reply = data.reply || '';

      // Update detected language
      if (data.language && data.language !== 'en') setDetectedLang(data.language);
      if (data.session_id) setSessionId(data.session_id);

      let cartFeedback = null;
      if (data.cart_actions?.length) cartFeedback = await executeCartActions(data.cart_actions);

      const msgExtra = {};
      if (data.product_suggestions?.length) msgExtra.productSuggestions = data.product_suggestions;
      if (data.checkout_step) {
        // Override: if backend says 'address' but cart has no broadband, use 'identity' instead
        const resolvedStep = (data.checkout_step === 'address' && !hasBroadband) ? 'identity' : data.checkout_step;
        msgExtra.checkoutStep=resolvedStep; msgExtra.checkoutData=data.checkout_data||{}; setCheckoutState(s=>({...s,step:resolvedStep}));
      }

      const ckKeywords = /\b(checkout|check out|proceed|order now|buy now|place order|confirm order|purchase|complete order)\b/i;
      if (!data.checkout_step && !immediateStep && checkoutState.step===null && ckKeywords.test(text)) {
        const firstStep = hasBroadband ? 'address' : 'identity';
        msgExtra.checkoutStep=firstStep; msgExtra.checkoutData={user_type:user?.user_type}; setCheckoutState(s=>({...s,step:firstStep}));
      } else if (immediateStep && !data.checkout_step) {
        msgExtra.checkoutStep=immediateStep; msgExtra.checkoutData={user_type:user?.user_type};
      }

      // Only trigger address step from AI text hints if cart actually has broadband
      const aiHint = /\b(address form|service address|fill in.*address|enter.*address)\b/i;
      if (!msgExtra.checkoutStep && checkoutState.step===null && aiHint.test(reply)) {
        const firstStep = hasBroadband ? 'address' : 'identity';
        msgExtra.checkoutStep=firstStep; msgExtra.checkoutData={user_type:user?.user_type}; setCheckoutState(s=>({...s,step:firstStep}));
      }

      if (data.cart_actions?.length) msgExtra.cartActions=data.cart_actions;

      setMessages(m => [...m, { role:'ai', text:reply, ...msgExtra }]);
      historyRef.current = [...historyRef.current, { role:'assistant', content:reply }];

    } catch(err) {
      setMessages(m => [...m, { role:'ai', text:`⚠️ **Connection issue:** ${err.message}\n\nPlease check that the AI service is running.`, isError:true }]);
    } finally { setLoading(false); }
  }, [input, loading, executeCartActions, checkoutState, user]);

  const onKey = (e) => { if (e.key==='Enter' && !e.shiftKey) { e.preventDefault(); send(); } };

  const clearChat = async () => {
    const token = localStorage.getItem('token');
    if (token) {
      try { await fetch(`${API_BASE}/ai/history`, { method:'DELETE', headers:{ Authorization:`Bearer ${token}` }}); }
      catch {}
    }
    const greeting = getInst(`greetings.${lang}`, getInst('greetings.en', '👋 **Welcome to TelecomHub!** How can I help?'));
    setMessages([{ role:'ai', text: greeting }]);
    historyRef.current = [];
    setCheckoutState({ step:null, addressData:null, verified:false, orderId:null });
    setDetectedLang(null);
    setHasRestoredSession(false);
  };

  // ── Render message ──────────────────────────────────────────────────────────
  const renderMessage = (msg, idx) => {
    const isUser = msg.role === 'user';
    return (
      <div key={idx} style={{...S.msgRow, justifyContent:isUser?'flex-end':'flex-start'}}>
        {!isUser && <div style={S.avatarWrap}><AIAvatar size={32} animate={false}/></div>}
        <div style={{maxWidth:'84%', display:'flex', flexDirection:'column', gap:6}}>
          <div style={{...S.bubble, ...(isUser?S.userBubble:S.aiBubble), ...(msg.isError?S.errorBubble:{})}}>
            {isUser ? <div style={S.userText}>{msg.text}</div> : <RichText text={msg.text}/>}
          </div>
          {msg.productSuggestions?.map((p,i) => (
            <ProductCard key={i} product={p} onAdd={handleManualAdd} isAdding={addingIds.has(p.variant_id)}/>
          ))}
          {msg.cartActions?.length > 0 && (
            <div style={S.cartChips}>
              {msg.cartActions.map((a,i) => {
                const isAdding = addingIds.has(a.variant_id);
                return <span key={i} style={{...S.chip,...(isAdding?S.chipAdding:{})}}>
                  {isAdding?'⏳':'🛒'} {a.product_name} — €{a.price?.toFixed(2)}/mo
                  {isAdding&&<span style={{fontStyle:'italic',fontWeight:400}}> adding…</span>}
                </span>;
              })}
            </div>
          )}
          {msg.checkoutStep && (
            <CheckoutStepCard step={msg.checkoutStep} data={msg.checkoutData} onAction={handleCheckoutAction} loading={loading}/>
          )}
          {msg.contractOrderId && (
            <ContractCard orderId={msg.contractOrderId} onSigned={handleContractSigned}/>
          )}
        </div>
        {isUser && <div style={S.userAvatarWrap}><div style={S.userAvatar}>{user?.username?.[0]?.toUpperCase()||'?'}</div></div>}
      </div>
    );
  };

  const thinking = instLoaded ? getInst(`thinking.${lang}`, 'Thinking…') : 'Thinking…';
  const placeholder = instLoaded ? getInst(`placeholders.${lang}`, 'Ask anything about plans, pricing, checkout…') : 'Ask anything…';
  const quickSuggestions = instLoaded ? getInst(`quick_suggestions.${lang}`, getInst('quick_suggestions.en', [])) : [];
  const toastColors = { success:'#059669', error:'#dc2626', info:'#1e293b' };
  const unread = !open && messages.filter(m => m.role==='ai').length > 1;

  return (
    <div style={S.container}>
      {/* Toast */}
      {toast && <div style={{...S.toast, background:toastColors[toastType]||S.toast.background}}>{toast}</div>}

      {open && (
        <div style={S.panel}>
          {/* ── Header ── */}
          <div style={S.header}>
            <div style={S.headerLeft}>
              <div style={S.headerAvatarBox}><AIAvatar size={36} animate={true}/></div>
              <div>
                <div style={S.headerTitle}>TelecomHub AI</div>
                <div style={S.headerSub}>
                  <span style={S.statusDot}/>
                  <span>Online</span>
                  {provider && <span style={{marginLeft:4,opacity:0.65}}>· {provider}</span>}
                  <span style={{marginLeft:6}}><SessionBadge sessionId={sessionId} hasHistory={hasRestoredSession}/></span>
                </div>
              </div>
            </div>
            <div style={S.headerRight}>
              {detectedLang && <LangDetectedPill lang={detectedLang}/>}
              <button onClick={clearChat} title="Clear chat" style={S.iconBtn}>↺</button>
              <button onClick={() => setOpen(false)} style={S.iconBtn}>✕</button>
            </div>
          </div>

          {/* ── Journey progress bar ── */}
          {checkoutState.step && (() => {
            const allSteps = hasBroadband
              ? ['Cart','Address','Identity','Billing','Review','Contract','Done']
              : ['Cart','Identity','Billing','Review','Contract','Done'];
            const stepIdx = hasBroadband
              ? {null:0,address:1,identity:2,billing:3,review:4,contract:5,success:6}
              : {null:0,identity:1,billing:2,review:3,contract:4,success:5};
            const current = stepIdx[checkoutState.step] ?? 0;
            return (
              <div style={S.journeyBar}>
                {allSteps.map((s,i) => (
                  <React.Fragment key={s}>
                    <div style={{...S.journeyStep,...(i<=current?S.journeyStepActive:{})}}>
                      <div style={{...S.journeyDot,...(i<=current?S.journeyDotActive:{})}}>{i<current?'✓':i+1}</div>
                      <span style={{fontSize:9,marginTop:2}}>{s}</span>
                    </div>
                    {i<allSteps.length-1 && <div style={{...S.journeyLine,...(i<current?S.journeyLineActive:{})}}/>}
                  </React.Fragment>
                ))}
              </div>
            );
          })()}

          {/* ── Session restored notice ── */}
          {hasRestoredSession && messages.length > 1 && (
            <div style={S.resumedBanner}>
              💬 Conversation resumed from your previous session
            </div>
          )}

          {/* ── Messages ── */}
          <div style={S.messages}>
            {messages.map(renderMessage)}
            {loading && (
              <div style={{...S.msgRow, justifyContent:'flex-start'}}>
                <div style={S.avatarWrap}><AIAvatar size={32} animate={false}/></div>
                <div style={{...S.bubble,...S.aiBubble}}>
                  <div style={S.typing}>
                    {[0,0.15,0.30].map((d,i) => <span key={i} style={{...S.dot,animationDelay:`${d}s`}}/>)}
                    <span style={{marginLeft:8,color:'#94a3b8',fontSize:12}}>{thinking}</span>
                  </div>
                </div>
              </div>
            )}
            <div ref={bottomRef}/>
          </div>

          {/* ── Quick suggestions ── */}
          {quickSuggestions.length > 0 && (
            <div style={S.suggestions}>
              {quickSuggestions.map((s,i) => (
                <button key={i} style={S.suggestion} onClick={() => send(s)}>{s}</button>
              ))}
            </div>
          )}

          {/* ── Input ── */}
          <div style={S.inputArea}>
            <textarea ref={inputRef} style={S.input} rows={2} value={input}
              onChange={e => setInput(e.target.value)} onKeyDown={onKey}
              placeholder={placeholder} disabled={loading}/>
            <button onClick={() => send()} disabled={loading || !input.trim()}
              style={{...S.sendBtn, opacity:(!input.trim()||loading)?0.4:1}}>
              ➤
            </button>
          </div>
          <div style={S.footer}>Enter to send · Shift+Enter for new line · Session auto-saves</div>
        </div>
      )}

      {/* ── FAB ── */}
      <button onClick={() => setOpen(o => !o)} style={S.fab} title="AI Assistant">
        {open
          ? <span style={{fontSize:20,color:'#fff',fontWeight:700,lineHeight:1}}>✕</span>
          : <AIAvatar size={34} animate={true}/>
        }
        {unread && !open && <span style={S.badge}>!</span>}
      </button>

      <style>{`
        @keyframes dotBounce { 0%,80%,100%{transform:translateY(0);opacity:.35} 40%{transform:translateY(-6px);opacity:1} }
        @keyframes fabPulse { 0%{box-shadow:0 0 0 0 rgba(99,102,241,.55)} 70%{box-shadow:0 0 0 14px rgba(99,102,241,0)} 100%{box-shadow:0 0 0 0 rgba(99,102,241,0)} }
        @keyframes slideUp { from{transform:translateY(20px);opacity:0} to{transform:translateY(0);opacity:1} }
        @keyframes spin { to{transform:rotate(360deg)} }
        @keyframes fadeIn { from{opacity:0} to{opacity:1} }
      `}</style>
    </div>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const S = {
  container: { position:'fixed', bottom:24, right:24, zIndex:9999, display:'flex', flexDirection:'column', alignItems:'flex-end', gap:12 },
  toast: { position:'fixed', bottom:100, right:24, zIndex:10000, color:'#fff', padding:'10px 18px', borderRadius:10, fontSize:13, fontWeight:600, boxShadow:'0 4px 16px rgba(0,0,0,.25)', animation:'slideUp .2s ease' },
  panel: { width:450, height:700, background:'#fff', borderRadius:24, boxShadow:'0 32px 80px rgba(0,0,0,.2)', display:'flex', flexDirection:'column', border:'1px solid #e2e8f0', overflow:'hidden', animation:'slideUp .25s ease' },
  header: { background:'linear-gradient(135deg,#312e81,#4338ca,#7c3aed)', padding:'14px 16px', display:'flex', justifyContent:'space-between', alignItems:'center' },
  headerLeft: { display:'flex', alignItems:'center', gap:10 },
  headerAvatarBox: { width:42, height:42, borderRadius:13, background:'rgba(255,255,255,.12)', display:'flex', alignItems:'center', justifyContent:'center', padding:2, boxShadow:'0 0 0 1.5px rgba(255,255,255,.22)' },
  headerTitle: { color:'#fff', fontWeight:800, fontSize:15, letterSpacing:'-0.01em' },
  headerSub: { color:'rgba(255,255,255,.7)', fontSize:11, display:'flex', alignItems:'center', gap:4, marginTop:2 },
  statusDot: { display:'inline-block', width:7, height:7, borderRadius:'50%', background:'#4ade80' },
  headerRight: { display:'flex', alignItems:'center', gap:6 },
  iconBtn: { background:'rgba(255,255,255,.15)', border:'none', borderRadius:7, color:'#fff', fontSize:15, cursor:'pointer', padding:'5px 9px', fontWeight:700 },
  journeyBar: { display:'flex', alignItems:'center', padding:'8px 14px', background:'#f8fafc', borderBottom:'1px solid #e2e8f0' },
  journeyStep: { display:'flex', flexDirection:'column', alignItems:'center', color:'#94a3b8', fontSize:9 },
  journeyStepActive: { color:'#4f46e5' },
  journeyDot: { width:20, height:20, borderRadius:'50%', background:'#e2e8f0', display:'flex', alignItems:'center', justifyContent:'center', fontSize:9, fontWeight:800, color:'#94a3b8' },
  journeyDotActive: { background:'#4f46e5', color:'#fff' },
  journeyLine: { flex:1, height:2, background:'#e2e8f0', margin:'0 3px', marginBottom:12 },
  journeyLineActive: { background:'#4f46e5' },
  resumedBanner: { background:'linear-gradient(135deg,#ede9fe,#f5f3ff)', borderBottom:'1px solid #ddd6fe', padding:'7px 14px', fontSize:11, fontWeight:600, color:'#5b21b6', textAlign:'center', animation:'fadeIn .3s ease' },
  messages: { flex:1, overflowY:'auto', padding:'14px 12px', display:'flex', flexDirection:'column', gap:10, background:'#f8fafc' },
  msgRow: { display:'flex', alignItems:'flex-end', gap:7 },
  avatarWrap: { flexShrink:0, marginBottom:2 },
  userAvatarWrap: { flexShrink:0, marginBottom:2 },
  userAvatar: { width:32, height:32, borderRadius:10, background:'linear-gradient(135deg,#0ea5e9,#6366f1)', color:'#fff', fontSize:13, fontWeight:800, display:'flex', alignItems:'center', justifyContent:'center' },
  bubble: { borderRadius:16, padding:'10px 14px' },
  aiBubble: { background:'#fff', border:'1px solid #e8ecf0', borderBottomLeftRadius:5, boxShadow:'0 2px 8px rgba(0,0,0,.06)' },
  userBubble: { background:'linear-gradient(135deg,#4338ca,#6366f1)', borderBottomRightRadius:5 },
  userText: { color:'#fff', fontSize:13.5, lineHeight:1.55 },
  errorBubble: { background:'#fef2f2', border:'1px solid #fca5a5' },
  cartChips: { display:'flex', flexWrap:'wrap', gap:5 },
  chip: { background:'#ecfdf5', color:'#065f46', border:'1px solid #6ee7b7', borderRadius:20, padding:'4px 11px', fontSize:11.5, fontWeight:600 },
  chipAdding: { background:'#eff6ff', color:'#1d4ed8', border:'1px solid #93c5fd' },
  typing: { display:'flex', alignItems:'center', gap:4, padding:'3px 2px' },
  dot: { width:7, height:7, borderRadius:'50%', background:'#6366f1', display:'inline-block', animation:'dotBounce 1.2s ease-in-out infinite' },
  suggestions: { display:'flex', flexWrap:'wrap', gap:5, padding:'7px 12px', borderTop:'1px solid #f0f4f8', background:'#fff' },
  suggestion: { background:'#f1f5f9', border:'1px solid #e2e8f0', borderRadius:20, padding:'5px 11px', fontSize:11, fontWeight:600, color:'#4338ca', cursor:'pointer', whiteSpace:'nowrap' },
  inputArea: { display:'flex', gap:8, padding:'10px 12px', borderTop:'1px solid #e2e8f0', background:'#fff', alignItems:'flex-end' },
  input: { flex:1, padding:'9px 13px', border:'2px solid #e2e8f0', borderRadius:12, fontSize:13, outline:'none', resize:'none', lineHeight:1.5, fontFamily:'inherit', background:'#f8fafc' },
  sendBtn: { background:'linear-gradient(135deg,#4338ca,#7c3aed)', color:'#fff', border:'none', borderRadius:12, width:44, height:44, fontSize:18, cursor:'pointer', flexShrink:0, display:'flex', alignItems:'center', justifyContent:'center' },
  footer: { textAlign:'center', fontSize:10, color:'#cbd5e1', padding:'3px 0 7px', background:'#fff' },
  fab: { position:'relative', width:60, height:60, borderRadius:'50%', background:'linear-gradient(135deg,#312e81,#4338ca,#7c3aed)', color:'#fff', border:'none', cursor:'pointer', boxShadow:'0 6px 24px rgba(99,102,241,.5)', display:'flex', alignItems:'center', justifyContent:'center', animation:'fabPulse 2.8s ease-out infinite', overflow:'hidden' },
  badge: { position:'absolute', top:3, right:3, width:18, height:18, borderRadius:'50%', background:'#ef4444', color:'#fff', fontSize:10, fontWeight:800, display:'flex', alignItems:'center', justifyContent:'center' },
};
