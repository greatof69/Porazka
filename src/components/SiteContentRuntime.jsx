import { useEffect } from "react";
import "./AdminVisualEditor.css";

const API = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "");

const applied = new WeakMap();

function applyOverrides(content, routePath) {
  const fullPath = window.location.pathname.replace(/\/+$/, "") || "/";
  Object.entries(content || {}).forEach(([key, value]) => {
    if (key.startsWith("section|")) {
      const [, route, sectionId] = key.split("|");
      if (route !== routePath && route !== fullPath) return;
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
    if (split < 0 || ![routePath, fullPath].includes(key.slice(0, split))) return;
    try {
      const element = document.querySelector(key.slice(split + 1));
      const done = element && element.firstChild && applied.get(element);
      if (element && !(done && done.node === element.firstChild && done.value === value) && element.textContent !== value) {
        element.textContent = value;
        applied.set(element, { node: element.firstChild, value });
      }
    } catch {}
  });
}

export default function SiteContentRuntime({ routePath }) {
  useEffect(() => {
    let active = true;
    let content = {};
    let observer;
    fetch(`${API}/api/site-control/public`)
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        if (!active || !data?.success) return;
        content = data.content || {};
        applyOverrides(content, routePath);
        const onContentUpdated = (event) => {
          content = event.detail?.content || content;
          applyOverrides(content, routePath);
        };
        observer = new MutationObserver(() => applyOverrides(content, routePath));
        observer.observe(document.body, { childList: true, characterData: true, subtree: true });
        window.addEventListener("porazka:site-content-updated", onContentUpdated);
        observer.__contentUpdateHandler = onContentUpdated;
      })
      .catch(() => {});
    return () => {
      active = false;
      observer?.disconnect();
      if (observer?.__contentUpdateHandler) window.removeEventListener("porazka:site-content-updated", observer.__contentUpdateHandler);
    };
  }, [routePath]);
  return null;
}
