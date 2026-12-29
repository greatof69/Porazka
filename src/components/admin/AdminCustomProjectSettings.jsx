import React, { useCallback, useEffect, useMemo, useState } from "react";
import { authFetch } from "../../utils/authSession";
import FormControls from "./FormControls";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
const STATUSES = [
  "submitted",
  "reviewing",
  "quoted",
  "approved",
  "building",
  "ready",
  "returned",
  "cancelled",
];

const styles = {
  page: { display: "grid", gap: 18, minWidth: 0, color: "var(--pb-text, #111827)" },
  hero: {
    padding: "24px 26px",
    borderRadius: 18,
    color: "#fff",
    background: "linear-gradient(125deg, #111827 0%, #1e3a5f 58%, #2563eb 100%)",
    boxShadow: "0 12px 30px rgba(15, 23, 42, .12)",
  },
  eyebrow: { fontSize: 11, fontWeight: 800, letterSpacing: "1.8px", opacity: .75, textTransform: "uppercase" },
  heroTitle: { margin: "8px 0 6px", fontSize: 25, lineHeight: 1.2 },
  heroText: { margin: 0, fontSize: 13, opacity: .8, maxWidth: 650, lineHeight: 1.6 },
  tabs: { display: "flex", flexWrap: "wrap", gap: 8, borderBottom: "1px solid #e5e7eb", paddingBottom: 10 },
  tab: { border: "1px solid #d1d5db", borderRadius: 9, padding: "9px 14px", background: "#fff", color: "#374151", fontWeight: 700, cursor: "pointer" },
  activeTab: { background: "#1d4ed8", color: "#fff", borderColor: "#1d4ed8" },
  stats: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 155px), 1fr))", gap: 12 },
  stat: { background: "#fff", border: "1px solid #e5e7eb", borderRadius: 14, padding: 16, minWidth: 0 },
  statLabel: { color: "#6b7280", fontSize: 12, fontWeight: 700 },
  statValue: { fontSize: 26, fontWeight: 800, marginTop: 7, lineHeight: 1.1 },
  panel: { background: "#fff", border: "1px solid #e5e7eb", borderRadius: 15, padding: 18, minWidth: 0 },
  panelTitle: { margin: 0, fontSize: 17, fontWeight: 800 },
  muted: { color: "#6b7280", fontSize: 12, lineHeight: 1.55 },
  toolbar: { display: "flex", flexWrap: "wrap", gap: 9, marginTop: 14 },
  input: { width: "100%", minWidth: 0, boxSizing: "border-box", padding: "10px 12px", border: "1px solid #d1d5db", borderRadius: 9, background: "#fff", color: "#111827", fontSize: 13 },
  button: { border: "1px solid #d1d5db", borderRadius: 9, background: "#fff", color: "#111827", padding: "9px 13px", fontWeight: 700, fontSize: 12, cursor: "pointer" },
  primary: { border: "1px solid #1d4ed8", borderRadius: 9, background: "#1d4ed8", color: "#fff", padding: "10px 14px", fontWeight: 700, fontSize: 12, cursor: "pointer" },
  request: { border: "1px solid #e5e7eb", borderRadius: 13, padding: 15, display: "grid", gap: 12, background: "#fff", minWidth: 0 },
  badge: { display: "inline-flex", alignItems: "center", borderRadius: 999, padding: "4px 9px", background: "#eff6ff", color: "#1d4ed8", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: ".4px" },
  fieldLabel: { display: "grid", gap: 6, color: "#4b5563", fontSize: 11, fontWeight: 700 },
  twoCol: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 210px), 1fr))", gap: 10 },
  notice: { borderRadius: 9, padding: "10px 12px", fontSize: 12, lineHeight: 1.5 },
};

function money(value) {
  if (value === null || value === undefined || value === "") return "—";
  const number = Number(value);
  return Number.isFinite(number) ? `৳${number.toLocaleString("en-BD")}` : "—";
}

function dateLabel(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString();
}

