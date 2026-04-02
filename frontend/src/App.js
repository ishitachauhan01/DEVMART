import { useEffect, useState, useRef, useCallback } from "react";
import axios from "axios";

const API = "http://localhost:5000";

/* ─── DESIGN TOKENS ──────────────────────────────────────────────────── */
const G = {
  bg:          "#060608",
  panel:       "rgba(255,255,255,0.032)",
  panelHover:  "rgba(255,255,255,0.055)",
  border:      "rgba(255,255,255,0.07)",
  borderHi:    "rgba(255,255,255,0.16)",
  text:        "#f0ebe3",
  sub:         "rgba(240,235,227,0.5)",
  dim:         "rgba(240,235,227,0.22)",
  cyan:        "#00d8ff",
  cyanDim:     "rgba(0,216,255,0.1)",
  cyanGlow:    "rgba(0,216,255,0.22)",
  gold:        "#43c885",
  goldDim:     "rgba(122,154,138,0.1)",
  pink:        "#cab6ac",
  pinkDim:     "rgba(168,138,122,0.1)",
  green:       "#34d399",
  greenDim:    "rgba(52,211,153,0.1)",
  red:         "#f87171",
};

const CAT = {
  Software:  { color: G.cyan,  dim: G.cyanDim,  glow: "rgba(0,216,255,0.35)",  symbol: "◈", tag: "SOFTWARE"  },
  Hardware:  { color: G.gold,  dim: G.goldDim,  glow: "rgba(251,191,36,0.35)", symbol: "◉", tag: "HARDWARE"  },
  Component: { color: G.pink,  dim: G.pinkDim,  glow: "rgba(244,114,182,0.35)",symbol: "◎", tag: "COMPONENT" },
};

/* ─── GLOBAL CSS ─────────────────────────────────────────────────────── */
const GCSS = `
@import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Mono:ital,wght@0,400;0,500;1,400&family=Outfit:wght@300;400;500;600&display=swap');

*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
html { scroll-behavior: smooth; }
body {
  background: #060608;
  font-family: 'Outfit', sans-serif;
  color: #f0ebe3;
  -webkit-font-smoothing: antialiased;
  overflow-x: hidden;
}
input, select, textarea, button { font-family: inherit; }
input::placeholder, textarea::placeholder { color: rgba(240,235,227,0.18); }
select option { background: #0e0e12; color: #f0ebe3; }
::-webkit-scrollbar { width: 3px; }
::-webkit-scrollbar-thumb { background: rgba(0,216,255,0.18); border-radius: 99px; }

/* keyframes */
@keyframes up     { from{opacity:0;transform:translateY(20px)} to{opacity:1;transform:translateY(0)} }
@keyframes in     { from{opacity:0} to{opacity:1} }
@keyframes ticker { 0%{transform:translateX(0)} 100%{transform:translateX(-50%)} }
@keyframes spin   { to{transform:rotate(360deg)} }
@keyframes shimmer{ 0%,100%{opacity:.4} 50%{opacity:.9} }
@keyframes pop    { 0%{transform:scale(.92);opacity:0} 100%{transform:scale(1);opacity:1} }

/* utility */
.u  { animation: up  .48s cubic-bezier(.22,1,.36,1) both; }
.ui { animation: in  .3s ease both; }
.s1 { animation-delay: .06s } .s2 { animation-delay: .12s }
.s3 { animation-delay: .18s } .s4 { animation-delay: .24s }
.s5 { animation-delay: .30s }

/* card */
.card {
  transition: transform .22s cubic-bezier(.22,1,.36,1),
              border-color .22s ease,
              box-shadow .22s ease;
}
.card:hover {
  transform: translateY(-6px) scale(1.008);
  border-color: rgba(255,255,255,0.13) !important;
}

/* btn */
.btn { transition: all .14s ease; cursor: pointer; }
.btn:hover  { filter: brightness(1.14); transform: translateY(-1px); }
.btn:active { transform: translateY(0); filter: brightness(.96); }

/* input */
.inp { outline: none; transition: border-color .18s, box-shadow .18s; }
.inp:focus {
  border-color: rgba(0,216,255,0.42) !important;
  box-shadow: 0 0 0 3px rgba(0,216,255,0.08) !important;
}

/* pill filter */
.pill { transition: all .18s ease; }
.pill:hover { color: #f0ebe3 !important; border-color: rgba(255,255,255,0.18) !important; }

/* glass */
.glass {
  backdrop-filter: blur(20px) saturate(1.5);
  -webkit-backdrop-filter: blur(20px) saturate(1.5);
}

/* ticker */
.ticker-track { animation: ticker 45s linear infinite; }

/* msg bubble */
.bub { animation: pop .2s ease both; }

/* nav pill */
.npill { transition: all .16s ease; }
.npill:hover { color: #f0ebe3 !important; background: rgba(255,255,255,0.06) !important; }

/* drop zone */
.drop { transition: border-color .18s, background .18s; }
.drop:hover { border-color: rgba(0,216,255,0.35) !important; background: rgba(0,216,255,0.04) !important; }
`;

function GStyles() {
  return <style dangerouslySetInnerHTML={{ __html: GCSS }} />;
}

/* ─── HELPERS ────────────────────────────────────────────────────────── */
const glass = (r = 16, extra = {}) => ({
  background: G.panel,
  border: `1px solid ${G.border}`,
  borderRadius: r,
  backdropFilter: "blur(20px) saturate(1.5)",
  WebkitBackdropFilter: "blur(20px) saturate(1.5)",
  ...extra,
});

const fieldStyle = {
  display: "block", width: "100%",
  padding: "11px 15px",
  background: "rgba(255,255,255,0.04)",
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: 11, fontSize: 14,
  color: G.text, marginBottom: 14,
  resize: "vertical",
};

/**
 * KEY FIX — compressImage
 * Draws the image onto a small canvas and exports as JPEG at low quality.
 * Output is always < ~60 KB so it fits in Express's default 100 KB JSON limit.
 */
function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = (ev) => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        // Scale down to max 400 × 300
        const MAX_W = 400, MAX_H = 300;
        let { width: w, height: h } = img;
        if (w > MAX_W) { h = Math.round(h * MAX_W / w); w = MAX_W; }
        if (h > MAX_H) { w = Math.round(w * MAX_H / h); h = MAX_H; }
        const canvas = document.createElement("canvas");
        canvas.width = w; canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        // quality 0.55 → roughly 20–50 KB for most photos
        resolve(canvas.toDataURL("image/jpeg", 0.55));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
}

/* ─── BACKGROUND ─────────────────────────────────────────────────────── */
function BG() {
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 0, pointerEvents: "none", overflow: "hidden" }}>
      {/* dot grid */}
      <div style={{ position: "absolute", inset: 0, backgroundImage: "radial-gradient(rgba(0,216,255,0.11) 1px, transparent 1px)", backgroundSize: "28px 28px", opacity: .38 }} />
      {/* color blobs */}
      <div style={{ position: "absolute", top: "-15%", right: "-5%",  width: 800, height: 800, borderRadius: "50%", background: "radial-gradient(circle, rgba(0,216,255,0.055) 0%, transparent 65%)" }} />
      <div style={{ position: "absolute", bottom: "-10%", left: "-5%", width: 700, height: 700, borderRadius: "50%", background: "radial-gradient(circle, rgba(244,114,182,0.045) 0%, transparent 65%)" }} />
      <div style={{ position: "absolute", top: "45%", left: "35%",    width: 500, height: 500, borderRadius: "50%", background: "radial-gradient(circle, rgba(251,191,36,0.03) 0%, transparent 65%)" }} />
      {/* scanlines */}
      <div style={{ position: "absolute", inset: 0, backgroundImage: "repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.045) 2px, rgba(0,0,0,0.045) 4px)" }} />
    </div>
  );
}

