import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { authFetch, getAuthUser } from "../utils/authSession";
import { API, isAdmin } from "../utils/formAccess";

// Product, cart and order data is edited through its own tools, never overridden here.
const SKIP = ".pb-editor,.product-card,.product-detail-page,.cart-panel,.checkout-panel,[class*=dashboard],script,style,textarea";
const SHARED = "header,nav,footer";
const texts = new WeakMap();
const images = new WeakMap();

function keyFor(el, type, original) {
  const scope = el.closest(SHARED) ? "all" : window.location.pathname.replace(/\/+$/, "");
  const input = `${scope}|${type}|${original}`;
  let a = 2166136261, b = 5381;
  for (let i = 0; i < input.length; i++) {
    a = Math.imul(a ^ input.charCodeAt(i), 16777619);
    b = Math.imul(b, 33) ^ input.charCodeAt(i);
  }
  return `v_${(a >>> 0).toString(36)}_${(b >>> 0).toString(36)}`;
}

// Remember what React rendered, so an override can be re-applied or reverted.
function textState(node) {
  let state = texts.get(node);
  if (!state || node.nodeValue !== state.shown) {
    state = { original: node.nodeValue, shown: node.nodeValue };
    texts.set(node, state);
  }
  return state;
}

function imageState(el) {
  const background = el.tagName !== "IMG";
  const value = background ? el.style.backgroundImage || getComputedStyle(el).backgroundImage : el.getAttribute("src");
  let state = images.get(el);
  if (!state || value !== state.shown) {
    const original = background ? /url\(["']?(.*?)["']?\)/.exec(value)?.[1] : value;
    if (!original) return null;
    state = { original, shown: value, value, background };
    images.set(el, state);
  }
  return state;
}

function setImage(el, state, url) {
  if (state.background) {
    el.style.backgroundImage = state.value.replace(/url\(["']?.*?["']?\)/, `url("${url}")`);
    state.shown = el.style.backgroundImage;
  } else {
    el.removeAttribute("srcset");
    el.setAttribute("src", url);
    state.shown = url;
  }
}

function apply(content) {
  if (!Object.keys(content).length) return;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement;
    if (!node.nodeValue.trim() || el.closest(SKIP) || el.textContent.includes("৳")) continue;
    const state = textState(node);
    const next = content[keyFor(el, "t", state.original)] ?? state.original;
    if (node.nodeValue !== next) node.nodeValue = state.shown = next;
  }
  if (!Object.values(content).some((v) => v.startsWith("http"))) return;
  for (const el of document.body.querySelectorAll("*")) {
    if (el.closest(SKIP)) continue;
    const state = imageState(el);
    const url = state && content[keyFor(el, "i", state.original)];
    if (url && !state.shown.includes(url)) setImage(el, state, url);
  }
}

export default function VisualEditor({ onSettingsChanged }) {
  const { pathname } = useLocation();
  const [admin, setAdmin] = useState(() => isAdmin(getAuthUser()));
  const [content, setContent] = useState({});
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(null);
  const [status, setStatus] = useState("");
  const file = useRef(null);
  const target = useRef(null);

  useEffect(() => {
    const sync = () => { const next = isAdmin(getAuthUser()); setAdmin(next); if (!next) setEditing(false); };
    window.addEventListener("prebotix:user-updated", sync);
    fetch(`${API}/api/site-control/public`).then((r) => r.json()).then((d) => setContent(d.content || {})).catch(() => {});
    return () => window.removeEventListener("prebotix:user-updated", sync);
  }, []);

  useEffect(() => {
    let frame = 0;
    const run = () => { frame = 0; apply(content); };
    const observer = new MutationObserver(() => { frame ||= requestAnimationFrame(run); });
    observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["src", "class"] });
    run();
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [content, pathname]);

  useEffect(() => {
    document.body.classList.toggle("pb-editing", editing);
    window.dispatchEvent(new Event("pb:edit-mode"));
    if (!editing) return undefined;
    const pick = (event) => {
      if (event.target.closest(".pb-editor")) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.target.closest(SKIP)) return setStatus("Edit product and order data with the product editor or dashboard.");
      const point = document.caretPositionFromPoint?.(event.clientX, event.clientY);
      let node = point?.offsetNode;
      if (node?.nodeType !== 3 || !event.target.contains(node) || !node.nodeValue.trim()) {
        node = [...event.target.childNodes].find((n) => n.nodeType === 3 && n.nodeValue.trim());
      }
      if (node?.parentElement.textContent.includes("৳")) return setStatus("Prices are edited in the product editor or dashboard settings.");
      if (node) {
        const range = document.createRange();
        range.selectNodeContents(node);
        const box = range.getBoundingClientRect();
        const state = textState(node);
        setStatus("");
        return setDraft({ key: keyFor(node.parentElement, "t", state.original), value: node.nodeValue, top: box.top, left: box.left, width: box.width });
      }
      const logo = event.target.closest("img.logo, .brand-icon img");
      if (logo) { target.current = "logo"; return file.current.click(); }
      // Find an image under the pointer, including one beneath an overlay or in a background.
      for (const el of document.elementsFromPoint(event.clientX, event.clientY)) {
        if (el.closest(SKIP)) continue;
        const state = imageState(el);
        if (state) {
          target.current = keyFor(el, "i", state.original);
          return file.current.click();
        }
      }
      setStatus("Nothing editable there.");
    };
    const block = (event) => { if (!event.target.closest(".pb-editor")) event.preventDefault(); };
    document.addEventListener("click", pick, true);
    document.addEventListener("submit", block, true);
    return () => {
      document.removeEventListener("click", pick, true);
      document.removeEventListener("submit", block, true);
    };
  }, [editing]);

  async function save(key, value) {
    setStatus("Saving...");
    try {
      const response = await authFetch(`${API}/api/site-control/content`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key, value }) });
      if (!response.ok) throw new Error((await response.json()).message);
      setContent((current) => ({ ...current, [key]: value }));
      setDraft(null);
      setStatus("Saved");
    } catch (error) { setStatus(error.message || "Not saved. Try again."); }
  }

  async function upload(event) {
    const image = event.target.files[0];
    event.target.value = "";
    if (!image) return;
    if (!/^image\/(jpeg|png|webp|gif)$/.test(image.type) || image.size > 5 * 1024 * 1024) return setStatus("Use a JPG, PNG, WEBP or GIF up to 5 MB.");
    const body = new FormData();
    body.append("image", image);
    setStatus("Uploading...");
    const isLogo = target.current === "logo";
    try {
      const response = await authFetch(`${API}/api/${isLogo ? "admin/storefront-settings/upload/logo" : "site-control/image"}`, { method: "POST", body });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message);
      if (isLogo) { onSettingsChanged?.(data.settings); setStatus("Logo updated"); }
      else await save(target.current, data.url);
    } catch (error) { setStatus(error.message || "Upload failed. Try again."); }
  }

  async function addSection() {
    const value = window.prompt("Enter the new website text section:")?.trim();
    if (!value) return;
    const key = `section|${window.location.pathname.replace(/\/+$/, "") || "/"}|section-${Date.now()}`;
    await save(key, value);
    window.dispatchEvent(new CustomEvent("porazka:site-content-updated", { detail: { content: { ...content, [key]: value } } }));
  }

  if (!admin) return null;
  const box = { position: "fixed", zIndex: 2147483647, background: "#fff", color: "#111", border: "2px solid #2563eb", borderRadius: 8, padding: 8 };
  return (
    <div className="pb-editor">
      {editing && <style>{"body.pb-editing *:hover:not(:has(*:hover)){outline:2px dashed #2563eb;cursor:text}"}</style>}
      <div style={{ ...box, left: 12, bottom: 12, maxWidth: "70vw" }}>
        <button type="button" onClick={() => { setEditing(!editing); setDraft(null); setStatus(""); }}>{editing ? "Exit Visual Edit Mode" : "Visual Edit Mode"}</button>
        {editing && <button type="button" onClick={addSection} style={{ marginLeft: 8 }}>Add Text Section</button>}
        <span role="status" style={{ marginLeft: status ? 8 : 0 }}>{status}</span>
      </div>
      {draft && (
        <div style={{ ...box, top: Math.max(8, Math.min(draft.top, window.innerHeight - 140)), left: Math.max(8, Math.min(draft.left, window.innerWidth - 300)) }}>
          <textarea autoFocus aria-label="Edit text" value={draft.value} style={{ display: "block", width: Math.min(Math.max(draft.width, 270), window.innerWidth - 40), minHeight: 70, color: "#111" }}
            onChange={(e) => setDraft({ ...draft, value: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === "Escape") setDraft(null);
              if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); save(draft.key, draft.value); }
            }} />
          <button type="button" onClick={() => save(draft.key, draft.value)}>Save</button>{" "}
          <button type="button" onClick={() => setDraft(null)}>Cancel</button>
        </div>
      )}
      <input ref={file} type="file" hidden accept="image/jpeg,image/png,image/webp,image/gif" onChange={upload} />
    </div>
  );
}