function statusColor(status) {
  if (["approved", "ready", "returned"].includes(status)) return { background: "#dcfce7", color: "#166534" };
  if (["cancelled"].includes(status)) return { background: "#fee2e2", color: "#991b1b" };
  if (["reviewing", "quoted", "building"].includes(status)) return { background: "#fef3c7", color: "#92400e" };
  return { background: "#eff6ff", color: "#1d4ed8" };
}

export default function AdminCustomProjectSettings({ lang = "en" }) {
  const bn = lang === "bn";
  const [settings, setSettings] = useState(null);
  const [insideJson, setInsideJson] = useState("[]");
  const [outsideJson, setOutsideJson] = useState("[]");
  const [requests, setRequests] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [activeView, setActiveView] = useState("overview");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState("");

  const api = useCallback(async (path, options = {}) => {
    const response = await authFetch(`${API}/api/custom-project/admin/${path}`, {
      ...options,
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || "Request failed.");
    return data;
  }, []);

  const load = useCallback(async () => {
    try {
      const [settingsResult, requestResult] = await Promise.all([
        api("settings"),
        api("requests"),
      ]);
      setSettings(settingsResult.settings);
      setInsideJson(JSON.stringify(settingsResult.settings.insideDhaka || [], null, 2));
      setOutsideJson(JSON.stringify(settingsResult.settings.outsideDhaka || [], null, 2));
      setRequests(Array.isArray(requestResult.requests) ? requestResult.requests : []);
      setError("");
    } catch (err) {
      setError(err.message || "Could not load Custom Project data.");
    }
  }, [api]);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const result = { total: requests.length, submitted: 0, active: 0, completed: 0 };
    requests.forEach((item) => {
      if (item.status === "submitted") result.submitted += 1;
      if (["reviewing", "quoted", "approved", "building"].includes(item.status)) result.active += 1;
      if (["ready", "returned"].includes(item.status)) result.completed += 1;
    });
    return result;
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const query = search.trim().toLowerCase();
    return requests.filter((item) => {
      const matchesStatus = statusFilter === "all" || item.status === statusFilter;
      const haystack = [
        item.requestNumber,
        item.customer?.name,
        item.customer?.email,
        item.customer?.phone,
        item.idea,
        item.features,
      ].filter(Boolean).join(" ").toLowerCase();
      return matchesStatus && (!query || haystack.includes(query));
    });
  }, [requests, search, statusFilter]);

  async function saveSettings() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const insideDhaka = JSON.parse(insideJson);
      const outsideDhaka = JSON.parse(outsideJson);
      if (!Array.isArray(insideDhaka) || !Array.isArray(outsideDhaka)) {
        throw new Error("Delivery areas must be JSON arrays.");
      }
      const result = await api("settings", {
        method: "PUT",
        body: JSON.stringify({
          enabled: settings.enabled,
          hourlyRate: Number(settings.hourlyRate),
          insideDhaka,
          outsideDhaka,
        }),
      });
      setSettings(result.settings);
      setInsideJson(JSON.stringify(result.settings.insideDhaka || [], null, 2));
      setOutsideJson(JSON.stringify(result.settings.outsideDhaka || [], null, 2));
      setMessage(bn ? "Custom Project সেটিংস সংরক্ষিত হয়েছে।" : "Custom Project settings saved.");
    } catch (err) {
      setError(err.message || "Could not save settings.");
    } finally {
      setBusy(false);
    }
  }

  async function updateRequest(id, patch) {
    setError("");
    setMessage("");
    try {
      const result = await api(`requests/${id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      if (result.automation) {
        setMessage(`Confirmation email: ${result.automation.email}; print queue: ${result.automation.print}.`);
      } else {
        setMessage(bn ? "রিকোয়েস্ট আপডেট হয়েছে।" : "Project request updated.");
      }
      await load();
    } catch (err) {
      setError(err.message || "Could not update request.");
    }
  }

  async function printReceipt(id) {
    setError("");
    setMessage("");
    try {
      const result = await api(`requests/${id}/print`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      setMessage(
        bn
          ? `প্রিন্টের জন্য ${(result.jobs || []).length}টি ডকুমেন্ট কিউ করা হয়েছে।`
          : ` ${(result.jobs || []).length} project document(s) queued for printing.`
      );
      await load();
    } catch (err) {
      setError(err.message || "Could not queue project documents.");
    }
  }

  if (!settings) {
    return (
      <section style={styles.page}>
        <div style={styles.panel}>
          <p>{error || (bn ? "লোড হচ্ছে…" : "Loading Custom Project management…")}</p>
          {error && <button style={styles.button} type="button" onClick={load}>{bn ? "আবার চেষ্টা করুন" : "Retry"}</button>}
        </div>
      </section>
    );
  }

  const views = [
    ["overview", bn ? "ওভারভিউ" : "Overview"],
    ["requests", bn ? "প্রজেক্ট রিকোয়েস্ট" : "Project Requests"],
    ["settings", bn ? "প্রাইসিং ও ডেলিভারি" : "Pricing & Delivery"],
  ];

  return (
    <section style={styles.page}>
        <FormControls />
      <header style={styles.hero}>
        <div style={styles.eyebrow}>PORAZKA / PROJECT OPERATIONS</div>
        <h2 style={styles.heroTitle}>{bn ? "কাস্টম প্রজেক্ট ম্যানেজমেন্ট" : "Custom Project Management"}</h2>
        <p style={styles.heroText}>
          {bn
            ? "কাস্টমার রিকোয়েস্ট যাচাই, প্রজেক্টের অগ্রগতি, খরচ, ডেলিভারি ও ডকুমেন্ট পরিচালনা করুন।"
            : "Review customer requests, manage project progress, confirm development and return-delivery charges, and prepare project documents."}
        </p>
      </header>

      <nav style={styles.tabs} aria-label="Custom Project sections">
        {views.map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveView(id)}
            style={{ ...styles.tab, ...(activeView === id ? styles.activeTab : {}) }}
          >
            {label}
            {id === "requests" ? ` (${requests.length})` : ""}
          </button>
        ))}
        <button type="button" style={{ ...styles.button, marginLeft: "auto" }} onClick={load}>
          {bn ? "রিফ্রেশ" : "Refresh"}
        </button>
      </nav>

      {error && <div role="alert" style={{ ...styles.notice, background: "#fee2e2", color: "#991b1b" }}>{error}</div>}
      {message && <div role="status" style={{ ...styles.notice, background: "#dcfce7", color: "#166534" }}>{message}</div>}

      {activeView === "overview" && (
        <>
          <div style={styles.stats}>
            {[
              [bn ? "মোট রিকোয়েস্ট" : "Total Requests", counts.total, "📋"],
              [bn ? "নতুন রিকোয়েস্ট" : "New Requests", counts.submitted, "🆕"],
              [bn ? "চলমান প্রজেক্ট" : "Active Projects", counts.active, "⚙️"],
              [bn ? "সম্পন্ন / রেডি" : "Ready / Returned", counts.completed, "✓"],
            ].map(([label, value, icon]) => (
              <div key={label} style={styles.stat}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <span style={styles.statLabel}>{label}</span>
                  <span aria-hidden="true">{icon}</span>
                </div>
                <div style={styles.statValue}>{value}</div>
              </div>
            ))}
          </div>

          <div style={styles.panel}>
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
              <div>
                <h3 style={styles.panelTitle}>{bn ? "সাম্প্রতিক রিকোয়েস্ট" : "Recent Project Requests"}</h3>
                <p style={styles.muted}>{bn ? "সর্বশেষ জমা হওয়া কাস্টম প্রজেক্টগুলো।" : "The latest customer-submitted project requests."}</p>
              </div>
              <button type="button" style={styles.primary} onClick={() => setActiveView("requests")}>
                {bn ? "সব রিকোয়েস্ট দেখুন" : "View all requests"}
              </button>
            </div>
            <div style={{ display: "grid", gap: 10, marginTop: 12 }}>
              {requests.slice(0, 5).map((item) => (
                <button
                  type="button"
                  key={item._id}
                  onClick={() => { setExpandedId(item._id); setActiveView("requests"); }}
                  style={{ textAlign: "left", border: "1px solid #e5e7eb", borderRadius: 11, padding: 13, background: "#fff", cursor: "pointer", color: "#111827" }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                    <strong>{item.requestNumber || "Project request"}</strong>
                    <span style={{ ...styles.badge, ...statusColor(item.status) }}>{item.status || "submitted"}</span>
                  </div>
                  <div style={{ fontSize: 13, marginTop: 6 }}>{item.customer?.name || item.customer?.email || "Customer"} · {String(item.idea || "").slice(0, 120)}</div>
                </button>
              ))}
              {!requests.length && <p style={styles.muted}>{bn ? "এখনো কোনো রিকোয়েস্ট আসেনি।" : "No project requests have been submitted yet."}</p>}
            </div>
          </div>
        </>
      )}

      {activeView === "requests" && (
        <div style={styles.panel}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
            <div>
              <h3 style={styles.panelTitle}>{bn ? "কাস্টমার প্রজেক্ট রিকোয়েস্ট" : "Customer Project Requests"}</h3>
              <p style={styles.muted}>{bn ? "রিকোয়েস্ট খুলে বিস্তারিত দেখুন এবং স্ট্যাটাস/চার্জ আপডেট করুন।" : "Open a request to review its details and update status or confirmed charges."}</p>
            </div>
          </div>

          <div style={styles.toolbar}>
            <input
              style={{ ...styles.input, flex: "1 1 240px" }}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={bn ? "Request ID, customer, phone বা idea দিয়ে খুঁজুন…" : "Search request ID, customer, phone or project idea…"}
            />
            <select style={{ ...styles.input, flex: "0 1 190px" }} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="all">{bn ? "সব স্ট্যাটাস" : "All statuses"}</option>
              {STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
            </select>
          </div>

          <div style={{ display: "grid", gap: 12, marginTop: 15 }}>
            {filteredRequests.map((item) => {
              const expanded = expandedId === item._id;
              const customerComponents = Boolean(item.customerComponents);
              return (
                <article key={item._id} style={styles.request}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10 }}>
                    <div style={{ minWidth: 0 }}>
                      <strong style={{ fontSize: 14 }}>{item.requestNumber || "Project request"}</strong>
                      <div style={{ fontSize: 13, marginTop: 4 }}>{item.customer?.name || "Customer"}</div>
                      <div style={styles.muted}>{item.customer?.email || "No email"}{item.customer?.phone ? ` · ${item.customer.phone}` : ""}</div>
                    </div>
                    <span style={{ ...styles.badge, ...statusColor(item.status) }}>{item.status || "submitted"}</span>
                  </div>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
                    <span style={styles.badge}>{customerComponents ? (bn ? "কাস্টমারের কম্পোনেন্ট" : "Customer provides components") : (bn ? "Porażka কম্পোনেন্ট" : "Porażka provides components")}</span>
                    {item.budget !== null && item.budget !== undefined && <span style={{ ...styles.badge, background: "#f3f4f6", color: "#374151" }}>{bn ? "বাজেট" : "Budget"}: {money(item.budget)}</span>}
                    {item.delivery?.labelSnapshot && <span style={{ ...styles.badge, background: "#f3f4f6", color: "#374151" }}>{item.delivery.labelSnapshot}</span>}
                  </div>

                  <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>
                    {String(item.idea || "").slice(0, expanded ? 5000 : 180)}
                    {!expanded && String(item.idea || "").length > 180 ? "…" : ""}
                  </p>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                    <button type="button" style={styles.button} onClick={() => setExpandedId(expanded ? "" : item._id)}>
                      {expanded ? (bn ? "বিস্তারিত বন্ধ করুন" : "Hide details") : (bn ? "বিস্তারিত দেখুন" : "View details")}
                    </button>
                    <label style={{ ...styles.fieldLabel, minWidth: 165 }}>
                      {bn ? "রিকোয়েস্ট স্ট্যাটাস" : "Request status"}
                      <select
                        style={styles.input}
                        value={item.status || "submitted"}
                        onChange={(event) => updateRequest(item._id, { status: event.target.value })}
                      >
                        {STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                      </select>
                    </label>
                    <button
                      type="button"
                      style={styles.primary}
                      onClick={() => printReceipt(item._id)}
                      disabled={!["approved", "ready"].includes(item.status)}
                      title={!["approved", "ready"].includes(item.status) ? "Available after approval or when ready" : ""}
                    >
                      {bn ? "ডকুমেন্ট প্রিন্ট" : "Print All Documents"}
                    </button>
                  </div>

                  {expanded && (
                    <div style={{ borderTop: "1px solid #e5e7eb", paddingTop: 13, display: "grid", gap: 13 }}>
                      <div style={styles.twoCol}>
                        <div><div style={styles.muted}>Required features</div><div style={{ fontSize: 13, whiteSpace: "pre-wrap" }}>{item.features || "—"}</div></div>
                        <div><div style={styles.muted}>Component notes</div><div style={{ fontSize: 13, whiteSpace: "pre-wrap" }}>{item.componentNotes || "—"}</div></div>
                        <div><div style={styles.muted}>Hourly rate snapshot</div><strong>{money(item.hourlyRateSnapshot)}</strong></div>
                        <div><div style={styles.muted}>Return delivery estimate / label</div><strong>{item.delivery?.labelSnapshot || "—"}</strong></div>
                        <div><div style={styles.muted}>Confirmation email</div><strong>{item.confirmationEmailSentAt ? "Sent" : item.confirmationEmailError ? "Failed" : "Not sent"}</strong></div>
                        <div><div style={styles.muted}>Print queue</div><strong>{item.printJob?.status || "Not queued"}</strong></div>
                        {item.createdAt && <div><div style={styles.muted}>Submitted</div><strong>{dateLabel(item.createdAt) || "—"}</strong></div>}
                      </div>

                      <div style={styles.twoCol}>
                        <label style={styles.fieldLabel}>
                          {bn ? "চূড়ান্ত কাজের ঘণ্টা" : "Final development hours"}
                          <input
                            style={styles.input}
                            type="number"
                            min="0"
                            step="0.5"
                            defaultValue={item.finalHours ?? ""}
                            placeholder="e.g. 8"
                            onBlur={(event) => {
                              if (event.target.value !== "" && Number(event.target.value) !== Number(item.finalHours)) {
                                updateRequest(item._id, { finalHours: Number(event.target.value) });
                              }
                            }}
                          />
                        </label>
                        <label style={styles.fieldLabel}>
                          {bn ? "চূড়ান্ত রিটার্ন ডেলিভারি চার্জ (৳)" : "Final return delivery charge (৳)"}
                          <input
                            style={styles.input}
                            type="number"
                            min="0"
                            defaultValue={item.finalReturnCharge ?? ""}
                            placeholder="e.g. 120"
                            onBlur={(event) => {
                              if (event.target.value !== "" && Number(event.target.value) !== Number(item.finalReturnCharge)) {
                                updateRequest(item._id, { finalReturnCharge: Number(event.target.value) });
                              }
                            }}
                          />
                        </label>
                      </div>

                      {item.finalHours !== null && item.finalHours !== undefined && (
                        <div style={{ ...styles.notice, background: "#eff6ff", color: "#1e40af" }}>
                          {bn ? "ঘণ্টা অনুযায়ী ডেভেলপমেন্ট চার্জ" : "Development charge based on confirmed hours"}:{" "}
                          <strong>{money(Number(item.finalHours) * Number(item.hourlyRateSnapshot || 0))}</strong>
                          <span style={{ opacity: .8 }}> ({item.finalHours}h × {money(item.hourlyRateSnapshot)}/h)</span>
                        </div>
                      )}

                      <label style={styles.fieldLabel}>
                        {bn ? "অ্যাডমিন নোট" : "Admin notes"}
                        <textarea
                          style={{ ...styles.input, resize: "vertical" }}
                          rows={3}
                          defaultValue={item.adminNotes || ""}
                          placeholder={bn ? "অভ্যন্তরীণ নোট লিখুন…" : "Add internal project notes…"}
                          onBlur={(event) => {
                            if (event.target.value !== (item.adminNotes || "")) {
                              updateRequest(item._id, { adminNotes: event.target.value });
                            }
                          }}
                        />
                      </label>
                    </div>
                  )}
                </article>
              );
            })}
            {!filteredRequests.length && <p style={styles.muted}>{bn ? "এই ফিল্টারে কোনো রিকোয়েস্ট পাওয়া যায়নি।" : "No project requests match this filter."}</p>}
          </div>
        </div>
      )}

      {activeView === "settings" && (
        <div style={styles.panel}>
          <div>
            <h3 style={styles.panelTitle}>{bn ? "প্রাইসিং ও ডেলিভারি সেটিংস" : "Pricing & Delivery Configuration"}</h3>
            <p style={styles.muted}>{bn ? "কাস্টম প্রজেক্ট চালু/বন্ধ, ঘণ্টাপ্রতি রেট এবং ডেলিভারি রেট কনফিগার করুন।" : "Control request availability, development hourly rate, delivery areas and delivery options."}</p>
          </div>

          <label style={{ display: "flex", alignItems: "center", gap: 9, margin: "18px 0", fontSize: 13, fontWeight: 700 }}>
            <input type="checkbox" checked={Boolean(settings.enabled)} onChange={(event) => setSettings((previous) => ({ ...previous, enabled: event.target.checked }))} />
            {bn ? "কাস্টম প্রজেক্ট রিকোয়েস্ট চালু" : "Accept new Custom Project requests"}
          </label>

          <label style={{ ...styles.fieldLabel, maxWidth: 340 }}>
            {bn ? "প্রতি ঘণ্টার ডেভেলপমেন্ট রেট (৳)" : "Development rate per hour (BDT)"}
            <input
              style={styles.input}
              type="number"
              min="0"
              value={settings.hourlyRate ?? 0}
              onChange={(event) => setSettings((previous) => ({ ...previous, hourlyRate: event.target.value }))}
            />
          </label>

          <div style={{ display: "grid", gap: 13, marginTop: 18 }}>
            <label style={styles.fieldLabel}>
              {bn ? "ঢাকার ভিতরের ডেলিভারি এরিয়া ও রেট (JSON)" : "Inside Dhaka delivery areas and rates (JSON)"}
              <textarea rows={14} spellCheck={false} value={insideJson} onChange={(event) => setInsideJson(event.target.value)} style={{ ...styles.input, fontFamily: "monospace", fontWeight: 400 }} />
            </label>
            <label style={styles.fieldLabel}>
              {bn ? "ঢাকার বাইরের ডেলিভারি এরিয়া ও রেট (JSON)" : "Outside Dhaka delivery areas and rates (JSON)"}
              <textarea rows={18} spellCheck={false} value={outsideJson} onChange={(event) => setOutsideJson(event.target.value)} style={{ ...styles.input, fontFamily: "monospace", fontWeight: 400 }} />
            </label>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 9, marginTop: 16 }}>
            <button type="button" style={styles.primary} disabled={busy} onClick={saveSettings}>
              {busy ? (bn ? "সংরক্ষণ হচ্ছে…" : "Saving…") : (bn ? "সেটিংস সংরক্ষণ করুন" : "Save Settings")}
            </button>
            <button type="button" style={styles.button} onClick={() => { setInsideJson(JSON.stringify(settings.insideDhaka || [], null, 2)); setOutsideJson(JSON.stringify(settings.outsideDhaka || [], null, 2)); }}>
              {bn ? "পরিবর্তন বাতিল" : "Reset unsaved changes"}
            </button>
          </div>
          <p style={styles.muted}>{bn ? "প্রতিটি এরিয়া, অপশন, সময় এবং fixed/range/app/weight rate JSON settings থেকে নিয়ন্ত্রণ করা যায়।" : "Each area, delivery option, delivery time, and fixed/range/app/weight pricing rule is configurable through these JSON settings."}</p>
        </div>
      )}
    </section>
  );
}
