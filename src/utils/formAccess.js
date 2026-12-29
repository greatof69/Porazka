import { useEffect, useState } from "react";
import { getAuthUser } from "./authSession";

export const API = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "");
export const isAdmin = (user) => user?.isAdmin === true || user?.role === "admin";

export function useFormAccess(field) {
  const [user, setUser] = useState(getAuthUser);
  const [enabled, setEnabled] = useState(true);
  const [editing, setEditing] = useState(() => document.body.classList.contains("pb-editing"));
  useEffect(() => {
    const syncUser = () => setUser(getAuthUser());
    const syncEdit = () => setEditing(document.body.classList.contains("pb-editing"));
    window.addEventListener("prebotix:user-updated", syncUser);
    window.addEventListener("pb:edit-mode", syncEdit);
    fetch(`${API}/api/site-control/public`).then((r) => r.json())
      .then((d) => setEnabled(d[field] !== false && (field !== "customFormEnabled" || d.orderFormsEnabled !== false))).catch(() => {});
    return () => {
      window.removeEventListener("prebotix:user-updated", syncUser);
      window.removeEventListener("pb:edit-mode", syncEdit);
    };
  }, [field]);
  const admin = isAdmin(user);
  const locked = admin || !enabled;
  return { admin, locked, inert: locked && !editing, note: admin ? "Preview only. Admin accounts cannot submit this form." : !enabled ? "This form is temporarily unavailable." : "" };
}