/* ─── TICKER ─────────────────────────────────────────────────────────── */
function Ticker({ items }) {
  const chunk = items.length ? items.join("   /   ") : "DEVMART   /   BUY · RENT · SELL   /   STUDENT PROJECTS";
  const full  = chunk + "   /   " + chunk;
  return (
    <div style={{ overflow: "hidden", borderTop: "1px solid rgba(0,216,255,0.1)", borderBottom: "1px solid rgba(0,216,255,0.1)", background: "rgba(0,216,255,0.04)", padding: "9px 0", whiteSpace: "nowrap" }}>
      <div className="ticker-track" style={{ display: "inline-flex" }}>
        {[full, full].map((t, i) => (
          <span key={i} style={{ display: "inline-block", paddingRight: 80, fontFamily: "'DM Mono', monospace", fontSize: 10, letterSpacing: "2.5px", color: G.cyan, textTransform: "uppercase" }}>{t}</span>
        ))}
      </div>
    </div>
  );
}

/* ─── AUTH ───────────────────────────────────────────────────────────── */
function AuthPage({ onLogin }) {
  const [mode, setMode]       = useState("login");
  const [form, setForm]       = useState({ name: "", email: "", password: "" });
  const [error, setError]     = useState("");
  const [loading, setLoading] = useState(false);

  const handle = e => setForm({ ...form, [e.target.name]: e.target.value });
  const onKey  = e => e.key === "Enter" && submit();

  const submit = async () => {
    setError(""); setLoading(true);
    try {
      const res = await axios.post(API + (mode === "login" ? "/login" : "/signup"), form);
      localStorage.setItem("token",    res.data.token);
      localStorage.setItem("userName", res.data.name);
      onLogin(res.data.name);
    } catch (e) { setError(e.response?.data?.error || "Something went wrong"); }
    setLoading(false);
  };

  return (
    <div style={{ minHeight: "100vh", background: G.bg, display: "flex", alignItems: "center", justifyContent: "center", padding: 24, position: "relative" }}>
      <GStyles /><BG />
      <div className="u" style={{ position: "relative", zIndex: 1, width: "100%", maxWidth: 420 }}>

        {/* Logo */}
        <div style={{ textAlign: "center", marginBottom: 44 }}>
          <div style={{ fontFamily: "'Bebas Neue', sans-serif", fontSize: 60, letterSpacing: "5px", lineHeight: 1 }}>
            DEV<span style={{ color: G.cyan }}>MART</span>
          </div>
          <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, color: G.dim, letterSpacing: "3px", marginTop: 8, textTransform: "uppercase" }}>
            Student Project Marketplace
          </div>
        </div>

        {/* Card */}
        <div className="glass" style={glass(22, { padding: "36px 30px" })}>
          {/* Tabs */}
          <div style={{ display: "flex", background: "rgba(255,255,255,0.03)", borderRadius: 13, padding: 4, marginBottom: 26, border: `1px solid ${G.border}` }}>
            {["login", "signup"].map(m => (
              <button key={m} onClick={() => { setMode(m); setError(""); }} className="btn"
                style={{ flex: 1, padding: "10px", border: "none", borderRadius: 10, fontSize: 13,
                  background: mode === m ? "rgba(0,216,255,0.12)" : "transparent",
                  color: mode === m ? G.cyan : G.sub, fontWeight: mode === m ? 600 : 400,
                  transition: "all .2s" }}>
                {m === "login" ? "Log in" : "Sign up"}
              </button>
            ))}
          </div>

          {mode === "signup" && (
            <input name="name" value={form.name} onChange={handle} onKeyDown={onKey}
              placeholder="Full name" className="inp" style={fieldStyle} />
          )}
          <input name="email" value={form.email} onChange={handle} onKeyDown={onKey}
            placeholder="Email" type="email" className="inp" style={fieldStyle} />
          <input name="password" value={form.password} onChange={handle} onKeyDown={onKey}
            placeholder="Password" type="password" className="inp"
            style={{ ...fieldStyle, marginBottom: error ? 12 : 22 }} />

          {error && (
            <div style={{ background: "rgba(248,113,113,0.09)", color: G.red, fontSize: 13, padding: "10px 14px", borderRadius: 10, marginBottom: 16, border: "1px solid rgba(248,113,113,0.18)" }}>
              {error}
            </div>
          )}

          <button onClick={submit} disabled={loading} className="btn"
            style={{ width: "100%", background: `linear-gradient(130deg, #0094bb, ${G.cyan})`, color: "#000", border: "none", borderRadius: 12, padding: 14, fontSize: 14, fontWeight: 700, letterSpacing: ".4px", opacity: loading ? .7 : 1 }}>
            {loading ? "Please wait…" : mode === "login" ? "LOG IN →" : "CREATE ACCOUNT →"}
          </button>
        </div>

        <p style={{ textAlign: "center", marginTop: 24, fontSize: 11, color: "rgba(255,255,255,0.07)", fontFamily: "'DM Mono',monospace" }}>© 2026 DEVMART</p>
      </div>
    </div>
  );
}

