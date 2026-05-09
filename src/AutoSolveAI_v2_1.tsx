import { useState, useEffect, useRef } from "react";

const PAYMENT_LINK = "https://razorpay.me/@forahouse";
const FREE_LIMIT = 3;

const CATEGORIES = [
  { id:1, name:"Business & Legal",       icon:"⚖️", base:299, color:"#534AB7", bg:"#EEEDFE", desc:"Plans, contracts, GST, registration" },
  { id:2, name:"Tech & Software",         icon:"💻", base:199, color:"#185FA5", bg:"#E6F1FB", desc:"Code, apps, tutorials, templates" },
  { id:3, name:"Finance & Investment",    icon:"📈", base:249, color:"#854F0B", bg:"#FAEEDA", desc:"Budgets, tax, investment, loans" },
  { id:4, name:"Health & Wellness",       icon:"🌿", base:149, color:"#0F6E56", bg:"#E1F5EE", desc:"Diet, fitness, mental health guides" },
  { id:5, name:"Education & Career",      icon:"🎓", base:179, color:"#3B6D11", bg:"#EAF3DE", desc:"Resumes, study guides, cover letters" },
  { id:6, name:"Creative & Content",      icon:"✍️",  base:199, color:"#993556", bg:"#FBEAF0", desc:"Blogs, social media, scripts, copy" },
  { id:7, name:"Home & Lifestyle",        icon:"🏠", base:129, color:"#5F5E5A", bg:"#F1EFE8", desc:"Renovation, travel, recipes, décor" },
  { id:8, name:"Govt & Compliance",       icon:"🏛️", base: 99, color:"#993C1D", bg:"#FAECE7", desc:"RTI, Aadhaar, PAN, scheme help" },
  { id:9, name:"Image & Video Creation",  icon:"🎨", base:349, color:"#7B2FBE", bg:"#F5EFFE", desc:"AI images, thumbnails, video scripts, reels" },
];

const PLATFORMS = [
  { name:"Reddit",         icon:"🔴", color:"#FF4500", bg:"#FFF1EC", handle:"r/[topic] Bot",         how:"Monitors posts & comments in problem-focused subreddits, auto-replies with a free solution summary + upgrade link" },
  { name:"Quora",          icon:"🔵", color:"#A82400", bg:"#FEF2F0", handle:"Quora Answer Bot",       how:"Detects unanswered or trending questions, posts an AI-generated answer with a link for the full guide" },
  { name:"Twitter / X",    icon:"🐦", color:"#1DA1F2", bg:"#E8F5FD", handle:"@AutoSolveAI",           how:"Monitors hashtags like #help #howto #india, replies with a one-line answer + solution link" },
  { name:"LinkedIn",       icon:"💼", color:"#0077B5", bg:"#E8F4FB", handle:"LinkedIn Page + Bot",    how:"Comments on posts in professional groups with a short answer + 'Get full solution' link" },
  { name:"WhatsApp",       icon:"💬", color:"#25D366", bg:"#E9FBF0", handle:"WA Business Bot",        how:"Active in WhatsApp communities. User sends any problem → bot classifies → sends free answer or payment link" },
  { name:"Telegram",       icon:"✈️", color:"#2CA5E0", bg:"#E5F5FD", handle:"@AutoSolveBot",          how:"Listens in groups for trigger words (help/how/what). DMs solution preview + payment link instantly" },
  { name:"Facebook",       icon:"👍", color:"#1877F2", bg:"#EBF3FE", handle:"FB Groups Bot",          how:"Page bot scans group posts for questions, comments with a helpful reply + solution link" },
  { name:"Discord",        icon:"🎮", color:"#5865F2", bg:"#EEEFFE", handle:"Bot — /solve command",   how:"Slash command /solve [your problem] in any server triggers an AI solution + payment link in DM" },
  { name:"Stack Overflow", icon:"🔧", color:"#F48024", bg:"#FEF3E8", handle:"SO Answer Bot",          how:"Scans unanswered questions, posts a useful answer + links to the premium full guide" },
  { name:"YouTube",        icon:"▶️", color:"#FF0000", bg:"#FFF0F0", handle:"Comments Bot",            how:"Replies to 'how to' comment threads under relevant videos with a solution preview + link" },
  { name:"Instagram",      icon:"📸", color:"#C13584", bg:"#FCF0F7", handle:"DM + Comments Bot",      how:"Responds to story replies and 'how do I' comments with a short answer + link in bio" },
  { name:"Pinterest",      icon:"📌", color:"#E60023", bg:"#FEF0F0", handle:"Pin auto-replies",        how:"Creates solution pins for trending search topics, each linking to a paid full guide" },
];

