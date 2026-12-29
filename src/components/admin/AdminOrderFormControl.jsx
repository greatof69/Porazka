import React, { useEffect, useState } from "react";
import { authFetch } from "../../utils/authSession";

const API = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "");
export default function AdminOrderFormControl() {
  const [enabled, setEnabled] = useState(true);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    authFetch(`${API}/api/site-control/public`).then(r => r.json()).then(data => {
      if (data?.success) { setEnabled(data.orderFormsEnabled !== false); setMessage(data.orderFormsMessage || ""); }
    }).catch(() => {});
  }, []);
  const save = async (next) => {
    setBusy(true); setNotice("");
    try {
      const response = await authFetch(`${API}/api/site-control/order-forms`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: next, message }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "Could not update order form status.");
      setEnabled(data.orderFormsEnabled);
      setNotice(data.orderFormsEnabled ? "Customer order forms are enabled." : "All customer order forms are disabled.");
    } catch (e) { setNotice(e.message); }
    finally { setBusy(false); }
  };
  return <section style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 14, padding: 18, display: "grid", gap: 10 }}>
    <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
      <div><strong>Customer Order Forms</strong><p style={{ margin: "5px 0 0", color: "#64748b", fontSize: 13 }}>Controls checkout orders and Custom Build project requests across the website.</p></div>
      <span style={{ padding: "6px 10px", borderRadius: 99, background: enabled ? "#dcfce7" : "#fee2e2", color: enabled ? "#166534" : "#991b1b", fontWeight: 800, fontSize: 12 }}>{enabled ? "ENABLED" : "DISABLED"}</span>
    </div>
    <label style={{ display: "grid", gap: 6, fontSize: 13 }}>Message shown while forms are disabled<input value={message} onChange={e => setMessage(e.target.value)} maxLength={500} placeholder="Ordering is temporarily unavailable." style={{ padding: 10, border: "1px solid #cbd5e1", borderRadius: 8 }}/></label>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      <button type="button" disabled={busy || enabled} onClick={() => save(true)} style={{ padding: "9px 14px", border: 0, borderRadius: 8, background: "#059669", color: "#fff", fontWeight: 700, cursor: "pointer" }}>Enable All Forms</button>
      <button type="button" disabled={busy || !enabled} onClick={() => save(false)} style={{ padding: "9px 14px", border: 0, borderRadius: 8, background: "#dc2626", color: "#fff", fontWeight: 700, cursor: "pointer" }}>Disable All Forms</button>
    </div>
    {notice && <small role="status">{notice}</small>}
  </section>;
}