/* ─── NAVBAR ─────────────────────────────────────────────────────────── */
function Navbar({ userName, page, setPage, onLogout, unread = 0, cartItems = 0 }) {
  return (
    <nav className="glass" style={{ position: "sticky", top: 0, zIndex: 200, height: 58, padding: "0 36px", display: "flex", alignItems: "center", justifyContent: "space-between", background: "rgba(6,6,8,0.7)", backdropFilter: "blur(22px)", WebkitBackdropFilter: "blur(22px)", borderBottom: `1px solid ${G.border}` }}>
      <GStyles />
      <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 27, letterSpacing: "4px", cursor: "pointer", color: G.text }} onClick={() => setPage("market")}>
        DEV<span style={{ color: G.cyan }}>MART</span>
      </div>

      <div style={{ display: "flex", gap: 2 }}>
        {[["market","Browse"], ["sell","Sell / Rent"], ["messages","Messages"]].map(([p, label]) => (
          <button key={p} onClick={() => setPage(p)} className="npill btn"
            style={{ padding: "7px 17px", borderRadius: 9, border: "none", fontSize: 14, cursor: "pointer", position: "relative",
              background: page === p ? G.cyanDim : "transparent",
              color: page === p ? G.cyan : G.text, fontWeight: page === p ? 500 : 400 }}>
            {label}
            {p === "messages" && unread > 0 && (
              <span style={{ position: "absolute", top: 5, right: 6, width: 7, height: 7, borderRadius: "50%", background: G.green }} />
            )}
          </button>
        ))}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 15 }}>
        {/* cart button */}
        <button onClick={() => setPage("cart")} className="btn npill"
          style={{ padding: "7px 17px", borderRadius: 9, border: "none", fontSize: 14, cursor: "pointer", position: "relative",
            background: page === "cart" ? G.cyanDim : "transparent",
            color: page === "cart" ? G.cyan : G.text, fontWeight: page === "cart" ? 500 : 400 }}>
          🛒 CART
          {cartItems > 0 && (
            <span style={{ position: "absolute", top: -2, right: -8, background: G.green, color: "#000", width: 20, height: 20, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700 }}>
              {cartItems}
            </span>
          )}
        </button>

        <div style={{ width: 32, height: 32, borderRadius: "50%", background: `linear-gradient(135deg, ${G.cyan}, ${G.pink})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 700, color: "#000" }}>
          {userName?.[0]?.toUpperCase()}
        </div>
        <span style={{ fontSize: 14, color: G.text }}>{userName}</span>
        <button onClick={onLogout} className="btn"
          style={{ fontSize: 13, background: "transparent", color: G.text, border: `1px solid ${G.cyan}40`, borderRadius: 8, padding: "5px 13px" }}>
          Log out
        </button>
      </div>
    </nav>
  );
}

/* ─── PRODUCT CARD ───────────────────────────────────────────────────── */
function ProductCard({ p, onBuy, onRent, onChat, delay = 0 }) {
  const m = CAT[p.category] || CAT.Software;
  
  return (
    <div 
      className="card u glass"
      style={{ 
        ...glass(14), 
        overflow: "hidden", 
        display: "flex", 
        flexDirection: "column", 
        animationDelay: `${delay}ms`,
        height: "100%"
      }}>
      
      {/* image display - main focus */}
      <div style={{ position: "relative", height: 200, overflow: "hidden", background: "rgba(0,0,0,.3)" }}>
        {p.imageUrl ? (
          <img 
            src={p.imageUrl} 
            alt={p.name} 
            style={{ 
              width: "100%", 
              height: "100%", 
              objectFit: "cover"
            }} 
          />
        ) : (
          <div style={{ 
            width: "100%", 
            height: "100%",
            display: "flex", 
            alignItems: "center", 
            justifyContent: "center",
            background: `linear-gradient(135deg, ${m.dim}, transparent)`,
            fontSize: 80,
            color: m.color,
            opacity: 0.3
          }}>
            {m.symbol}
          </div>
        )}
        
        {/* category tag - top right */}
        <div style={{ 
          position: "absolute", 
          top: 10, 
          right: 10, 
          fontFamily: "'DM Mono',monospace", 
          fontSize: 8, 
          fontWeight: 700,
          color: "#fff", 
          background: m.color,
          padding: "6px 12px", 
          borderRadius: 6,
          letterSpacing: "1.5px"
        }}>
          {m.tag}
        </div>
      </div>

      {/* content section */}
      <div style={{ padding: "16px", flex: 1, display: "flex", flexDirection: "column" }}>
        
        {/* title */}
        <h3 style={{ 
          fontFamily: "'Bebas Neue',sans-serif", 
          fontSize: 18, 
          letterSpacing: "1px", 
          lineHeight: 1.3, 
          marginBottom: 8, 
          color: G.text
        }}>
          {p.name}
        </h3>

        {/* description */}
        <p style={{ 
          fontSize: 12, 
          color: G.sub, 
          lineHeight: 1.5, 
          flex: 1, 
          marginBottom: 12,
          display: "-webkit-box",
          WebkitLineClamp: 2,
          WebkitBoxOrient: "vertical",
          overflow: "hidden"
        }}>
          {p.description || "No description provided."}
        </p>

        {/* pricing - simple display */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 12 }}>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontFamily: "'DM Mono',monospace", fontSize: 9, color: G.dim, letterSpacing: "1px", marginBottom: 3 }}>BUY</div>
            <div style={{ fontSize: 17, fontWeight: 700, color: G.text }}>₹{p.buyPrice}</div>
          </div>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontFamily: "'DM Mono',monospace", fontSize: 9, color: G.dim, letterSpacing: "1px", marginBottom: 3 }}>RENT/DAY</div>
            <div style={{ fontSize: 17, fontWeight: 700, color: G.text }}>₹{p.rentPrice}</div>
          </div>
        </div>

        {/* buttons */}
        <div style={{ display: "flex", gap: 8, flexDirection: "column" }}>
          <div style={{ display: "flex", gap: 8 }}>
            <button 
              onClick={() => onBuy(p)} 
              className="btn"
              style={{ 
                flex: 1, 
                background: m.color, 
                color: "#000", 
                border: "none",
                borderRadius: 8, 
                padding: "9px", 
                fontSize: 12, 
                fontWeight: 700,
                fontFamily: "'DM Mono',monospace",
                letterSpacing: ".5px",
                opacity: 0.80
              }}>
              BUY
            </button>
            <button 
              onClick={() => onRent(p)} 
              className="btn"
              style={{ 
                flex: 1, 
                background: "rgba(255,255,255,0.05)", 
                color: G.sub, 
                border: `1px solid ${G.border}`, 
                borderRadius: 8, 
                padding: "9px", 
                fontSize: 12, 
                fontWeight: 700,
                fontFamily: "'DM Mono',monospace",
                letterSpacing: ".5px"
              }}>
              RENT
            </button>
          </div>
          {onChat && (
            <button 
              onClick={() => onChat(p)} 
              className="btn"
              style={{ 
                width: "100%",
                background: "rgba(255,255,255,0.08)", 
                color: "rgba(0, 217, 255, 0.77)", 
                border: `1px solid rgba(0,216,255,0.15)`, 
                borderRadius: 8, 
                padding: "9px", 
                fontSize: 12, 
                fontWeight: 700,
                fontFamily: "'DM Mono',monospace",
                letterSpacing: ".5px"
              }}>
              💬 CHAT
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ─── MODAL ──────────────────────────────────────────────────────────── */
function PurchaseModal({ modal, onClose, onAddToCart }) {
  const [days, setDays] = useState(1);
  if (!modal) return null;
  const m = CAT[modal.product.category] || CAT.Software;
  const isRent = modal.type === "rent";
  const total = isRent ? modal.product.rentPrice * days : modal.product.buyPrice;

  const handleAddToCart = () => {
    onAddToCart({
      ...modal.product,
      type: modal.type,
      days: isRent ? days : 1,
      total: total,
      id: modal.product._id + "-" + Date.now()
    });
    onClose();
  };

  return (
    <div className="ui" style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.72)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 300, padding: 16 }} onClick={onClose}>
      <div className="glass" style={{ ...glass(22, { width: "100%", maxWidth: 370, padding: "30px 26px" }) }} onClick={e => e.stopPropagation()}>
        <div style={{ height: 2, background: `linear-gradient(90deg, ${m.color}, transparent)`, borderRadius: 2, marginBottom: 22 }} />

        <div style={{ display: "flex", gap: 13, alignItems: "center", marginBottom: 22, paddingBottom: 18, borderBottom: `1px solid ${G.border}` }}>
          <div style={{ width: 46, height: 46, borderRadius: 12, background: m.dim, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, color: m.color }}>
            {m.symbol}
          </div>
          <div>
            <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 19, letterSpacing: "1px", color: G.text }}>{modal.product.name}</div>
            <div style={{ fontFamily: "'DM Mono',monospace", fontSize: 10, color: m.color, marginTop: 2, letterSpacing: "1.5px" }}>{m.tag}</div>
          </div>
        </div>

        {isRent && (
          <>
            <label style={{ fontSize: 12, color: G.sub, display: "block", marginBottom: 7 }}>Number of days</label>
            <input type="number" min="1" value={days} onChange={e => setDays(Math.max(1, +e.target.value))}
              className="inp" style={{ ...fieldStyle, fontSize: 18, fontWeight: 700, marginBottom: 16 }} />
          </>
        )}

        <div style={{ background: G.cyanDim, borderRadius: 11, padding: "14px 16px", marginBottom: 18, border: `1px solid ${G.cyanGlow}` }}>
          <div style={{ fontFamily: "'DM Mono',monospace", fontSize: 9, color: G.dim, letterSpacing: "1.5px", marginBottom: 5 }}>
            {isRent ? "TOTAL COST" : "TOTAL"}
          </div>
          <div style={{ fontSize: 28, fontWeight: 700, color: G.text }}>
            ₹{total}
            {isRent && <span style={{ fontSize: 13, fontWeight: 400, color: G.sub }}> for {days} day{days !== 1 ? "s" : ""}</span>}
          </div>
        </div>

        <button className="btn" onClick={handleAddToCart}
          style={{ width: "100%", background: `linear-gradient(130deg, #0092bb, ${G.cyan})`, color: "#000", border: "none", borderRadius: 11, padding: 13, fontSize: 14, fontWeight: 700, marginBottom: 8 }}>
          🛒 ADD TO CART →
        </button>
        <button onClick={onClose}
          style={{ width: "100%", background: "transparent", color: G.sub, border: `1px solid ${G.border}`, borderRadius: 11, padding: 11, fontSize: 13, cursor: "pointer" }}>
          Cancel
        </button>
      </div>
    </div>
  );
}

/* ─── SLIDER LISTINGS ───────────────────────────────────────────────────── */
function SliderListings({ filtered, setModal, setPage }) {
  const [sliderIndex, setSliderIndex] = useState(0);
  const ITEMS_PER_PAGE = 3;
  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  
  const visibleItems = filtered.slice(
    sliderIndex * ITEMS_PER_PAGE,
    (sliderIndex + 1) * ITEMS_PER_PAGE
  );
  
  const goNext = () => setSliderIndex(i => (i + 1) % totalPages);
  const goPrev = () => setSliderIndex(i => (i - 1 + totalPages) % totalPages);

  if (filtered.length === 0) {
    return (
      <div className="glass" style={glass(18, { padding: "60px", textAlign: "center" })}>
        <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 52, color: G.dim, letterSpacing: "5px", marginBottom: 10 }}>EMPTY</div>
        <p style={{ fontSize: 14, color: G.sub, marginBottom: 14 }}>No listings match your search.</p>
        <span style={{ color: G.cyan, cursor: "pointer", fontWeight: 600, fontSize: 14 }} onClick={() => setPage("sell")}>Be the first to sell →</span>
      </div>
    );
  }

  return (
    <div style={{ position: "relative" }}>
      {/* slider container */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginBottom: 20 }}>
        {visibleItems.map((p, i) => (
          <ProductCard 
            key={p._id} 
            p={p} 
            delay={i * 45}
            onBuy={pr => setModal({ product: pr, type: "buy" })}
            onRent={pr => setModal({ product: pr, type: "rent" })}
            onChat={pr => setPage("messages")}
          />
        ))}
      </div>

      {/* pagination controls */}
      {totalPages > 1 && (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 16 }}>
          <button 
            onClick={goPrev}
            className="btn"
            style={{
              background: "rgba(0,216,255,0.15)",
              color: G.cyan,
              border: `1px solid ${G.cyanGlow}`,
              borderRadius: 8,
              padding: "8px 16px",
              fontSize: 12,
              fontWeight: 700,
              fontFamily: "'DM Mono',monospace",
              letterSpacing: ".5px"
            }}>
            ← PREV
          </button>
          
          <div style={{ fontFamily: "'DM Mono',monospace", fontSize: 11, color: G.dim }}>
            {sliderIndex + 1} / {totalPages}
          </div>
          
          <button 
            onClick={goNext}
            className="btn"
            style={{
              background: "rgba(0,216,255,0.15)",
              color: G.cyan,
              border: `1px solid ${G.cyanGlow}`,
              borderRadius: 8,
              padding: "8px 16px",
              fontSize: 12,
              fontWeight: 700,
              fontFamily: "'DM Mono',monospace",
              letterSpacing: ".5px"
            }}>
            NEXT →
          </button>
        </div>
      )}
    </div>
  );
}

