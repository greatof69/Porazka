import React, { useEffect, useMemo, useState } from "react";
import { authFetch, getAuthUser } from "../utils/authSession";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function CustomProjectPage({ lang = "en" }) {
  const bn = lang === "bn";
  const [settings, setSettings] = useState(null);
  const [areaType, setAreaType] = useState("insideDhaka");
  const [areaId, setAreaId] = useState("");
  const [optionId, setOptionId] = useState("");
  const [idea, setIdea] = useState("");
  const [features, setFeatures] = useState("");
  const [customerComponents, setCustomerComponents] = useState(false);
  const [componentNotes, setComponentNotes] = useState("");
  const [budget, setBudget] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`${API}/api/custom-project/settings`)
      .then(r => r.json())
      .then(data => { if (data.success) setSettings(data.settings); })
      .catch(() => setMessage(bn ? "সেটিংস লোড করা যায়নি।" : "Could not load project settings."));
  }, [bn]);

  const areas = settings?.[areaType] || [];
  const selectedArea = areas.find(a => a.id === areaId) || areas.find(a => a.enabled);
  const options = (selectedArea?.options || []).filter(o => o.enabled);
  const selectedOption = options.find(o => o.id === optionId) || options[0];

  useEffect(() => {
    setAreaId(areas.find(a => a.enabled)?.id || "");
  }, [areaType, settings]);
  useEffect(() => {
    setOptionId(selectedArea?.options?.find(o => o.enabled)?.id || "");
  }, [areaId, settings]);

  const deliveryEstimate = useMemo(() => {
    if (!selectedOption) return "";
    if (selectedOption.pricingType === "fixed") return `৳${selectedOption.fixedPrice}`;
    if (selectedOption.pricingType === "range") return `৳${selectedOption.minPrice}–৳${selectedOption.maxPrice}`;
    if (selectedOption.pricingType === "app") return bn ? "অ্যাপের প্রকৃত ভাড়া অনুযায়ী" : "As per app fare";
    return bn ? "ওজন অনুযায়ী Admin নির্ধারিত" : "Weight-based rate set by Admin";
  }, [selectedOption, bn]);

  async function submit(e) {
    e.preventDefault();
    setMessage("");
    setBusy(true);
    try {
      const response = await authFetch(`${API}/api/custom-project/requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idea, features, customerComponents, componentNotes,
          budget: budget === "" ? null : Number(budget),
          delivery: { areaType, areaId: selectedArea?.id, optionId: selectedOption?.id }
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "Request could not be submitted.");
      setMessage((bn ? "আপনার অনুরোধ জমা হয়েছে। Request ID: " : "Request submitted. Request ID: ") + data.request.requestNumber);
      setIdea(""); setFeatures(""); setComponentNotes(""); setBudget("");
    } catch (err) { setMessage(err.message); }
    finally { setBusy(false); }
  }

  if (!settings) return <main className="pb-custom-project"><p>{bn ? "লোড হচ্ছে..." : "Loading custom project options…"}</p>{message && <p role="alert">{message}</p>}</main>;
  if (!settings.enabled) return <main className="pb-custom-project"><h1>{bn ? "কাস্টম প্রজেক্ট আপাতত বন্ধ" : "Custom project requests are currently closed."}</h1></main>;

  return <main className="pb-custom-project" style={{ maxWidth: 900, margin: "0 auto", padding: "28px 18px" }}>
    <header className="pb-custom-hero-copy">
      <span className="pb-custom-eyebrow">CUSTOM PROJECTS</span>
      <h1>{bn ? "আপনার রোবোটিক্স আইডিয়া বাস্তবায়ন করুন" : "Build Your Custom Robotics Project"}</h1>
      <p>{bn ? "প্রজেক্টের বিবরণ দিন। PreBotix টিম যাচাই করে কাজের সময় ও চূড়ান্ত মূল্য জানাবে।" : "Describe your idea. The PreBotix team will review it and confirm working hours and the final quote."}</p>
      <p><strong>{bn ? "ডেভেলপমেন্ট রেট:" : "Development rate:"}</strong> ৳{settings.hourlyRate} / {bn ? "ঘণ্টা" : "hour"} · {bn ? "কোনো অগ্রিম নয়; COD" : "No advance payment; COD"}</p>
    </header>
    <form onSubmit={submit} style={{ display: "grid", gap: 14, marginTop: 24 }}>
      <label>{bn ? "আপনার প্রজেক্ট আইডিয়া" : "Project idea"}<textarea required minLength={10} maxLength={5000} value={idea} onChange={e => setIdea(e.target.value)} rows={5} style={{ display: "block", width: "100%" }} /></label>
      <label>{bn ? "প্রয়োজনীয় ফিচার" : "Required features"}<textarea maxLength={3000} value={features} onChange={e => setFeatures(e.target.value)} rows={3} style={{ display: "block", width: "100%" }} /></label>
      <label><input type="checkbox" checked={customerComponents} onChange={e => setCustomerComponents(e.target.checked)} /> {bn ? "আমি নিজের কম্পোনেন্ট সরবরাহ করব" : "I will provide my own components"}</label>
      {customerComponents && <label>{bn ? "কম্পোনেন্টের বিবরণ" : "Component details"}<textarea value={componentNotes} onChange={e => setComponentNotes(e.target.value)} rows={2} style={{ display: "block", width: "100%" }} /></label>}
      <label>{bn ? "আপনার বাজেট (ঐচ্ছিক)" : "Your budget (optional)"}<input type="number" min="0" value={budget} onChange={e => setBudget(e.target.value)} /></label>
      <fieldset style={{ display: "grid", gap: 10 }}>
        <legend>{bn ? "রিটার্ন ডেলিভারি এলাকা" : "Return delivery area"}</legend>
        <select value={areaType} onChange={e => setAreaType(e.target.value)}>
          <option value="insideDhaka">{bn ? "ঢাকার ভিতরে" : "Inside Dhaka City Corporation"}</option>
          <option value="outsideDhaka">{bn ? "ঢাকার বাইরে" : "Outside Dhaka"}</option>
        </select>
        <select value={selectedArea?.id || ""} onChange={e => setAreaId(e.target.value)}>
          {areas.filter(a => a.enabled).map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <select value={selectedOption?.id || ""} onChange={e => setOptionId(e.target.value)}>
          {options.map(o => <option key={o.id} value={o.id}>{o.name} — {o.deliveryTime}</option>)}
        </select>
        {selectedOption && <p>{bn ? "আনুমানিক ডেলিভারি চার্জ:" : "Delivery charge:"} <strong>{deliveryEstimate}</strong></p>}
      </fieldset>
      <p>{bn ? "প্রথম Pickup Charge PreBotix বহন করবে। Return Delivery Charge Customer বহন করবেন। চূড়ান্ত চার্জ Admin নিশ্চিত করবেন।" : "PreBotix pays the initial pickup charge. The customer pays the return delivery charge. Admin confirms the final charge."}</p>
      <button type="submit" disabled={busy || !selectedArea || !selectedOption}>{busy ? (bn ? "জমা হচ্ছে…" : "Submitting…") : (bn ? "প্রজেক্ট রিকোয়েস্ট জমা দিন" : "Submit Project Request")}</button>
      {message && <p role="status">{message}</p>}
      {!getAuthUser() && <small>{bn ? "রিকোয়েস্ট জমা দিতে আগে লগইন করুন।" : "Please log in before submitting your request."}</small>}
    </form>
  </main>;
}
