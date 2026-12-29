import React, { useCallback, useEffect, useRef, useState } from "react";
import { authFetch, getAuthUser } from "../utils/authSession";
import { Pencil, Save, X, ImagePlus } from "lucide-react";
import "./AdminVisualEditor.css";

const API = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "");
const CONTENT_EVENT = "porazka:site-content-updated";

function getStableElementKey(element) {
  const parts = [];
  let node = element;
  while (node && node !== document.body && parts.length < 8) {
    let part = node.tagName.toLowerCase();
    if (node.id) { part += `#${node.id}`; parts.unshift(part); break; }
    const stable = node.getAttribute("data-visual-key") || node.getAttribute("data-testid");
    if (stable) part += `[data-visual-key="${stable}"]`;
    else {
      const parent = node.parentElement;
      if (parent) {
        const siblings = [...parent.children].filter(x => x.tagName === node.tagName);
        if (siblings.length > 1) part += `:nth-of-type(${siblings.indexOf(node) + 1})`;
      }
    }
    parts.unshift(part);
    node = node.parentElement;
  }
  const route = window.location.pathname.replace(/\/+$/, "") || "/";
  return `${route}|${parts.join(">")}`;
}

function applyContentOverrides(content) {
  Object.entries(content || {}).forEach(([key, value]) => {
    if (key.startsWith("section|")) {
      const [, route, sectionId] = key.split("|");
      if (route !== (window.location.pathname.replace(/\/+$/, "") || "/")) return;
      const host = document.querySelector("main");
      if (!host || host.querySelector(`[data-porazka-section="${sectionId}"]`)) return;
      const section = document.createElement("section");
      section.dataset.porazkaSection = sectionId;
      section.dataset.visualKey = sectionId;
      section.className = "porazka-admin-added-section";
      section.textContent = value;
      host.appendChild(section);
      return;
    }
    const split = key.indexOf("|");
    if (split < 0 || key.slice(0, split) !== (window.location.pathname.replace(/\/+$/, "") || "/")) return;
    const selector = key.slice(split + 1);
    try {
      const element = document.querySelector(selector);
      if (element && !element.isContentEditable && element.dataset.visualEditing !== "1" && element.textContent !== value) {
        element.textContent = value;
      }
    } catch {}
  });
}