/* ─── MARKET PAGE ────────────────────────────────────────────────────── */
function MarketPage({ setPage, onAddToCart }) {
  const [products, setProducts] = useState([]);
  const [filter, setFilter]     = useState("All");
  const [search, setSearch]     = useState("");
  const [modal, setModal]       = useState(null);
  const resultsRef = useRef(null);

  useEffect(() => {
    axios.get(API + "/products").then(r => setProducts(r.data)).catch(() => {});
  }, []);

  const filtered = products.filter(p =>
    (filter === "All" || p.category === filter) &&
    p.name.toLowerCase().includes(search.toLowerCase())
  );
  const recommended = products.slice(0, 3);
  const tickerItems = products.length
    ? products.map(p => `${p.name}  ₹${p.buyPrice}`)
    : [];

  return (
    <div style={{ minHeight: "100vh", background: G.bg, position: "relative" }}>
      <GStyles /><BG />
      <div style={{ position: "relative", zIndex: 1 }}>

        {/* ── HERO ── */}
        <div style={{ maxWidth: 1280, margin: "0 auto", padding: "76px 52px 56px", position: "relative" }}>
          {/* giant ghost text */}
          <div style={{ position: "absolute", top: 16, right: 32, fontFamily: "'Bebas Neue',sans-serif", fontSize: "clamp(72px,11vw,170px)", color: "rgba(0,216,255,0.027)", letterSpacing: "10px", lineHeight: .9, userSelect: "none", pointerEvents: "none" }}>
            DEV<br />MART
          </div>

          <div className="u" style={{ fontFamily: "'DM Mono',monospace", fontSize: 10, color: "#b796db", letterSpacing: "3px", marginBottom: 18, textTransform: "uppercase" }}>
            ▸ BUY • RENT • SELL - STUDENT PROJECTS
          </div>
          <h1 className="u s1" style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: "clamp(50px,7.5vw,96px)", letterSpacing: "1px", lineHeight: .9, marginBottom: 22, color: G.text }}>
            BUILD IT.<br /><span style={{ color: G.cyan }}>SELL IT.</span><br />SHIP IT.
          </h1>
          <p className="u s2" style={{ fontSize: 15, color: G.sub, lineHeight: 1.8, maxWidth: 460, marginBottom: 38 }}>
            The peer-to-peer marketplace for student engineers — buy, rent &amp; sell software, hardware, and components.
          </p>

          {/* search */}
          <div className="u s3 glass" style={{ ...glass(13, { display: "flex", maxWidth: 540, overflow: "hidden", border: `1px solid ${G.cyan}`, animation: "glow 2s ease-in-out infinite" }) }}>
            <div style={{ padding: "0 15px", display: "flex", alignItems: "center", color: G.cyan, fontSize: 16 }}>⌕</div>
            <input value={search} onChange={e => setSearch(e.target.value)} onKeyDown={e => e.key === "Enter" && resultsRef.current?.scrollIntoView({ behavior: "smooth" })}
              placeholder="Search projects, tools, components…"
              style={{ flex: 1, background: "transparent", border: "none", outline: "none", padding: "13px 0", fontSize: 14, color: "#ffffff" }} />
            <div onClick={() => resultsRef.current?.scrollIntoView({ behavior: "smooth" })} style={{ background: G.cyan, color: "#000", padding: "13px 22px", fontSize: 10, fontWeight: 700, fontFamily: "'DM Mono',monospace", letterSpacing: "2px", cursor: "pointer" }}>
              SEARCH
            </div>
          </div>
        </div>

        {/* ── TICKER ── */}
        <Ticker items={tickerItems} />

        {/* ── STATS ── */}
        <div style={{ maxWidth: 1280, margin: "0 auto", padding: "44px 52px 0" }}>
          <div className="u s2" style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12, marginBottom: 52 }}>
            {[
              ["TOTAL LISTINGS", products.length,                                         G.cyan],
              ["SOFTWARE",       products.filter(p => p.category === "Software").length,  G.cyan],
              ["HARDWARE",       products.filter(p => p.category === "Hardware").length,  G.gold],
              ["COMPONENTS",     products.filter(p => p.category === "Component").length, G.pink],
            ].map(([lbl, val, clr]) => (
              <div key={lbl} className="glass card" style={glass(14, { padding: "18px 20px" })}>
                <div style={{ fontFamily: "'DM Mono',monospace", fontSize: 9, color: G.dim, letterSpacing: "1.5px", marginBottom: 8 }}>{lbl}</div>
                <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 44, color: clr, lineHeight: 1 }}>{val}</div>
              </div>
            ))}
          </div>
        </div>

        {/* ── RECOMMENDED ── */}
        {recommended.length > 0 && (
          <section style={{ maxWidth: 1280, margin: "0 auto 60px", padding: "0 52px" }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 14, marginBottom: 26 }}>
              <h2 style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 30, letterSpacing: "2px", color: G.text }}>RECOMMENDED</h2>
              <span style={{ fontFamily: "'DM Mono',monospace", fontSize: 10, color: G.cyan, letterSpacing: "2px", opacity: .65 }}>//&nbsp;FEATURED</span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(290px,1fr))", gap: 16 }}>
              {recommended.map((p, i) => (
                <ProductCard key={p._id} p={p} delay={i * 70}
                  onBuy={pr => setModal({ product: pr, type: "buy" })}
                  onRent={pr => setModal({ product: pr, type: "rent" })}
                  onChat={() => setPage("messages")} />
              ))}
            </div>
          </section>
        )}

        {/* ── ALL LISTINGS ── */}
        <section ref={resultsRef} style={{ maxWidth: 1280, margin: "0 auto", padding: "0 52px 80px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 26, flexWrap: "wrap" }}>
            <h2 style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 30, letterSpacing: "2px", color: G.text, marginRight: 4 }}>ALL LISTINGS</h2>
            {["All", "Software", "Hardware", "Component"].map(cat => (
              <button key={cat} onClick={() => setFilter(cat)} className="pill btn"
                style={{ padding: "5px 15px", borderRadius: 99, border: `1px solid ${filter === cat ? G.cyan + "55" : G.border}`, fontSize: 12, cursor: "pointer", background: filter === cat ? G.cyanDim : "transparent", color: filter === cat ? G.cyan : G.sub, fontWeight: filter === cat ? 600 : 400 }}>
                {cat}
              </button>
            ))}
            <span style={{ marginLeft: "auto", fontFamily: "'DM Mono',monospace", fontSize: 11, color: G.dim }}>{filtered.length} result{filtered.length !== 1 ? "s" : ""}</span>
            <button onClick={() => setPage("sell")} className="btn"
              style={{ background: G.cyanDim, color: G.cyan, border: `1px solid ${G.cyanGlow}`, borderRadius: 9, padding: "8px 18px", fontSize: 13, fontWeight: 600 }}>
              + List project
            </button>
          </div>

          <SliderListings filtered={filtered} setModal={setModal} setPage={setPage} />
        </section>

        {/* footer */}
        <div style={{ borderTop: `1px solid ${G.border}`, padding: "22px 52px", display: "flex", justifyContent: "space-between", alignItems: "center", background: "rgba(0,0,0,.25)" }}>
          <span style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 17, letterSpacing: "4px" }}>DEV<span style={{ color: G.cyan }}>MART</span></span>
          <span style={{ fontFamily: "'DM Mono',monospace", fontSize: 10, color: "rgba(255,255,255,.07)", letterSpacing: "1.5px" }}>© 2026 DEVMART — STUDENT MARKETPLACE</span>
        </div>
      </div>

      <PurchaseModal modal={modal} onClose={() => setModal(null)} onAddToCart={onAddToCart} />
    </div>
  );
}

