import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { authFetch } from "../utils/authSession";
import { MessageCircle, X, Send, RefreshCw } from "lucide-react";
import "./TeamMessaging.css";

const API = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "");

export default function TeamMessaging({ user }) {
  const userRole = String(user?.role || "").toLowerCase();
  const isAdmin = user?.isAdmin === true || userRole === "admin";
  const isModerator = userRole === "moderator";
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [moderators, setModerators] = useState([]);
  const [recipientId, setRecipientId] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const listRef = useRef(null);
  const [slot, setSlot] = useState(null);
  const lastId = messages.at(-1)?._id;

  // Scroll down on open and on each new message, not on every refresh.
  useEffect(() => {
    const list = listRef.current;
    if (open && list) list.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
  }, [open, lastId]);

  // On the home page the button sits above "View all products"; elsewhere it floats.
  useEffect(() => {
    const find = () => setSlot(document.getElementById("team-message-slot"));
    const observer = new MutationObserver(find);
    observer.observe(document.body, { childList: true, subtree: true });
    find();
    return () => observer.disconnect();
  }, []);

  const load = useCallback(async () => {
    try {
      const response = await authFetch(`${API}/api/site-control/messages`);
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "Could not load messages.");
      setMessages(data.messages || []);
      const ids = (data.messages || []).map(message => message._id).filter(Boolean);
      if (ids.length) {
        authFetch(`${API}/api/site-control/messages/read`, {
          method: "PATCH", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids }),
        }).catch(() => {});
      }
    } catch (e) { setError(e.message); }
  }, []);

  useEffect(() => {
    if (!open) return;
    load();
    const timer = window.setInterval(load, 15000);
    return () => window.clearInterval(timer);
  }, [open, load]);

  useEffect(() => {
    if (!open || !isAdmin) return;
    authFetch(`${API}/api/site-control/moderators`).then(r => r.json()).then(d => setModerators(d.moderators || [])).catch(() => {});
  }, [open, isAdmin]);

  const send = async (event) => {
    event.preventDefault();
    if (!body.trim()) return;
    setBusy(true); setError("");
    try {
      const response = await authFetch(`${API}/api/site-control/messages`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: body.trim(), ...(isAdmin && recipientId ? { recipientId } : {}) }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "Message could not be sent.");
      setBody("");
      await load();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  if (!isAdmin && !isModerator) return null;
  const unread = messages.filter(m => String(m.sender?._id || m.sender) !== String(user?._id || user?.id) && !(m.readBy || []).some(id => String(id) === String(user?._id || user?.id))).length;
  const launch = (
    <button className={slot ? "team-message-launch inline" : "team-message-launch"} type="button" onClick={() => setOpen(v => !v)} aria-label="Team messages">
      <MessageCircle size={19}/><span>Messages</span>{unread > 0 && <i>{unread}</i>}
    </button>
  );
  return <>
    {slot ? createPortal(launch, slot) : launch}
    {open && <section className="team-message-panel" aria-label="Team messages">
      <header><div><strong>{isAdmin ? "Admin ↔ Moderator" : "Message Admin"}</strong><small>{isAdmin ? "Broadcast or send privately" : "Your messages to Admin"}</small></div><button type="button" onClick={() => setOpen(false)} aria-label="Close"><X size={18}/></button></header>
      <div className="team-message-list" ref={listRef}>
        {messages.length === 0 && <p className="team-message-empty">No messages yet.</p>}
        {messages.map(m => {
          const mine = String(m.sender?._id || m.sender) === String(user?._id || user?.id);
          return <article key={m._id} className={mine ? "mine" : ""}>
            <small>{mine ? "You" : (m.sender?.name || "Team member")} {m.recipient?.name ? `→ ${m.recipient.name}` : (m.audience === "moderator" ? "→ All Moderators" : "→ Admin")}</small>
            <p>{m.body}</p><time>{new Date(m.createdAt).toLocaleString()}</time>
          </article>;
        })}
      </div>
      <form onSubmit={send}>
        {isAdmin && <select value={recipientId} onChange={e => setRecipientId(e.target.value)}><option value="">All Moderators</option>{moderators.map(m => <option key={m._id} value={m._id}>{m.name} — {m.email}</option>)}</select>}
        <textarea value={body} onChange={e => setBody(e.target.value)} placeholder={isAdmin ? "Write a message to moderators…" : "Write a message to Admin…"} rows={3} maxLength={5000}/>
        {error && <p className="team-message-error">{error}</p>}
        <button type="submit" disabled={busy || !body.trim()}><Send size={15}/>{busy ? "Sending…" : "Send message"}</button>
      </form>
    </section>}
  </>;
}
