import React, { useEffect, useState } from "react";
import { authFetch } from "../../utils/authSession";
const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
export default function AdminCustomProjectSettings({ lang = "en" }) {
  const bn = lang === "bn";
  const [settings, setSettings] = useState(null);
  const [insideJson, setInsideJson] = useState("[]");
  const [outsideJson, setOutsideJson] = useState("[]");
  const [requests, setRequests] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function api(path, options = {}) {
    const response = await authFetch(`${API}/api/custom-project/admin/${path}`, {
      ...options, headers: { "Content-Type": "application/json", ...(options.headers || {}) }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || "Request failed.");
    return data;
  }
  async function load() {
    try {
      const [s, r] = await Promise.all([api("settings"), api("requests")]);
      setSettings(s.settings);
      setInsideJson(JSON.stringify(s.settings.insideDhaka || [], null, 2));
      setOutsideJson(JSON.stringify(s.settings.outsideDhaka || [], null, 2));
      setRequests(r.requests || []);
      setError("");
    } catch (e) { setError(e.message); }
  }
  useEffect(() => { load(); }, []);
  async function save() {
    setBusy(true); setError(""); setMessage("");
    try {
      const insideDhaka = JSON.parse(insideJson);
      const outsideDhaka = JSON.parse(outsideJson);
      if (!Array.isArray(insideDhaka) || !Array.isArray(outsideDhaka)) throw new Error("Delivery areas must be JSON arrays.");
      const data = await api("settings", { method: "PUT", body: JSON.stringify({
        enabled: settings.enabled, hourlyRate: Number(settings.hourlyRate), insideDhaka, outsideDhaka
      }) });
      setSettings(data.settings);
      setMessage(bn ? "Custom Project সেটিংস সংরক্ষিত হয়েছে।" : "Custom Project settings saved.");
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function updateRequest(id, patch) {
    try {
      const result = await api(`requests/${id}`, { method: "PATCH", body: JSON.stringify(patch) });
      if (result.automation) {
        setMessage(`Confirmation email: ${result.automation.email}; print queue: ${result.automation.print}.`);
      }
      await load();
    } catch (e) { setError(e.message); }
  }
  async function printReceipt(id) {
    try {
      const result = await api(`requests/${id}/print`, { method: "POST", body: JSON.stringify({}) });
      setMessage(`All project documents queued for local printing (${(result.jobs || []).length} documents).`);
      await load();
    } catch (e) { setError(e.message); }
  }
  if (!settings) return <section><p>{error || "Loading…"}</p></section>;
  return <section style={{ display: "grid", gap: 16 }}>
    <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 14, padding: 20 }}>
      <h2>{bn ? "Custom Project Pricing ও Delivery" : "Custom Project Pricing & Delivery"}</h2>
      {error && <p role="alert" style={{ color: "#b91c1c" }}>{error}</p>}
      {message && <p role="status" style={{ color: "#047857" }}>{message}</p>}
      <label style={{ display: "flex", gap: 8, margin: "12px 0" }}>
        <input type="checkbox" checked={!!settings.enabled} onChange={e => setSettings(v => ({ ...v, enabled: e.target.checked }))} />
        {bn ? "Custom Project Request চালু" : "Enable Custom Project Requests"}
      </label>
      <label style={{ display: "grid", gap: 6, maxWidth: 320 }}>
        {bn ? "প্রতি ঘণ্টার Development Rate (৳)" : "Development rate per hour (৳)"}
        <input type="number" min="0" value={settings.hourlyRate} onChange={e => setSettings(v => ({ ...v, hourlyRate: e.target.value }))} />
      </label>
      <label style={{ display: "grid", gap: 6, marginTop: 14 }}>
        Inside Dhaka delivery areas and rates (JSON)
        <textarea rows={16} spellCheck={false} value={insideJson} onChange={e => setInsideJson(e.target.value)} style={{ width: "100%", fontFamily: "monospace" }} />
      </label>
      <label style={{ display: "grid", gap: 6, marginTop: 14 }}>
        Outside Dhaka delivery areas and rates (JSON)
        <textarea rows={20} spellCheck={false} value={outsideJson} onChange={e => setOutsideJson(e.target.value)} style={{ width: "100%", fontFamily: "monospace" }} />
      </label>
      <button type="button" disabled={busy} onClick={save}>{busy ? "Saving…" : (bn ? "সেটিংস সংরক্ষণ করুন" : "Save Custom Project Settings")}</button>
      <p>{bn ? "Hourly rate, delivery area, option, time, fixed/range/app/weight rate—সব JSON settings থেকে পরিবর্তনযোগ্য।" : "You can customise every area, delivery option, time window, fixed/range/app/weight rate in these settings."}</p>
    </div>
    <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 14, padding: 20 }}>
      <h2>{bn ? "Porażka Customer Project Requests" : "Porażka Customer Project Requests"}</h2>
      {requests.map(item => <article key={item._id} style={{ borderTop: "1px solid #e5e7eb", padding: "14px 0", display: "grid", gap: 8 }}>
        <strong>{item.requestNumber} — {item.customer?.name || item.customer?.email || "Customer"}</strong>
        <p style={{ whiteSpace: "pre-wrap" }}>{item.idea}</p>
        <small>{item.delivery?.labelSnapshot} · Hourly snapshot ৳{item.hourlyRateSnapshot}</small>
        <small>Print: {item.printJob?.status || "not queued"} · Customer email: {item.confirmationEmailSentAt ? "sent" : item.confirmationEmailError ? "failed" : "not sent"}</small>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <select value={item.status} onChange={e => updateRequest(item._id, { status: e.target.value })}>
            {["submitted","reviewing","quoted","approved","building","ready","returned","cancelled"].map(v => <option key={v} value={v}>{v}</option>)}
          </select>
          <button type="button" onClick={() => printReceipt(item._id)} disabled={!["approved", "ready"].includes(item.status)}>Print All Documents</button>
          <input type="number" min="0" placeholder="Final hours" defaultValue={item.finalHours ?? ""} onBlur={e => e.target.value !== "" && updateRequest(item._id, { finalHours: Number(e.target.value) })} />
          <input type="number" min="0" placeholder="Return charge ৳" defaultValue={item.finalReturnCharge ?? ""} onBlur={e => e.target.value !== "" && updateRequest(item._id, { finalReturnCharge: Number(e.target.value) })} />
        </div>
        <textarea rows={2} placeholder="Admin notes" defaultValue={item.adminNotes || ""} onBlur={e => updateRequest(item._id, { adminNotes: e.target.value })} />
      </article>)}
      {!requests.length && <p>No project requests yet.</p>}
    </div>
  </section>;
}