/* ─── SELL PAGE ──────────────────────────────────────────────────────── */
function SellPage() {
  const [form, setForm]         = useState({ name: "", category: "Software", buyPrice: "", rentPrice: "", description: "" });
  const [products, setProducts] = useState([]);
  const [success, setSuccess]   = useState(false);
  const [preview, setPreview]   = useState(null);   // compressed base64
  const [dragging, setDragging] = useState(false);
  const [working, setWorking]   = useState(false);
  const [imgError, setImgError] = useState("");
  const fileRef = useRef();

  const reload = () => axios.get(API + "/products").then(r => setProducts(r.data)).catch(() => {});
  useEffect(() => { reload(); }, []);

  const handle = e => setForm({ ...form, [e.target.name]: e.target.value });

  /* ── IMAGE: compress via canvas so it fits in Express's JSON body ── */
  const handleFile = useCallback(async (file) => {
    if (!file) return;
    setImgError("");
    if (!file.type.startsWith("image/")) { setImgError("Please select an image file."); return; }
    if (file.size > 10 * 1024 * 1024)   { setImgError("File must be under 10 MB.");    return; }
    try {
      const compressed = await compressImage(file);  // ← canvas resize + JPEG @ 0.55
      setPreview(compressed);
    } catch {
      setImgError("Could not read image. Try a different file.");
    }
  }, []);

  /* ── SUBMIT: always sends valid JSON; imageUrl is always a string ── */
  const submit = async () => {
    if (!form.name.trim()) { alert("Project name is required.");  return; }
    if (!form.buyPrice)    { alert("Buy price is required.");      return; }
    setWorking(true);
    try {
      await axios.post(
        API + "/add-product",
        {
          name:        form.name.trim(),
          category:    form.category,
          buyPrice:    Number(form.buyPrice),
          rentPrice:   Number(form.rentPrice) || 0,
          description: form.description.trim(),
          imageUrl:    preview || "",   // compressed base64 or empty string — never undefined/null
        },
        { headers: { "Content-Type": "application/json" } }
      );
      setForm({ name: "", category: "Software", buyPrice: "", rentPrice: "", description: "" });
      setPreview(null);
      setImgError("");
      setSuccess(true);
      reload();
      setTimeout(() => setSuccess(false), 3500);
    } catch (e) {
      alert(e.response?.data?.error || "Failed to publish. Check your server is running.");
    }
    setWorking(false);
  };

  const remove = id => axios.delete(`${API}/delete-product/${id}`).then(reload).catch(() => {});
  const meta   = cat => CAT[cat] || CAT.Software;

  return (
    <div style={{ minHeight: "100vh", background: G.bg, position: "relative" }}>
      <GStyles /><BG />
      <div style={{ position: "relative", zIndex: 1, maxWidth: 860, margin: "0 auto", padding: "54px 32px 80px" }}>

        {/* Header */}
        <div className="u" style={{ marginBottom: 42 }}>
          <div style={{ fontFamily: "'DM Mono',monospace", fontSize: 10, color: G.cyan, letterSpacing: "3px", marginBottom: 14, textTransform: "uppercase" }}>▸ List a project</div>
          <h1 style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 50, letterSpacing: "2px", lineHeight: .92, marginBottom: 10, color: G.text }}>
            SELL OR RENT<br /><span style={{ color: G.cyan }}>YOUR WORK</span>
          </h1>
          <p style={{ fontSize: 14, color: G.sub, lineHeight: 1.75 }}>Listings go live immediately after you publish.</p>
        </div>

        {success && (
          <div className="u" style={{ background: G.greenDim, color: G.green, padding: "13px 17px", borderRadius: 11, marginBottom: 26, fontSize: 14, fontWeight: 500, border: "1px solid rgba(52,211,153,.2)" }}>
            ✓ Listing published successfully!
          </div>
        )}

        {/* Form */}
        <div className="glass u" style={glass(20, { padding: 30, marginBottom: 46 })}>

          {/* ── Image upload zone ── */}
          <div style={{ marginBottom: 22 }}>
            <label style={{ fontFamily: "'DM Mono',monospace", fontSize: 10, color: G.sub, letterSpacing: "1.2px", display: "block", marginBottom: 10 }}>
              PROJECT IMAGE&nbsp;<span style={{ color: G.dim }}>(OPTIONAL)</span>
            </label>

            <div
              className="drop"
              onDragOver={e  => { e.preventDefault(); setDragging(true);  }}
              onDragLeave={() => setDragging(false)}
              onDrop={e => { e.preventDefault(); setDragging(false); handleFile(e.dataTransfer.files[0]); }}
              onClick={() => fileRef.current?.click()}
              style={{
                border: `2px dashed ${dragging ? G.cyan : "rgba(255,255,255,.1)"}`,
                borderRadius: 13, cursor: "pointer", textAlign: "center",
                background: dragging ? G.cyanDim : "transparent",
                overflow: "hidden", padding: preview ? 0 : "28px 20px",
              }}>
              {preview ? (
                <>
                  <img src={preview} alt="preview"
                    style={{ display: "block", width: "100%", height: 170, objectFit: "cover", opacity: .84 }} />
                  <div style={{ padding: "10px 0 14px", fontSize: 12, color: G.sub }}>
                    Click or drag to replace image
                  </div>
                </>
              ) : (
                <>
                  <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 28, color: G.dim, letterSpacing: "2px", marginBottom: 6 }}>DRAG &amp; DROP</div>
                  <div style={{ fontSize: 13, color: G.sub, marginBottom: 4 }}>or click to browse</div>
                  <div style={{ fontFamily: "'DM Mono',monospace", fontSize: 10, color: G.dim, letterSpacing: "1px" }}>PNG · JPG · WEBP — max 10 MB · auto-compressed</div>
                </>
              )}
              <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }}
                onChange={e => { if (e.target.files[0]) handleFile(e.target.files[0]); e.target.value = ""; }} />
            </div>

            {imgError && (
              <div style={{ marginTop: 8, fontSize: 12, color: G.red }}>{imgError}</div>
            )}
            {preview && (
              <button onClick={e => { e.stopPropagation(); setPreview(null); }} className="btn"
                style={{ marginTop: 8, fontSize: 12, background: "transparent", color: G.red, border: `1px solid rgba(248,113,113,.2)`, borderRadius: 7, padding: "5px 12px", cursor: "pointer" }}>
                Remove image
              </button>
            )}
          </div>

          {/* Form fields */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <div style={{ gridColumn: "1/-1" }}>
              <label style={{ fontFamily: "'DM Mono',monospace", fontSize: 10, color: G.sub, letterSpacing: "1.2px", display: "block", marginBottom: 8 }}>PROJECT NAME</label>
              <input name="name" value={form.name} onChange={handle} placeholder="e.g. Library Management System" className="inp" style={fieldStyle} />
            </div>
            <div>
              <label style={{ fontFamily: "'DM Mono',monospace", fontSize: 10, color: G.sub, letterSpacing: "1.2px", display: "block", marginBottom: 8 }}>CATEGORY</label>
              <select name="category" value={form.category} onChange={handle} className="inp" style={{ ...fieldStyle, background: "rgba(255,255,255,.05)" }}>
                <option>Software</option>
                <option>Hardware</option>
                <option>Component</option>
              </select>
            </div>
            <div>
              <label style={{ fontFamily: "'DM Mono',monospace", fontSize: 10, color: G.sub, letterSpacing: "1.2px", display: "block", marginBottom: 8 }}>BUY PRICE (₹)</label>
              <input name="buyPrice" value={form.buyPrice} onChange={handle} placeholder="500" type="number" min="0" className="inp" style={fieldStyle} />
            </div>
            <div style={{ gridColumn: "1/-1" }}>
              <label style={{ fontFamily: "'DM Mono',monospace", fontSize: 10, color: G.sub, letterSpacing: "1.2px", display: "block", marginBottom: 8 }}>RENT PRICE PER DAY (₹)</label>
              <input name="rentPrice" value={form.rentPrice} onChange={handle} placeholder="150" type="number" min="0" className="inp" style={fieldStyle} />
            </div>
            <div style={{ gridColumn: "1/-1" }}>
              <label style={{ fontFamily: "'DM Mono',monospace", fontSize: 10, color: G.sub, letterSpacing: "1.2px", display: "block", marginBottom: 8 }}>DESCRIPTION</label>
              <textarea name="description" value={form.description} onChange={handle}
                placeholder="Describe your project — tech stack, features, what it does…"
                className="inp" style={{ ...fieldStyle, minHeight: 86 }} />
            </div>
          </div>

          <button onClick={submit} disabled={working} className="btn"
            style={{ background: G.cyanDim, color: G.cyan, border: `1px solid ${G.cyanGlow}`, borderRadius: 11, padding: "12px 26px", fontSize: 13, fontWeight: 700, fontFamily: "'DM Mono',monospace", letterSpacing: "1.5px", marginTop: 6, opacity: working ? .65 : 1 }}>
            {working ? "PUBLISHING…" : "PUBLISH LISTING →"}
          </button>
        </div>

        {/* Listings table */}
        <h2 style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 28, letterSpacing: "2px", color: G.text, marginBottom: 18 }}>
          ALL LISTINGS&nbsp;
          <span style={{ fontFamily: "'DM Mono',monospace", fontSize: 13, color: G.dim, letterSpacing: "1px", fontWeight: 400 }}>// {products.length}</span>
        </h2>

        {products.length === 0 ? (
          <div className="glass" style={glass(15, { padding: "38px", textAlign: "center" })}>
            <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 36, color: G.dim, letterSpacing: "4px" }}>EMPTY</div>
            <p style={{ fontSize: 13, color: G.sub, marginTop: 8 }}>No listings yet — publish your first one above.</p>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
            {products.map((p, i) => {
              const m = meta(p.category);
              return (
                <div key={p._id} className="glass card u"
                  style={{ ...glass(13, { padding: "13px 17px" }), display: "flex", alignItems: "center", gap: 13, animationDelay: `${i * 30}ms` }}>
                  {p.imageUrl
                    ? <img src={p.imageUrl} alt="" style={{ width: 46, height: 46, borderRadius: 9, objectFit: "cover", flexShrink: 0, border: `1px solid ${G.border}` }} />
                    : <div style={{ width: 46, height: 46, borderRadius: 9, background: m.dim, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, color: m.color, flexShrink: 0 }}>{m.symbol}</div>
                  }
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 15, letterSpacing: ".8px", color: G.text, marginBottom: 2 }}>{p.name}</div>
                    <div style={{ fontFamily: "'DM Mono',monospace", fontSize: 10, color: G.dim }}>
                      {p.category} · BUY ₹{p.buyPrice} · RENT ₹{p.rentPrice}/day
                    </div>
                  </div>
                  <span style={{ fontFamily: "'DM Mono',monospace", fontSize: 8, color: m.color, background: m.dim, border: `1px solid ${m.color}28`, padding: "3px 9px", borderRadius: 5, letterSpacing: "1.5px", flexShrink: 0 }}>
                    {m.tag}
                  </span>
                  <button onClick={() => remove(p._id)} className="btn"
                    style={{ background: "transparent", color: "rgba(248,113,113,.55)", border: "1px solid rgba(248,113,113,.18)", borderRadius: 7, padding: "5px 13px", fontSize: 12, flexShrink: 0 }}>
                    Remove
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── MESSAGES PAGE ──────────────────────────────────────────────────── */
const SEED_THREADS = [
  { id: 1, user: "Arjun K",  ini: "AK", preview: "Is the Arduino kit still available?", time: "2m",  unread: true,  color: G.cyan },
  { id: 2, user: "Priya M",  ini: "PM", preview: "Can I rent it for 3 days?",           time: "14m", unread: true,  color: G.pink },
  { id: 3, user: "Rahul S",  ini: "RS", preview: "Thanks! I'll take it.",                time: "1h",  unread: false, color: G.green },
  { id: 4, user: "Divya N",  ini: "DN", preview: "Does this work on Raspberry Pi?",      time: "3h",  unread: false, color: G.gold },
];
const SEED_MSGS = {
  1: [{ from: "them", text: "Hey! Is the Arduino kit still available?", ts: "10:22" }, { from: "me", text: "Yes it is! Buy or rent?", ts: "10:23" }, { from: "them", text: "Probably rent. What's the minimum period?", ts: "10:25" }],
  2: [{ from: "them", text: "Hi! Can I rent it for 3 days?", ts: "09:48" }, { from: "me", text: "Of course! That's ₹450 total.", ts: "09:51" }],
  3: [{ from: "them", text: "Thanks! Can we meet tomorrow?", ts: "Yesterday" }, { from: "me", text: "12pm at the library?", ts: "Yesterday" }, { from: "them", text: "Perfect!", ts: "Yesterday" }],
  4: [{ from: "them", text: "Does this work on Raspberry Pi 4?", ts: "08:10" }, { from: "me", text: "Yes, fully compatible!", ts: "08:16" }],
};
/* ─── CART PAGE ──────────────────────────────────────────────────────── */
function CartPage({ cart, setCart, setPage }) {
  const removeItem = (id) => setCart(cart.filter(item => item.id !== id));
  const updateDays = (id, days) => {
    setCart(cart.map(item => {
      if (item.id === id && item.type === "rent") {
        const newTotal = item.rentPrice * days;
        return { ...item, days, total: newTotal };
      }
      return item;
    }));
  };

  const totalBill = cart.reduce((sum, item) => sum + item.total, 0);

  return (
    <div style={{ minHeight: "calc(100vh - 58px)", background: G.bg, position: "relative" }}>
      <GStyles /><BG />
      <div style={{ position: "relative", zIndex: 1, maxWidth: 1000, margin: "0 auto", padding: "54px 32px 80px" }}>

        {/* Header */}
        <div className="u" style={{ marginBottom: 42 }}>
          <div style={{ fontFamily: "'DM Mono',monospace", fontSize: 10, color: G.cyan, letterSpacing: "3px", marginBottom: 14, textTransform: "uppercase" }}>▸ Shopping Cart</div>
          <h1 style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 50, letterSpacing: "2px", lineHeight: .92, marginBottom: 10, color: G.text }}>
            YOUR<br /><span style={{ color: G.cyan }}>CART</span>
          </h1>
        </div>

        {cart.length === 0 ? (
          <div className="glass u" style={glass(18, { padding: "60px", textAlign: "center" })}>
            <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 52, color: G.dim, letterSpacing: "5px", marginBottom: 10 }}>EMPTY</div>
            <p style={{ fontSize: 14, color: G.sub, marginBottom: 14 }}>Your cart is empty.</p>
            <span style={{ color: G.cyan, cursor: "pointer", fontWeight: 600, fontSize: 14 }} onClick={() => setPage("market")}>Start shopping →</span>
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 320px", gap: 24 }}>
            {/* cart items */}
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {cart.map((item, idx) => {
                const m = CAT[item.category] || CAT.Software;
                return (
                  <div key={item.id} className="glass u" style={{ ...glass(13, { padding: "18px" }), display: "flex", gap: 16, alignItems: "flex-start", animationDelay: `${idx * 30}ms` }}>
                    {item.imageUrl ? (
                      <img src={item.imageUrl} alt="" style={{ width: 80, height: 80, borderRadius: 10, objectFit: "cover", flexShrink: 0 }} />
                    ) : (
                      <div style={{ width: 80, height: 80, borderRadius: 10, background: m.dim, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 36, color: m.color, flexShrink: 0 }}>{m.symbol}</div>
                    )}
                    
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 16, letterSpacing: ".8px", color: G.text, marginBottom: 4 }}>{item.name}</div>
                      <div style={{ fontFamily: "'DM Mono',monospace", fontSize: 11, color: G.dim, marginBottom: 10 }}>
                        {item.category} · {item.type === "rent" ? "RENTAL" : "BUY"}
                      </div>
                      
                      {item.type === "rent" && (
                        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                          <label style={{ fontSize: 11, color: G.sub }}>Days:</label>
                          <input type="number" min="1" value={item.days} onChange={e => updateDays(item.id, Math.max(1, +e.target.value))}
                            style={{ width: 50, padding: "5px 8px", background: "rgba(255,255,255,0.04)", border: `1px solid ${G.border}`, borderRadius: 6, color: G.text, fontSize: 11, fontFamily: "'DM Mono',monospace" }} />
                        </div>
                      )}
                      
                      <div style={{ fontSize: 14, fontWeight: 700, color: G.text }}>₹{item.total}</div>
                    </div>
                    
                    <button onClick={() => removeItem(item.id)} className="btn"
                      style={{ background: "transparent", color: G.red, border: `1px solid rgba(248,113,113,.2)`, borderRadius: 7, padding: "6px 12px", fontSize: 12, flexShrink: 0 }}>
                      Remove
                    </button>
                  </div>
                );
              })}
            </div>

            {/* summary sidebar */}
            <div>
              <div className="glass u" style={glass(14, { padding: "20px", position: "sticky", top: 100 })}>
                <h3 style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 18, letterSpacing: "1px", color: G.text, marginBottom: 18 }}>SUMMARY</h3>
                
                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontFamily: "'DM Mono',monospace", fontSize: 10, color: G.dim, letterSpacing: "1px", marginBottom: 4 }}>ITEMS</div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: G.text }}>{cart.length}</div>
                </div>

                <div style={{ borderTop: `1px solid ${G.border}`, paddingTop: 16, marginBottom: 16 }}>
                  <div style={{ fontFamily: "'DM Mono',monospace", fontSize: 10, color: G.dim, letterSpacing: "1px", marginBottom: 8 }}>TOTAL BILL</div>
                  <div style={{ fontSize: 32, fontWeight: 800, color: G.cyan, marginBottom: 4 }}>₹{totalBill}</div>
                </div>

                <button onClick={() => alert("Proceeding to checkout...")} className="btn"
                  style={{ width: "100%", background: `linear-gradient(130deg, #0092bb, ${G.cyan})`, color: "#000", border: "none", borderRadius: 10, padding: 12, fontSize: 13, fontWeight: 700, fontFamily: "'DM Mono',monospace", letterSpacing: ".5px", marginBottom: 8 }}>
                  CHECKOUT →
                </button>
                
                <button onClick={() => setPage("market")} className="btn"
                  style={{ width: "100%", background: "transparent", color: G.sub, border: `1px solid ${G.border}`, borderRadius: 10, padding: 12, fontSize: 13, fontWeight: 700 }}>
                  Continue Shopping
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function MessagesPage() {
  const [threads, setThreads] = useState(SEED_THREADS);
  const [msgs, setMsgs]       = useState(SEED_MSGS);
  const [sel, setSel]         = useState(null);
  const [input, setInput]     = useState("");
  const bottomRef = useRef();

  const open = id => { setSel(id); setThreads(t => t.map(x => x.id === id ? { ...x, unread: false } : x)); };
  const send = () => {
    if (!input.trim() || !sel) return;
    const ts = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    setMsgs(m => ({ ...m, [sel]: [...(m[sel] || []), { from: "me", text: input.trim(), ts }] }));
    setThreads(t => t.map(x => x.id === sel ? { ...x, preview: input.trim(), time: "now" } : x));
    setInput("");
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 40);
  };
  const active = threads.find(t => t.id === sel);

  return (
    <div style={{ height: "calc(100vh - 58px)", background: G.bg, display: "flex", position: "relative", overflow: "hidden" }}>
      <GStyles /><BG />

      {/* sidebar */}
      <div style={{ width: 280, flexShrink: 0, borderRight: `1px solid ${G.border}`, display: "flex", flexDirection: "column", background: "rgba(6,6,8,.7)", backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)", zIndex: 1 }}>
        <div style={{ padding: "22px 16px 12px", borderBottom: `1px solid ${G.border}` }}>
          <h2 style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 22, letterSpacing: "3px", color: G.text, marginBottom: 13 }}>MESSAGES</h2>
          <input placeholder="Search…" className="inp" style={{ ...fieldStyle, marginBottom: 0, fontSize: 13, padding: "9px 13px" }} />
        </div>
        <div style={{ flex: 1, overflowY: "auto", padding: "8px 8px" }}>
          {threads.map(t => (
            <div key={t.id} onClick={() => open(t.id)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 10px", borderRadius: 10, cursor: "pointer", marginBottom: 2, transition: "all .15s", background: sel === t.id ? `${t.color}0e` : "transparent", border: `1px solid ${sel === t.id ? t.color + "25" : "transparent"}` }}>
              <div style={{ width: 37, height: 37, borderRadius: "50%", background: `${t.color}18`, border: `1px solid ${t.color}40`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, color: t.color, flexShrink: 0, fontFamily: "'DM Mono',monospace" }}>{t.ini}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 2 }}>
                  <span style={{ fontSize: 13, fontWeight: t.unread ? 700 : 500, color: G.text }}>{t.user}</span>
                  <span style={{ fontFamily: "'DM Mono',monospace", fontSize: 9, color: G.dim }}>{t.time}</span>
                </div>
                <div style={{ fontSize: 12, color: t.unread ? G.sub : G.dim, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.preview}</div>
              </div>
              {t.unread && <div style={{ width: 7, height: 7, borderRadius: "50%", background: G.green, flexShrink: 0 }} />}
            </div>
          ))}
        </div>
      </div>

      {/* chat panel */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", zIndex: 1 }}>
        {!sel ? (
          <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 14 }}>
            <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 46, color: G.dim, letterSpacing: "5px" }}>SELECT A CHAT</div>
            <div style={{ fontFamily: "'DM Mono',monospace", fontSize: 11, color: G.dim, letterSpacing: "2px" }}>// choose from the sidebar</div>
          </div>
        ) : (
          <>
            {/* header */}
            <div style={{ padding: "13px 22px", display: "flex", alignItems: "center", gap: 12, borderBottom: `1px solid ${G.border}`, background: "rgba(6,6,8,.55)", backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)" }}>
              <div style={{ width: 34, height: 34, borderRadius: "50%", background: `${active.color}18`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, color: active.color, fontFamily: "'DM Mono',monospace" }}>{active.ini}</div>
              <div>
                <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 15, letterSpacing: "1px", color: G.text }}>{active.user}</div>
                <div style={{ fontFamily: "'DM Mono',monospace", fontSize: 9, color: G.green, letterSpacing: "1px" }}>● ONLINE</div>
              </div>
            </div>

            {/* messages */}
            <div style={{ flex: 1, overflowY: "auto", padding: "22px 26px", display: "flex", flexDirection: "column", gap: 9 }}>
              {(msgs[sel] || []).map((msg, i) => (
                <div key={i} className="bub" style={{ display: "flex", justifyContent: msg.from === "me" ? "flex-end" : "flex-start", animationDelay: `${i * 22}ms` }}>
                  <div style={{ maxWidth: "66%", padding: "10px 15px", fontSize: 14, lineHeight: 1.55, color: G.text, borderRadius: msg.from === "me" ? "15px 15px 4px 15px" : "15px 15px 15px 4px", background: msg.from === "me" ? "rgba(0,216,255,0.13)" : "rgba(255,255,255,0.055)", border: msg.from === "me" ? `1px solid ${G.cyanGlow}` : `1px solid ${G.border}` }}>
                    {msg.text}
                    <div style={{ fontFamily: "'DM Mono',monospace", fontSize: 9, color: G.dim, marginTop: 4, textAlign: "right" }}>{msg.ts}</div>
                  </div>
                </div>
              ))}
              <div ref={bottomRef} />
            </div>

            {/* input */}
            <div style={{ padding: "13px 22px", borderTop: `1px solid ${G.border}`, display: "flex", gap: 9, background: "rgba(0,0,0,.28)" }}>
              <input value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === "Enter" && send()}
                placeholder="Type a message…" className="inp"
                style={{ ...fieldStyle, marginBottom: 0, flex: 1, borderRadius: 11, padding: "11px 15px" }} />
              <button onClick={send} className="btn"
                style={{ background: G.cyanDim, color: G.cyan, border: `1px solid ${G.cyanGlow}`, borderRadius: 11, padding: "11px 20px", fontSize: 13, fontWeight: 700, fontFamily: "'DM Mono',monospace", letterSpacing: "1px", flexShrink: 0 }}>
                SEND →
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ─── ROOT ───────────────────────────────────────────────────────────── */
export default function App() {
  const [userName, setUserName] = useState(() => localStorage.getItem("userName"));
  const [page, setPage]         = useState("market");
  const [cart, setCart]         = useState([]);

  const login  = name => setUserName(name);
  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("userName");
    setUserName(null);
    setPage("market");
  };

  if (!userName) return <AuthPage onLogin={login} />;

  return (
    <div style={{ minHeight: "100vh", background: G.bg }}>
      <Navbar userName={userName} page={page} setPage={setPage} onLogout={logout} unread={2} cartItems={cart.length} />
      {page === "market"   && <MarketPage setPage={setPage} onAddToCart={item => setCart([...cart, item])} />}
      {page === "sell"     && <SellPage />}
      {page === "messages" && <MessagesPage />}
      {page === "cart"     && <CartPage cart={cart} setCart={setCart} setPage={setPage} />}
    </div>
  );
}