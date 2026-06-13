import { useState, useEffect, useCallback } from "react";
import { initializeApp } from "firebase/app";
import { getDatabase, ref, onValue, set } from "firebase/database";

// ─── Firebase config ──────────────────────────────────────────────────────────
const firebaseConfig = {
  apiKey: "AIzaSyCKmDVEZ8e7J6kypRDHc7qG5j_zrJXLBlw",
  authDomain: "family-tree-df92c.firebaseapp.com",
  databaseURL: "https://family-tree-df92c-default-rtdb.firebaseio.com",
  projectId: "family-tree-df92c",
  storageBucket: "family-tree-df92c.firebasestorage.app",
  messagingSenderId: "959909424243",
  appId: "1:959909424243:web:cfc69a0cce8e845d56ce06",
};
const firebaseApp = initializeApp(firebaseConfig);
const db = getDatabase(firebaseApp);

// ─── Seed data ────────────────────────────────────────────────────────────────
const SEED = {
  id: "root",
  name: "প্রপিতামহ",
  relation: "প্রপিতামহ",
  gender: "male",
  spouse: "",
  deathDate: "",
  children: [
    {
      id: "n2", name: "দাদা", relation: "দাদা", gender: "male", spouse: "দাদি", deathDate: "",
      children: [
        {
          id: "n3", name: "বাবা", relation: "বাবা", gender: "male", spouse: "মা", deathDate: "",
          children: [
            { id: "n4", name: "আপনি", relation: "আপনি", gender: "male", spouse: "", deathDate: "", children: [] }
          ]
        }
      ]
    }
  ]
};

const ADMIN_PASS = "admin123";
let uid = 500;
const nextId = () => "n" + uid++;

// ─── Tree helpers ─────────────────────────────────────────────────────────────
function walkUpdate(node, id, patch) {
  if (node.id === id) return { ...node, ...patch };
  return { ...node, children: node.children.map(c => walkUpdate(c, id, patch)) };
}
function walkAdd(node, parentId, child) {
  if (node.id === parentId) return { ...node, children: [...node.children, child] };
  return { ...node, children: node.children.map(c => walkAdd(c, parentId, child)) };
}
function walkRemove(node, id) {
  return { ...node, children: node.children.filter(c => c.id !== id).map(c => walkRemove(c, id)) };
}

// ─── Toast ────────────────────────────────────────────────────────────────────
function Toast({ msg, onDone }) {
  useEffect(() => { const t = setTimeout(onDone, 2200); return () => clearTimeout(t); }, [onDone]);
  return (
    <div style={{ position: "fixed", bottom: 28, left: "50%", transform: "translateX(-50%)", background: "#22c55e", color: "#fff", padding: "10px 22px", borderRadius: 99, fontWeight: 600, fontSize: "0.9rem", zIndex: 999, boxShadow: "0 4px 20px #0006" }}>
      {msg}
    </div>
  );
}