function calcPrice(catId, complexity, demand, useCount) {
  if (useCount < FREE_LIMIT) return 0;
  const cat = CATEGORIES.find(c => c.id === catId);
  if (!cat) return 99;
  let raw = Math.max(99, cat.base * ((complexity || 3) / 3) * (demand || 1.0));
  raw = Math.min(2999, raw);
  const snaps = [];
  for (let i = 99; i <= 2999; i += 100) snaps.push(i);
  for (let i = 149; i <= 2999; i += 50) snaps.push(i);
  snaps.sort((a, b) => a - b);
  return snaps.reduce((p, c) => Math.abs(c - raw) < Math.abs(p - raw) ? c : p);
}

async function getUseCount() {
  try { const r = await window.storage.get('uc'); return r ? parseInt(r.value) || 0 : 0; } catch { return 0; }
}
async function incUseCount() {
  try {
    const r = await window.storage.get('uc');
    const n = (r ? parseInt(r.value) || 0 : 0) + 1;
    await window.storage.set('uc', String(n)); return n;
  } catch { return 1; }
}

async function classifyQuery(query) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514", max_tokens: 600,
      messages: [{ role: "user", content: `Classify this query for an Indian AI solutions platform: "${query}"
Category options: 1=Business & Legal, 2=Tech & Software, 3=Finance & Investment, 4=Health & Wellness, 5=Education & Career, 6=Creative & Content, 7=Home & Lifestyle, 8=Govt & Compliance, 9=Image & Video Creation
If the query is about creating images, thumbnails, logos, videos, reels, animations, or visual content → use category 9.
Return ONLY valid JSON (no markdown): {"category_id":<1-9>,"category_name":"<name>","solution_type":"<document|image|video|tool|guide|template|report>","urgency":"<high|medium|low>","complexity":<1-5>,"demand_level":<1.0-1.5>}` }]
    })
  });
  const d = await res.json();
  try { return JSON.parse((d.content?.[0]?.text || "{}").replace(/```json|```/g, "").trim()); }
  catch { return { category_id: 2, category_name: "Tech & Software", solution_type: "guide", urgency: "medium", complexity: 3, demand_level: 1.0 }; }
}

async function generateSolution(query, cls, isFree) {
  const isVisual = cls.category_id === 9;
  let prompt = "";
  if (isFree) {
    prompt = `You are an expert AI solutions consultant in India.
Problem: "${query}" | Category: ${cls.category_name}
Give a FREE helpful overview (not the full solution) in 120-150 words.
Be useful but leave room for the paid full guide. End with: "Get the complete guide →"`;
  } else if (isVisual) {
    prompt = `You are an expert in AI image and video creation.
Request: "${query}"
Provide:
## What You Need
(brief explanation)
## Best AI Tools to Use
(3-4 specific tools with what each does — e.g. Midjourney, Canva AI, Runway, Kling AI, Pika)
## Step-by-Step: How to Create It
(5-6 practical steps)
## Prompt Template
(a ready-to-use AI prompt they can copy-paste)
## Tips for Best Results
(3 quick tips)
Be practical, India-friendly (mention free/affordable tools where possible).`;
  } else {
    prompt = `You are an expert digital solutions consultant in India.
Problem: "${query}" | Category: ${cls.category_name} | Complexity: ${cls.complexity}/5
Provide the COMPLETE solution with:
## Understanding the Problem
## Step-by-Step Solution (5-6 steps)
## Key Checklist (5 points)
## Common Mistakes to Avoid
## Next Step / Resource
Be specific, practical, India-focused.`;
  }
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: "claude-sonnet-4-20250514", max_tokens: 1000, messages: [{ role: "user", content: prompt }] })
  });
  const d = await res.json();
  return d.content?.[0]?.text || "Solution unavailable.";
}