export default function AdminVisualEditor({ user, onSettingsChanged }) {
  const authUser = user || getAuthUser();
  const role = String(authUser?.role || "").toLowerCase();
  const isAdmin = authUser?.isAdmin === true || role === "admin";
  const [enabled, setEnabled] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const contentRef = useRef({});
  const activeRef = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!isAdmin) return;
    let live = true;
    fetch(`${API}/api/site-control/public`).then(r => r.json()).then(data => {
      if (!live || !data.success) return;
      contentRef.current = data.content || {};
      applyContentOverrides(contentRef.current);
    }).catch(() => {});
    return () => { live = false; };
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin || !enabled) return;
    const observer = new MutationObserver(() => applyContentOverrides(contentRef.current));
    observer.observe(document.body, { childList: true, characterData: true, subtree: true });
    const onClick = (event) => {
      if (event.target.closest("[data-visual-editor-ui]")) return;
      const logo = event.target.closest(".brand img.logo, img.logo, .brand-icon img");
      if (logo) {
        event.preventDefault(); event.stopPropagation(); fileRef.current?.click(); return;
      }
      const element = event.target.closest("h1,h2,h3,h4,h5,h6,p,span,small,strong,em,a,button,label,li,section");
      if (!element || element.closest("input,textarea,select,[contenteditable=true],nav form,.admin-dashboard,.moderator-dashboard")) return;
      if (!element.textContent.trim() || element.children.length > 1 || element.querySelector("svg,img")) return;
      event.preventDefault(); event.stopPropagation();
      if (activeRef.current && activeRef.current !== element) activeRef.current.blur();
      activeRef.current = element;
      element.dataset.visualEditing = "1";
      element.dataset.visualOriginal = element.textContent;
      element.contentEditable = "true";
      element.spellcheck = true;
      element.style.outline = "2px dashed #8b5cf6";
      element.focus();
      const save = async () => {
        if (element.dataset.visualEditing !== "1") return;
        const next = element.textContent.trim();
        const key = getStableElementKey(element);
        const previousContent = contentRef.current;
        if (next && next !== (element.dataset.visualOriginal || "")) {
          contentRef.current = { ...contentRef.current, [key]: next };
          window.dispatchEvent(new CustomEvent(CONTENT_EVENT, { detail: { content: contentRef.current } }));
        }
        element.contentEditable = "false";
        element.removeAttribute("contenteditable");
        element.style.outline = "";
        delete element.dataset.visualEditing;
        const old = element.dataset.visualOriginal || "";
        delete element.dataset.visualOriginal;
        activeRef.current = null;
        if (!next || next === old) { element.textContent = old; return; }
        setSaving(true); setNotice("");
        try {
          const response = await authFetch(`${API}/api/site-control/content`, {
            method: "PUT", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ key, value: next }),
          });
          const data = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(data.message || "Could not save website text.");
          contentRef.current = data.content || { ...contentRef.current, [key]: next };
          window.dispatchEvent(new CustomEvent(CONTENT_EVENT, { detail: { content: contentRef.current } }));
          setNotice("Saved");
        } catch (error) { contentRef.current = previousContent; window.dispatchEvent(new CustomEvent(CONTENT_EVENT, { detail: { content: previousContent } })); element.textContent = old; setNotice(error.message); }
        finally { setSaving(false); }
      };
      const onKey = (e) => {
        if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); element.blur(); }
        if (e.key === "Escape") { element.textContent = element.dataset.visualOriginal || ""; element.blur(); }
      };
      element.addEventListener("blur", save, { once: true });
      element.addEventListener("keydown", onKey);
      element.addEventListener("blur", () => element.removeEventListener("keydown", onKey), { once: true });
    };
    document.addEventListener("click", onClick, true);
    return () => { observer.disconnect(); document.removeEventListener("click", onClick, true); };
  }, [isAdmin, enabled]);

  const addTextSection = async () => {
    const value = window.prompt("Enter the new website text section:");
    if (!value?.trim()) return;
    const sectionId = `section-${Date.now()}`;
    const route = window.location.pathname.replace(/\/+$/, "") || "/";
    const key = `section|${route}|${sectionId}`;
    setSaving(true); setNotice("");
    try {
      const response = await authFetch(`${API}/api/site-control/content`, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, value: value.trim() }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "Could not add the section.");
      contentRef.current = data.content || { ...contentRef.current, [key]: value.trim() };
      window.dispatchEvent(new CustomEvent(CONTENT_EVENT, { detail: { content: contentRef.current } }));
      applyContentOverrides(contentRef.current);
      setNotice("New text section added");
    } catch (error) { setNotice(error.message); }
    finally { setSaving(false); }
  };

  const uploadLogo = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const form = new FormData(); form.append("image", file);
    setSaving(true); setNotice("");
    try {
      const response = await authFetch(`${API}/api/admin/storefront-settings/upload/logo`, { method: "POST", body: form });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "Logo upload failed.");
      const updatedSettings = data.settings;
      if (!updatedSettings?.general?.logo) throw new Error("Logo upload response did not include the saved logo.");
      onSettingsChanged?.(updatedSettings);
      setNotice("Logo updated");
    } catch (error) { setNotice(error.message); }
    finally { setSaving(false); }
  };

  const isDashboardRoute = /^\/(admin|moderator|business-control)(\/|$)/i.test(window.location.pathname);
  if (!isAdmin || isDashboardRoute) return null;
  return <>
    <div className="admin-visual-editor" data-visual-editor-ui>
      <button type="button" className={enabled ? "active" : ""} onClick={() => { setEnabled(v => !v); setNotice(""); }}>
        <Pencil size={16}/>{enabled ? "Exit Edit Mode" : "Edit Website"}
      </button>
      {saving && <span><Save size={14}/> Saving…</span>}
      {notice && <span role="status">{notice}</span>}
      {enabled && <>
        <button type="button" onClick={addTextSection}>＋ Add Text Section</button>
        <small>Click any heading, text, button label or logo to edit. Enter saves; Shift+Enter adds a line.</small>
      </>}
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden onChange={uploadLogo}/>
    </div>
  </>;
}