// ─── Modal shell ──────────────────────────────────────────────────────────────
function Modal({ title, onClose, children }) {
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.75)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 200, backdropFilter: "blur(6px)" }}>
      <div onClick={e => e.stopPropagation()} style={{ background: "#1b1f35", border: "1px solid #2d3554", borderRadius: 18, padding: "28px 28px 24px", minWidth: 340, maxWidth: 440, width: "90vw", boxShadow: "0 24px 80px #0008" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
          <h3 style={{ fontSize: "1.05rem", fontWeight: 700, color: "#e2e8f0" }}>{title}</h3>
          <button onClick={onClose} style={{ background: "none", border: "none", color: "#64748b", fontSize: "1.3rem", cursor: "pointer" }}>×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

const inp = { width: "100%", background: "rgba(255,255,255,.06)", border: "1.5px solid #2d3554", borderRadius: 8, padding: "9px 13px", color: "#f1f5f9", fontSize: "0.95rem", outline: "none", fontFamily: "inherit", boxSizing: "border-box" };

function Field({ label, children }) {
  return (
    <div style={{ marginBottom: 13 }}>
      <label style={{ display: "block", fontSize: "0.72rem", fontWeight: 600, color: "#818cf8", textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 5 }}>{label}</label>
      {children}
    </div>
  );
}

function Btns({ onSave, onCancel, label = "সংরক্ষণ", disabled }) {
  return (
    <div style={{ display: "flex", gap: 10, marginTop: 6 }}>
      <button disabled={disabled} onClick={onSave} style={{ flex: 1, background: disabled ? "#2d3554" : "linear-gradient(135deg,#4f46e5,#7c3aed)", color: "#fff", border: "none", borderRadius: 9, padding: 10, fontSize: "0.95rem", fontWeight: 700, cursor: disabled ? "not-allowed" : "pointer", fontFamily: "inherit", opacity: disabled ? .5 : 1 }}>{label}</button>
      <button onClick={onCancel} style={{ background: "rgba(255,255,255,.06)", color: "#94a3b8", border: "1px solid #2d3554", borderRadius: 9, padding: "10px 16px", fontSize: "0.95rem", cursor: "pointer", fontFamily: "inherit" }}>বাতিল</button>
    </div>
  );
}

// ─── Login Modal ──────────────────────────────────────────────────────────────
function LoginModal({ onLogin, onClose }) {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState(false);
  const submit = () => {
    if (pw === ADMIN_PASS) { onLogin(); }
    else { setErr(true); setTimeout(() => setErr(false), 1600); }
  };
  return (
    <Modal title="🔐 অ্যাডমিন লগইন" onClose={onClose}>
      <Field label="পাসওয়ার্ড">
        <input style={{ ...inp, borderColor: err ? "#ef4444" : "#2d3554" }} type="password" autoFocus value={pw}
          onChange={e => setPw(e.target.value)} onKeyDown={e => e.key === "Enter" && submit()} placeholder="পাসওয়ার্ড লিখুন..." />
        {err && <p style={{ color: "#ef4444", fontSize: "0.8rem", marginTop: 5 }}>ভুল পাসওয়ার্ড!</p>}
      </Field>
      <p style={{ color: "#475569", fontSize: "0.75rem", marginBottom: 14 }}>ডিফল্ট পাসওয়ার্ড: <b style={{ color: "#818cf8" }}>admin123</b></p>
      <Btns onSave={submit} onCancel={onClose} label="লগইন" />
    </Modal>
  );
}

// ─── Edit Modal ───────────────────────────────────────────────────────────────
function EditModal({ node, onSave, onClose }) {
  const [f, setF] = useState({ name: node.name, relation: node.relation, gender: node.gender || "male", spouse: node.spouse || "", deathDate: node.deathDate || "" });
  const set = k => e => setF(p => ({ ...p, [k]: e.target.value }));
  return (
    <Modal title="✏️ তথ্য সম্পাদনা" onClose={onClose}>
      <Field label="নাম"><input style={inp} value={f.name} onChange={set("name")} placeholder="নাম..." /></Field>
      <Field label="সম্পর্ক / পদবী"><input style={inp} value={f.relation} onChange={set("relation")} placeholder="যেমন: দাদা, বাবা, চাচা..." /></Field>
      <Field label="লিঙ্গ">
        <select style={inp} value={f.gender} onChange={set("gender")}>
          <option value="male">পুরুষ</option>
          <option value="female">মহিলা</option>
        </select>
      </Field>
      <Field label={f.gender === "female" ? "স্বামীর নাম" : "স্ত্রীর নাম"}>
        <input style={inp} value={f.spouse} onChange={set("spouse")} placeholder="নাম লিখুন..." />
      </Field>
      <Field label="মৃত্যু তারিখ (যদি থাকে)">
        <input style={inp} type="date" value={f.deathDate} onChange={set("deathDate")} />
      </Field>
      <Btns onSave={() => onSave(node.id, f)} onCancel={onClose} disabled={!f.name.trim()} />
    </Modal>
  );
}

// ─── Add Modal ────────────────────────────────────────────────────────────────
function AddModal({ parentNode, onSave, onClose }) {
  const [f, setF] = useState({ name: "", relation: "", gender: "male", spouse: "", deathDate: "" });
  const set = k => e => setF(p => ({ ...p, [k]: e.target.value }));
  return (
    <Modal title={`➕ নতুন সদস্য — ${parentNode.name}-এর অধীনে`} onClose={onClose}>
      <Field label="নাম"><input style={inp} autoFocus value={f.name} onChange={set("name")} placeholder="নাম..." /></Field>
      <Field label="সম্পর্ক / পদবী"><input style={inp} value={f.relation} onChange={set("relation")} placeholder="যেমন: ছেলে, মেয়ে, ভাই..." /></Field>
      <Field label="লিঙ্গ">
        <select style={inp} value={f.gender} onChange={set("gender")}>
          <option value="male">পুরুষ</option>
          <option value="female">মহিলা</option>
        </select>
      </Field>
      <Field label={f.gender === "female" ? "স্বামীর নাম" : "স্ত্রীর নাম"}>
        <input style={inp} value={f.spouse} onChange={set("spouse")} placeholder="নাম লিখুন..." />
      </Field>
      <Field label="মৃত্যু তারিখ (যদি থাকে)">
        <input style={inp} type="date" value={f.deathDate} onChange={set("deathDate")} />
      </Field>
      <Btns onSave={() => onSave(parentNode.id, f)} onCancel={onClose} disabled={!f.name.trim()} />
    </Modal>
  );
}

// ─── Node Card ────────────────────────────────────────────────────────────────
const depthColors = ["#818cf8", "#c084fc", "#38bdf8", "#34d399", "#fb923c", "#f472b6"];

function NodeCard({ node, isAdmin, onEdit, onAdd, onRemove, isRoot, depth }) {
  const [hover, setHover] = useState(false);
  const color = depthColors[depth % depthColors.length];
  const isDead = !!node.deathDate;
  const fmtDate = d => {
    if (!d) return "";
    const [y, m, dd] = d.split("-");
    const months = ["জানু", "ফেব্রু", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টে", "অক্টো", "নভে", "ডিসে"];
    return `${dd} ${months[parseInt(m, 10) - 1]} ${y}`;
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div
        onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
        style={{ position: "relative", background: isDead ? "rgba(100,116,139,.12)" : "rgba(255,255,255,.055)", border: `1.5px solid ${isDead ? "#475569" : color}`, borderRadius: 14, padding: "11px 14px 10px", minWidth: 175, maxWidth: 205, backdropFilter: "blur(10px)", transition: "transform .2s, box-shadow .2s", transform: hover ? "translateY(-3px)" : "none", boxShadow: hover ? `0 8px 28px ${color}33` : "none", opacity: isDead ? .78 : 1 }}
      >
        {isDead && <div style={{ position: "absolute", top: 6, right: 9, fontSize: "0.62rem", color: "#64748b", fontStyle: "italic" }}>ইন্তেকাল</div>}
        <div style={{ width: 8, height: 8, borderRadius: "50%", background: color, marginBottom: 6, display: "inline-block" }} />
        <div style={{ fontSize: "0.68rem", fontWeight: 700, color, textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 2 }}>{node.relation}</div>
        <div style={{ fontSize: "1rem", fontWeight: 700, color: "#f1f5f9", marginBottom: 3 }}>
          {node.name || <span style={{ color: "#475569", fontStyle: "italic", fontWeight: 400 }}>অজানা</span>}
        </div>
        {node.spouse && (
          <div style={{ fontSize: "0.73rem", color: "#94a3b8", marginBottom: 2 }}>
            <span style={{ color: "#64748b" }}>{node.gender === "female" ? "স্বামী" : "স্ত্রী"}: </span>
            <span style={{ color: "#cbd5e1" }}>{node.spouse}</span>
          </div>
        )}
        {isDead && <div style={{ fontSize: "0.7rem", color: "#64748b", marginTop: 1 }}>† {fmtDate(node.deathDate)}</div>}
        {isAdmin && (
          <div style={{ display: "flex", gap: 4, marginTop: 8, opacity: hover ? 1 : 0, transition: "opacity .2s" }}>
            <button onClick={() => onEdit(node)} style={{ flex: 1, background: "rgba(129,140,248,.18)", border: "1px solid #4f46e5", borderRadius: 6, color: "#818cf8", fontSize: "0.72rem", padding: "4px 0", cursor: "pointer", fontFamily: "inherit" }}>✏️ সম্পাদনা</button>
            <button onClick={() => onAdd(node)} style={{ flex: 1, background: "rgba(52,211,153,.12)", border: "1px solid #059669", borderRadius: 6, color: "#34d399", fontSize: "0.72rem", padding: "4px 0", cursor: "pointer", fontFamily: "inherit" }}>➕ যোগ</button>
            {!isRoot && <button onClick={() => onRemove(node.id)} style={{ background: "rgba(239,68,68,.12)", border: "1px solid #dc2626", borderRadius: 6, color: "#f87171", fontSize: "0.72rem", padding: "4px 6px", cursor: "pointer", fontFamily: "inherit" }}>🗑️</button>}
          </div>
        )}
      </div>

      {node.children && node.children.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div style={{ width: 2, height: 22, background: `${color}55` }} />
          <div style={{ position: "relative", display: "flex", gap: 20, alignItems: "flex-start" }}>
            {node.children.map(child => (
              <div key={child.id} style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                <div style={{ width: 2, height: 20, background: `${color}44` }} />
                <NodeCard node={child} isAdmin={isAdmin} onEdit={onEdit} onAdd={onAdd} onRemove={onRemove} isRoot={false} depth={depth + 1} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [tree, setTree] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [editNode, setEditNode] = useState(null);
  const [addParent, setAddParent] = useState(null);
  const [toast, setToast] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [online, setOnline] = useState(true);

  // ── Real-time listener from Firebase ───────────────────────────────────────
  useEffect(() => {
    const treeRef = ref(db, "familyTree");
    const unsub = onValue(treeRef, snapshot => {
      const data = snapshot.val();
      setTree(data || SEED);
      setLoading(false);
    }, () => {
      setOnline(false);
      setLoading(false);
      setTree(SEED);
    });
    return () => unsub();
  }, []);

  // ── Save to Firebase ────────────────────────────────────────────────────────
  const persist = useCallback(async newTree => {
    setSaving(true);
    setTree(newTree);
    try {
      await set(ref(db, "familyTree"), newTree);
      setToast("✅ সংরক্ষিত — সবাই এখন দেখতে পাচ্ছে");
    } catch {
      setToast("⚠️ সংরক্ষণ ব্যর্থ হয়েছে");
    }
    setSaving(false);
  }, []);

  const handleEdit = (id, fields) => { persist(walkUpdate(tree, id, fields)); setEditNode(null); };
  const handleAdd = (parentId, fields) => { persist(walkAdd(tree, parentId, { id: nextId(), children: [], ...fields })); setAddParent(null); };
  const handleRemove = id => { if (!window.confirm("এই সদস্য ও তার বংশধর মুছে ফেলবেন?")) return; persist(walkRemove(tree, id)); };

  if (loading) return (
    <div style={{ minHeight: "100vh", background: "#0f0f1a", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "#818cf8", fontFamily: "system-ui", gap: 14 }}>
      <div style={{ fontSize: "2.5rem", animation: "pulse 1.5s infinite" }}>🌳</div>
      <div style={{ fontSize: "1rem" }}>Firebase থেকে লোড হচ্ছে...</div>
      <style>{`@keyframes pulse{0%,100%{opacity:1}50%{opacity:.4}}`}</style>
    </div>
  );

  return (
    <>
      <style>{`
        *{box-sizing:border-box;margin:0;padding:0}
        body{background:#0f0f1a}
        input:focus,select:focus{border-color:#818cf8!important}
        input[type=date]::-webkit-calendar-picker-indicator{filter:invert(.6)}
        ::-webkit-scrollbar{height:6px;width:6px}
        ::-webkit-scrollbar-track{background:#0f0f1a}
        ::-webkit-scrollbar-thumb{background:#2d3554;border-radius:99px}
      `}</style>

      <div style={{ minHeight: "100vh", background: "linear-gradient(135deg,#0f0f1a 0%,#141828 55%,#0f0f1a 100%)", fontFamily: "'Segoe UI',system-ui,sans-serif", color: "#e2e8f0" }}>

        {/* Header */}
        <div style={{ background: "rgba(255,255,255,.03)", borderBottom: "1px solid #1e2540", padding: "14px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", position: "sticky", top: 0, zIndex: 50, backdropFilter: "blur(12px)", flexWrap: "wrap", gap: 10 }}>
          <div>
            <h1 style={{ fontSize: "1.2rem", fontWeight: 800, background: "linear-gradient(90deg,#818cf8,#c084fc,#38bdf8)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}>🌳 পারিবারিক বংশলতিকা</h1>
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 2 }}>
              <div style={{ width: 7, height: 7, borderRadius: "50%", background: online ? "#22c55e" : "#ef4444", boxShadow: online ? "0 0 6px #22c55e" : "none" }} />
              <span style={{ fontSize: "0.68rem", color: "#475569" }}>
                {online ? (saving ? "সংরক্ষণ হচ্ছে..." : "Firebase লাইভ") : "অফলাইন"}
                {" · "}{isAdmin ? "অ্যাডমিন মোড" : "দর্শক মোড"}
              </span>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <div style={{ fontSize: "0.7rem", color: "#475569", background: "rgba(255,255,255,.04)", border: "1px solid #1e2540", borderRadius: 8, padding: "4px 10px" }}>
              🔴 ইন্তেকাল = হালকা কার্ড
            </div>
            {isAdmin ? (
              <button onClick={() => { setIsAdmin(false); setToast("লগআউট হয়েছে"); }} style={{ background: "rgba(239,68,68,.15)", border: "1px solid #dc2626", color: "#f87171", borderRadius: 9, padding: "7px 14px", fontSize: "0.8rem", fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>🔓 লগআউট</button>
            ) : (
              <button onClick={() => setShowLogin(true)} style={{ background: "linear-gradient(135deg,#4f46e5,#7c3aed)", color: "#fff", border: "none", borderRadius: 9, padding: "7px 16px", fontSize: "0.8rem", fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>🔐 অ্যাডমিন লগইন</button>
            )}
          </div>
        </div>

        {/* Tree */}
        <div style={{ overflowX: "auto", padding: "40px 32px 60px", minHeight: "calc(100vh - 64px)" }}>
          {tree && (
            <div style={{ display: "inline-flex", justifyContent: "center", minWidth: "100%" }}>
              <NodeCard node={tree} isAdmin={isAdmin} onEdit={setEditNode} onAdd={setAddParent} onRemove={handleRemove} isRoot depth={0} />
            </div>
          )}
        </div>

        <div style={{ textAlign: "center", color: "#2d3554", fontSize: "0.7rem", padding: "10px", borderTop: "1px solid #1a1f35" }}>
          {isAdmin ? "কার্ডে hover করুন → সম্পাদনা / যোগ / মুছুন" : "অ্যাডমিন লগইন করলে পরিবর্তন করা যাবে"}
        </div>
      </div>

      {showLogin && <LoginModal onLogin={() => { setIsAdmin(true); setShowLogin(false); setToast("🎉 অ্যাডমিন হিসেবে লগইন হয়েছে"); }} onClose={() => setShowLogin(false)} />}
      {editNode && <EditModal node={editNode} onSave={handleEdit} onClose={() => setEditNode(null)} />}
      {addParent && <AddModal parentNode={addParent} onSave={handleAdd} onClose={() => setAddParent(null)} />}
      {toast && <Toast msg={toast} onDone={() => setToast("")} />}
    </>
  );
}