function renderMd(text) {
  return text
    .replace(/^## (.+)$/gm, '<div style="font-size:13px;font-weight:700;margin:14px 0 5px;color:#1a1a1a">$1</div>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/^[\-•] (.+)$/gm, '<div style="padding:2px 0 2px 16px;position:relative;font-size:13px"><span style="position:absolute;left:4px;color:#534AB7">•</span>$1</div>')
    .replace(/^\d+\. (.+)$/gm, '<div style="padding:3px 0 3px 22px;position:relative;font-size:13px"><span style="position:absolute;left:4px;color:#534AB7;font-weight:700">›</span>$1</div>')
    .replace(/\n\n/g, '<br/>').replace(/\n/g, '<br/>');
}

function FreeBar({ used }) {
  const rem = Math.max(0, FREE_LIMIT - used);
  const done = used >= FREE_LIMIT;
  return (
    <div style={{ background: done ? "#FEF3E8" : "#E1F5EE", border: `1px solid ${done ? "#F48024" : "#0F6E56"}`, borderRadius: 10, padding: "8px 14px", marginBottom: 14, display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 6 }}>
      <span style={{ fontSize: 12, fontWeight: 700, color: done ? "#854F0B" : "#085041" }}>
        {done ? "🔓 Free tier used — solutions from ₹99" : `🎁 ${rem} free solution${rem !== 1 ? "s" : ""} remaining (${used}/${FREE_LIMIT} used)`}
      </span>
      <div style={{ display: "flex", gap: 4 }}>
        {[0, 1, 2].map(i => (
          <div key={i} style={{ width: 14, height: 14, borderRadius: "50%", background: i < used ? (done ? "#F48024" : "#0F6E56") : "#ddd", border: `2px solid ${i < used ? (done ? "#F48024" : "#0F6E56") : "#ccc"}` }} />
        ))}
      </div>
    </div>
  );
}

function Spinner() {
  return (
    <div style={{ textAlign: "center", padding: "32px 0" }}>
      <div style={{ width: 32, height: 32, border: "3px solid #eee", borderTop: "3px solid #534AB7", borderRadius: "50%", animation: "spin 0.8s linear infinite", display: "inline-block" }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}

function StarRating({ value, onChange }) {
  return (
    <div style={{ display: "flex", gap: 4 }}>
      {[1, 2, 3, 4, 5].map(n => (
        <span key={n} onClick={() => onChange(n)} style={{ fontSize: 22, cursor: "pointer", color: n <= value ? "#F5A623" : "#ddd", userSelect: "none" }}>★</span>
      ))}
    </div>
  );
}

export default function AutoSolveAI() {
  const [screen, setScreen] = useState("home");
  const [tab, setTab] = useState("solve");
  const [query, setQuery] = useState("");
  const [cls, setCls] = useState(null);
  const [solution, setSolution] = useState("");
  const [price, setPrice] = useState(0);
  const [isFree, setIsFree] = useState(true);
  const [useCount, setUseCount] = useState(0);
  const [loadStep, setLoadStep] = useState(0);
  const [showFull, setShowFull] = useState(false);
  const [fb, setFb] = useState({ rating: 0, review: "", priceOp: "" });
  const [fbSent, setFbSent] = useState(false);
  const [err, setErr] = useState("");
  const [dash, setDash] = useState({ sales: [], feedback: [] });

  useEffect(() => { getUseCount().then(n => setUseCount(n)); }, []);

  const cat = cls ? CATEGORIES.find(c => c.id === cls.category_id) : null;

  async function handleSolve() {
    if (!query.trim()) return;
    setErr(""); setScreen("solving"); setLoadStep(0); setShowFull(false);
    try {
      const count = await getUseCount();
      const free = count < FREE_LIMIT;
      setIsFree(free);
      const c = await classifyQuery(query); setCls(c); setLoadStep(1);
      const s = await generateSolution(query, c, free); setSolution(s); setLoadStep(2);
      const p = calcPrice(c.category_id, c.complexity, c.demand_level, count);
      setPrice(p);
      const newCount = await incUseCount(); setUseCount(newCount);
      setFb({ rating: 0, review: "", priceOp: "" }); setFbSent(false);
      setScreen("result");
    } catch { setErr("Something went wrong. Please try again."); setScreen("home"); }
  }

  async function handlePayment() {
    try { await window.storage.set("sale:" + Date.now(), JSON.stringify({ query, category: cls?.category_name, price, ts: Date.now() })); } catch {}
    window.open(PAYMENT_LINK, "_blank");
    setShowFull(true);
  }

  async function handleFeedback() {
    try { await window.storage.set("fb:" + Date.now(), JSON.stringify({ query, category: cls?.category_name, price, ...fb, ts: Date.now() })); } catch {}
    setFbSent(true);
  }

  async function handleDashboard() {
    async function loadPrefix(prefix) {
      try {
        const list = await window.storage.list(prefix);
        const items = await Promise.all((list?.keys || []).map(async k => { try { const r = await window.storage.get(k); return r ? JSON.parse(r.value) : null; } catch { return null; } }));
        return items.filter(Boolean);
      } catch { return []; }
    }
    const [sales, feedback] = await Promise.all([loadPrefix("sale:"), loadPrefix("fb:")]);
    setDash({ sales, feedback }); setScreen("dash");
  }

  const stepLabels = ["Classify", "Generate", "Price"];

  // ── HOME ──
  if (screen === "home") return (
    <div style={{ fontFamily: "'Segoe UI',system-ui,sans-serif", maxWidth: 680, margin: "0 auto", paddingBottom: 40 }}>
      <div style={{ background: "linear-gradient(135deg,#1a1560,#534AB7)", borderRadius: "0 0 24px 24px", padding: "24px 22px 20px", marginBottom: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
          <div>
            <div style={{ fontSize: 10, fontWeight: 700, color: "#AFA9EC", letterSpacing: "0.14em", marginBottom: 4 }}>AUTOSOLVE AI — 12 PLATFORMS · 9 CATEGORIES</div>
            <div style={{ color: "#fff", fontSize: 22, fontWeight: 800, lineHeight: 1.25 }}>AI Solutions Everywhere<br/>People Ask Questions</div>
            <div style={{ color: "#CCC8F8", fontSize: 12, marginTop: 5 }}>First 3 answers free · Then auto-priced from ₹99</div>
          </div>
          <button onClick={handleDashboard} style={{ background: "rgba(255,255,255,0.15)", border: "none", borderRadius: 10, color: "#fff", fontSize: 11, padding: "6px 12px", cursor: "pointer", fontWeight: 600, flexShrink: 0 }}>Dashboard</button>
        </div>
        <div style={{ display: "flex", gap: 4, background: "rgba(0,0,0,0.25)", borderRadius: 10, padding: 3, marginBottom: 14 }}>
          {[["solve", "🤖 Solve a Problem"], ["platforms", "🌐 All Platforms (12)"]].map(([t, l]) => (
            <button key={t} onClick={() => setTab(t)} style={{ flex: 1, padding: "7px", borderRadius: 8, border: "none", cursor: "pointer", fontSize: 12, fontWeight: 700, background: tab === t ? "rgba(255,255,255,0.92)" : "transparent", color: tab === t ? "#534AB7" : "rgba(255,255,255,0.7)", transition: "all 0.15s" }}>{l}</button>
          ))}
        </div>
        <FreeBar used={useCount} />
        {tab === "solve" && (
          <div style={{ display: "flex", gap: 8 }}>
            <input value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => e.key === "Enter" && handleSolve()}
              placeholder="Type any problem — text, image, video, business, health..."
              style={{ flex: 1, padding: "12px 14px", borderRadius: 12, border: "none", fontSize: 13, outline: "none", background: "rgba(255,255,255,0.95)", color: "#1a1a1a" }} />
            <button onClick={handleSolve} disabled={!query.trim()} style={{ background: query.trim() ? "#F5A623" : "#888", color: "#fff", border: "none", borderRadius: 12, padding: "0 18px", fontSize: 13, fontWeight: 700, cursor: query.trim() ? "pointer" : "default", flexShrink: 0 }}>
              {useCount < FREE_LIMIT ? "Solve FREE →" : "Solve ₹99+ →"}
            </button>
          </div>
        )}
        {err && <div style={{ color: "#FFB3B3", fontSize: 12, marginTop: 8 }}>{err}</div>}
      </div>

      <div style={{ padding: "0 14px" }}>
        {tab === "solve" && (
          <>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#888", letterSpacing: "0.08em", marginBottom: 10 }}>9 SOLUTION CATEGORIES</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 8 }}>
              {CATEGORIES.map(c => (
                <div key={c.id} onClick={() => { setQuery("Help me with " + c.name.toLowerCase()); setTab("solve"); }}
                  style={{ background: c.bg, border: `1px solid ${c.color}25`, borderRadius: 12, padding: "11px 13px", cursor: "pointer", display: "flex", alignItems: "center", gap: 10, position: "relative" }}>
                  {c.id === 9 && <div style={{ position: "absolute", top: 6, right: 8, fontSize: 9, fontWeight: 800, background: "#7B2FBE", color: "#fff", padding: "2px 7px", borderRadius: 20 }}>NEW</div>}
                  <span style={{ fontSize: 18 }}>{c.icon}</span>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: c.color }}>{c.name}</div>
                    <div style={{ fontSize: 11, color: "#888" }}>{useCount < FREE_LIMIT ? "FREE now" : "From ₹" + Math.max(99, Math.round(c.base * 0.9 / 50) * 50)}</div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {tab === "platforms" && (
          <>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#888", letterSpacing: "0.08em", marginBottom: 10 }}>ACTIVE ON 12 PLATFORMS — TAP TO SEE HOW</div>
            {PLATFORMS.map((p, i) => (
              <div key={i} style={{ background: p.bg, border: `1px solid ${p.color}25`, borderRadius: 12, padding: "12px 14px", marginBottom: 8, display: "flex", gap: 12, alignItems: "flex-start" }}>
                <span style={{ fontSize: 22, flexShrink: 0 }}>{p.icon}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 3 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: p.color }}>{p.name}</div>
                    <span style={{ fontSize: 10, padding: "2px 7px", borderRadius: 20, background: p.color, color: "#fff", fontWeight: 700 }}>ACTIVE</span>
                  </div>
                  <div style={{ fontSize: 11, color: "#555", lineHeight: 1.5 }}>{p.how}</div>
                  <div style={{ fontSize: 10, color: "#999", marginTop: 3, fontStyle: "italic" }}>{p.handle}</div>
                </div>
              </div>
            ))}
            <div style={{ background: "#f4f2ff", borderRadius: 12, padding: "14px 16px", marginTop: 4, border: "1px solid #EEEDFE" }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#534AB7", marginBottom: 6 }}>How it works on every platform:</div>
              {["Someone posts a problem anywhere online", "Bot detects it using keyword + topic monitoring", "AI generates free summary (if under free limit) or teaser preview", "Bot replies with solution + payment link", "Payment via razorpay.me/@forahouse → solution delivered instantly", "Feedback collected → prices & quality auto-improve"].map((s, i) => (
                <div key={i} style={{ fontSize: 11, color: "#444", padding: "3px 0 3px 18px", position: "relative" }}>
                  <span style={{ position: "absolute", left: 4, color: "#534AB7", fontWeight: 700 }}>{i + 1}.</span>{s}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );

  // ── SOLVING ──
  if (screen === "solving") return (
    <div style={{ fontFamily: "'Segoe UI',system-ui,sans-serif", padding: "40px 20px", textAlign: "center" }}>
      <div style={{ fontSize: 13, color: "#888", marginBottom: 6 }}>{isFree ? "🎁 Generating your FREE solution..." : "Generating your solution..."}</div>
      <div style={{ fontSize: 14, fontWeight: 600, color: "#1a1a1a", marginBottom: 28, padding: "0 20px", lineHeight: 1.4 }}>"{query}"</div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, marginBottom: 28 }}>
        {stepLabels.map((s, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <div style={{ width: 26, height: 26, borderRadius: "50%", background: i <= loadStep ? "#534AB7" : "#eee", color: i <= loadStep ? "#fff" : "#aaa", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700 }}>{i < loadStep ? "✓" : i + 1}</div>
            <div style={{ fontSize: 11, color: i <= loadStep ? "#534AB7" : "#aaa" }}>{s}</div>
            {i < stepLabels.length - 1 && <div style={{ width: 24, height: 1, background: i < loadStep ? "#534AB7" : "#e0e0e0" }} />}
          </div>
        ))}
      </div>
      <Spinner />
      <div style={{ fontSize: 12, color: "#888", marginTop: 12 }}>
        {loadStep === 0 ? "Classifying into 1 of 9 categories..." : loadStep === 1 ? "Writing your solution..." : "Calculating best price..."}
      </div>
    </div>
  );

  // ── RESULT ──
  if (screen === "result") return (
    <div style={{ fontFamily: "'Segoe UI',system-ui,sans-serif", maxWidth: 680, margin: "0 auto", paddingBottom: 40 }}>
      <div style={{ background: cat?.bg || "#EEEDFE", borderRadius: "0 0 18px 18px", padding: "16px 20px", marginBottom: 16, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 22 }}>{cat?.icon}</span>
          <div>
            <div style={{ fontSize: 10, fontWeight: 700, color: cat?.color, letterSpacing: "0.08em" }}>{isFree ? "🎁 FREE SOLUTION" : "✅ PAID SOLUTION"}</div>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#1a1a1a" }}>{cat?.name}</div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 5 }}>
          <span style={{ fontSize: 10, fontWeight: 700, padding: "3px 8px", borderRadius: 20, background: "#FAEEDA", color: "#854F0B", border: "1px solid #BA751730" }}>{cls?.urgency?.toUpperCase()}</span>
          <span style={{ fontSize: 10, fontWeight: 700, padding: "3px 8px", borderRadius: 20, background: cat?.bg, color: cat?.color, border: `1px solid ${cat?.color}30` }}>LVL {cls?.complexity}</span>
        </div>
      </div>

      <div style={{ padding: "0 14px" }}>
        <FreeBar used={useCount} />
        <div style={{ fontSize: 11, color: "#888", marginBottom: 4 }}>Your problem</div>
        <div style={{ fontSize: 13, color: "#1a1a1a", fontWeight: 500, marginBottom: 14, padding: "10px 12px", background: "#f7f7f7", borderRadius: 10 }}>{query}</div>

        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#888", letterSpacing: "0.06em", marginBottom: 8 }}>{isFree ? "FREE OVERVIEW" : "COMPLETE SOLUTION"}</div>
          <div style={{ background: "#fff", border: "1px solid #e8e8e8", borderRadius: 14, padding: "16px 16px", fontSize: 13, lineHeight: 1.75, color: "#2a2a2a" }}>
            <div dangerouslySetInnerHTML={{ __html: renderMd(solution) }} />
          </div>
        </div>

        {/* CTA — free users */}
        {isFree && (
          <div style={{ background: "linear-gradient(135deg,#1a1560,#7B2FBE)", borderRadius: 14, padding: "16px 18px", marginBottom: 14 }}>
            <div style={{ color: "#CCC8F8", fontSize: 11, marginBottom: 3 }}>Want the complete step-by-step guide?</div>
            <div style={{ color: "#fff", fontSize: 20, fontWeight: 800, marginBottom: 4 }}>₹{Math.max(99, price) || 99} — Full Solution</div>
            <div style={{ color: "#CCC8F8", fontSize: 11, marginBottom: 12 }}>Includes checklist, templates, and resources</div>
            <a href={PAYMENT_LINK} target="_blank" rel="noreferrer" onClick={handlePayment}
              style={{ display: "block", textAlign: "center", background: "#F5A623", color: "#fff", borderRadius: 11, padding: "13px", fontSize: 14, fontWeight: 800, textDecoration: "none" }}>
              Unlock Full Guide → ₹{Math.max(99, price) || 99}
            </a>
            <div style={{ color: "#AFA9EC", fontSize: 11, textAlign: "center", marginTop: 7 }}>UPI · Card · Net Banking · Secured by Razorpay</div>
          </div>
        )}

        {/* CTA — paid users */}
        {!isFree && !showFull && (
          <div style={{ background: "linear-gradient(135deg,#1a1560,#534AB7)", borderRadius: 14, padding: "16px 18px", marginBottom: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <div>
                <div style={{ color: "#CCC8F8", fontSize: 11, marginBottom: 2 }}>Solution price</div>
                <div style={{ color: "#fff", fontSize: 30, fontWeight: 800 }}>₹{price}</div>
                <div style={{ color: "#AFA9EC", fontSize: 11 }}>One-time · {cls?.solution_type}</div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                {["✓ Full guide", "✓ Checklist", "✓ India-specific"].map(s => (
                  <div key={s} style={{ background: "rgba(255,255,255,0.15)", borderRadius: 8, padding: "4px 10px", color: "#fff", fontSize: 11 }}>{s}</div>
                ))}
              </div>
            </div>
            <a href={PAYMENT_LINK} target="_blank" rel="noreferrer" onClick={handlePayment}
              style={{ display: "block", textAlign: "center", background: "#F5A623", color: "#fff", borderRadius: 11, padding: "13px", fontSize: 14, fontWeight: 800, textDecoration: "none" }}>
              Pay ₹{price} — Get Full Solution
            </a>
            <div style={{ color: "#AFA9EC", fontSize: 11, textAlign: "center", marginTop: 7 }}>UPI · Card · Net Banking · Secured by Razorpay</div>
          </div>
        )}

        {/* Post-payment */}
        {showFull && (
          <div>
            <div style={{ background: "#E1F5EE", border: "1px solid #0F6E56", borderRadius: 12, padding: "11px 14px", marginBottom: 12, display: "flex", gap: 10, alignItems: "center" }}>
              <span>✅</span>
              <div>
                <div style={{ fontWeight: 700, fontSize: 12, color: "#085041" }}>Payment initiated — thank you!</div>
                <div style={{ fontSize: 11, color: "#0F6E56" }}>Full solution unlocked. You'll receive it via WhatsApp / email shortly.</div>
              </div>
            </div>
            {!fbSent ? (
              <div style={{ background: "#f9f9f9", borderRadius: 12, padding: "14px", border: "1px solid #eee", marginBottom: 12 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#888", marginBottom: 8 }}>RATE THIS SOLUTION</div>
                <StarRating value={fb.rating} onChange={r => setFb(f => ({ ...f, rating: r }))} />
                <input value={fb.review} onChange={e => setFb(f => ({ ...f, review: e.target.value }))} placeholder="What would make it better? (optional)"
                  style={{ width: "100%", marginTop: 8, padding: "7px 10px", borderRadius: 8, border: "1px solid #e0e0e0", fontSize: 12, boxSizing: "border-box" }} />
                <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                  {[["More", "Worth more"], ["Same", "Fair price"], ["Less", "Too expensive"]].map(([op, label]) => (
                    <button key={op} onClick={() => setFb(f => ({ ...f, priceOp: op }))}
                      style={{ padding: "4px 12px", borderRadius: 20, border: "1px solid", borderColor: fb.priceOp === op ? "#534AB7" : "#ddd", background: fb.priceOp === op ? "#EEEDFE" : "#fff", color: fb.priceOp === op ? "#534AB7" : "#888", fontSize: 11, cursor: "pointer" }}>
                      {label}
                    </button>
                  ))}
                </div>
                <button onClick={handleFeedback} disabled={!fb.rating}
                  style={{ marginTop: 10, padding: "8px 18px", borderRadius: 10, border: "none", background: fb.rating ? "#534AB7" : "#ddd", color: "#fff", fontSize: 12, fontWeight: 700, cursor: fb.rating ? "pointer" : "default" }}>
                  Submit Feedback
                </button>
              </div>
            ) : (
              <div style={{ background: "#EEEDFE", borderRadius: 10, padding: "10px 14px", marginBottom: 12, fontSize: 12, color: "#534AB7", fontWeight: 600 }}>
                ✓ Feedback saved — helps improve future solutions & pricing
              </div>
            )}
          </div>
        )}

        <button onClick={() => { setScreen("home"); setQuery(""); setCls(null); setSolution(""); }}
          style={{ width: "100%", padding: 11, borderRadius: 12, border: "1px solid #e0e0e0", background: "#fff", fontSize: 13, cursor: "pointer", color: "#666" }}>
          ← Solve another problem
        </button>
      </div>
    </div>
  );

  // ── DASHBOARD ──
  if (screen === "dash") {
    const rev = dash.sales.reduce((s, x) => s + (x.price || 0), 0);
    const avgR = dash.feedback.length ? (dash.feedback.reduce((s, x) => s + (x.rating || 0), 0) / dash.feedback.length).toFixed(1) : "—";
    const catC = {}; dash.sales.forEach(s => { catC[s.category] = (catC[s.category] || 0) + 1; });
    return (
      <div style={{ fontFamily: "'Segoe UI',system-ui,sans-serif", maxWidth: 680, margin: "0 auto", paddingBottom: 40 }}>
        <div style={{ background: "linear-gradient(135deg,#1a1560,#534AB7)", padding: "22px 22px 18px", borderRadius: "0 0 20px 20px", marginBottom: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: "#AFA9EC", letterSpacing: "0.12em" }}>ADMIN DASHBOARD</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: "#fff", marginTop: 3 }}>AutoSolve AI — 9 Categories · 12 Platforms</div>
            </div>
            <button onClick={() => setScreen("home")} style={{ background: "rgba(255,255,255,0.15)", border: "none", color: "#fff", borderRadius: 10, padding: "6px 12px", cursor: "pointer", fontSize: 11 }}>← Back</button>
          </div>
        </div>
        <div style={{ padding: "0 14px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8, marginBottom: 18 }}>
            {[{ l: "Total Sales", v: dash.sales.length }, { l: "Revenue (₹)", v: rev.toLocaleString("en-IN") }, { l: "Avg Rating", v: avgR + (avgR !== "—" ? " ★" : "") }].map(s => (
              <div key={s.l} style={{ background: "#f4f2ff", borderRadius: 12, padding: "12px", textAlign: "center" }}>
                <div style={{ fontSize: 22, fontWeight: 800, color: "#534AB7" }}>{s.v}</div>
                <div style={{ fontSize: 11, color: "#888", marginTop: 2 }}>{s.l}</div>
              </div>
            ))}
          </div>
          <div style={{ background: "#E6F1FB", borderRadius: 12, padding: "12px 14px", marginBottom: 16, border: "1px solid #185FA530" }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#185FA5", marginBottom: 6 }}>PLATFORM STATUS (12 active)</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 5 }}>
              {PLATFORMS.map(p => (
                <div key={p.name} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ fontSize: 13 }}>{p.icon}</span>
                  <span style={{ fontSize: 11, color: "#444", fontWeight: 500 }}>{p.name}</span>
                  <span style={{ fontSize: 9, padding: "1px 6px", borderRadius: 20, background: "#E1F5EE", color: "#0F6E56", fontWeight: 700, marginLeft: "auto" }}>ON</span>
                </div>
              ))}
            </div>
          </div>
          {Object.keys(catC).length > 0 && (
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#888", marginBottom: 8, letterSpacing: "0.06em" }}>SALES BY CATEGORY</div>
              {Object.entries(catC).sort((a, b) => b[1] - a[1]).map(([cat, n]) => {
                const c = CATEGORIES.find(x => x.name === cat);
                return (
                  <div key={cat} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                    <span style={{ fontSize: 14 }}>{c?.icon || "•"}</span>
                    <div style={{ flex: 1, height: 7, background: "#f0f0f0", borderRadius: 4, overflow: "hidden" }}>
                      <div style={{ width: Math.round(n / dash.sales.length * 100) + "%", height: "100%", background: c?.color || "#534AB7", borderRadius: 4 }} />
                    </div>
                    <div style={{ fontSize: 11, color: "#444", minWidth: 90 }}>{cat.split("&")[0].trim()} ({n})</div>
                  </div>
                );
              })}
            </div>
          )}
          {dash.sales.length === 0 && <div style={{ textAlign: "center", padding: "40px 0", color: "#aaa", fontSize: 13 }}>No sales yet. Start solving problems!</div>}
        </div>
      </div>
    );
  }

  return null;
}

