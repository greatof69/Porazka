import { useEffect, useState } from "react";
import { authFetch } from "../../utils/authSession";
import { API } from "../../utils/formAccess";

const forms = [["customFormEnabled", "Custom Order Form"], ["contactFormEnabled", "Contact Form"]];

export default function FormControls() {
  const [values, setValues] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    fetch(`${API}/api/site-control/public`).then((r) => r.json()).then(setValues)
      .catch(() => setError("Could not load form settings. Refresh to retry."));
  }, []);
  async function toggle(field, checked) {
    setError("");
    try {
      const response = await authFetch(`${API}/api/site-control/forms`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ [field]: checked }) });
      if (!response.ok) throw new Error();
      setValues((v) => ({ ...v, [field]: checked }));
    } catch { setError("The setting was not saved. Try again."); }
  }
  return (
    <fieldset style={{ marginBottom: 16, padding: 16, border: "1px solid currentColor", borderRadius: 8 }}>
      <legend>Customer forms</legend>
      {values && forms.map(([field, label]) => (
        <label key={field} style={{ display: "block", padding: 4 }}>
          <input type="checkbox" checked={values[field] !== false} onChange={(e) => toggle(field, e.target.checked)} /> {label} enabled
        </label>
      ))}
      {error && <p role="alert">{error}</p>}
    </fieldset>
  );
}
