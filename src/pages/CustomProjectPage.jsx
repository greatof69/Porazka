import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight, CircuitBoard, Cpu, Lightbulb, ShieldCheck, Truck,
  Clock3, Wallet, PackageCheck, Sparkles, MapPin, CheckCircle2,
} from "lucide-react";
import { authFetch, getAuthUser } from "../utils/authSession";
import "./CustomProjectPage.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
const CUSTOM_PROJECT_SETTINGS_CACHE_KEY = "prebotix-custom-project-settings-cache-v1";

function readCachedCustomProjectSettings() {
  try {
    const cached = localStorage.getItem(CUSTOM_PROJECT_SETTINGS_CACHE_KEY);
    if (!cached) return null;
    const parsed = JSON.parse(cached);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

export default function CustomProjectPage({ lang = "en" }) {
  const bn = lang === "bn";
  const [authUser, setAuthUser] = useState(() => getAuthUser());
  const currentRole = String(authUser?.role || "").toLowerCase();
  const isAdminUser = authUser?.isAdmin === true || currentRole === "admin";
  const [settings, setSettings] = useState(readCachedCustomProjectSettings);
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
    const syncAuthUser = () => setAuthUser(getAuthUser());
    window.addEventListener("prebotix:user-updated", syncAuthUser);
    window.addEventListener("prebotix:session-expired", syncAuthUser);
    return () => {
      window.removeEventListener("prebotix:user-updated", syncAuthUser);
      window.removeEventListener("prebotix:session-expired", syncAuthUser);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    fetch(`${API}/api/custom-project/settings`, { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error("Could not load project settings.");
        return response.json();
      })
      .then(data => {
        if (!data.success || !data.settings) return;

        setSettings(data.settings);
        try {
          localStorage.setItem(
            CUSTOM_PROJECT_SETTINGS_CACHE_KEY,
            JSON.stringify(data.settings)
          );
        } catch {
          // The page remains usable when browser storage is unavailable.
        }
      })
      .catch(error => {
        if (error.name === "AbortError") return;
        if (!readCachedCustomProjectSettings()) {
          setMessage(bn ? "সেটিংস লোড করা যায়নি।" : "Could not load project settings.");
        }
      });

    return () => controller.abort();
  }, [bn]);

  const areas = settings?.[areaType] || [];
  const selectedArea = areas.find(a => a.id === areaId) || areas.find(a => a.enabled);
  const options = (selectedArea?.options || []).filter(o => o.enabled);
  const selectedOption = options.find(o => o.id === optionId) || options[0];

  useEffect(() => { setAreaId(areas.find(a => a.enabled)?.id || ""); }, [areaType, settings]);
  useEffect(() => { setOptionId(selectedArea?.options?.find(o => o.enabled)?.id || ""); }, [areaId, settings]);

  const deliveryEstimate = useMemo(() => {
    if (!selectedOption) return "";
    if (selectedOption.pricingType === "fixed") return `৳${selectedOption.fixedPrice}`;
    if (selectedOption.pricingType === "range") return `৳${selectedOption.minPrice}–৳${selectedOption.maxPrice}`;
    if (selectedOption.pricingType === "app") return bn ? "অ্যাপের প্রকৃত ভাড়া অনুযায়ী" : "As per app fare";
    return bn ? "ওজন অনুযায়ী Admin নির্ধারিত" : "Weight-based rate set by Admin";
  }, [selectedOption, bn]);

  async function submit(e) {
    e.preventDefault(); setMessage(""); setBusy(true);
    try {
      const response = await authFetch(`${API}/api/custom-project/requests`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idea, features, customerComponents, componentNotes,
          budget: budget === "" ? null : Number(budget),
          delivery: { areaType, areaId: selectedArea?.id, optionId: selectedOption?.id },
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "Request could not be submitted.");
      setMessage((bn ? "আপনার অনুরোধ জমা হয়েছে। Request ID: " : "Request submitted. Request ID: ") + data.request.requestNumber);
      setIdea(""); setFeatures(""); setComponentNotes(""); setBudget("");
    } catch (err) { setMessage(err.message); }
    finally { setBusy(false); }
  }

  const benefits = [
    { icon: Lightbulb, title: bn ? "আপনার আইডিয়া" : "Your Idea, Your Way", desc: bn ? "আপনার প্রয়োজন অনুযায়ী কাস্টম ডিজাইন" : "A design shaped around your exact requirements." },
    { icon: Cpu, title: bn ? "ইঞ্জিনিয়ারিং সহায়তা" : "Engineering Support", desc: bn ? "কম্পোনেন্ট নির্বাচন থেকে তৈরি পর্যন্ত" : "Guidance from component selection to assembly." },
    { icon: ShieldCheck, title: bn ? "যাচাইকৃত কাজ" : "Careful Build Process", desc: bn ? "পরিকল্পনা ও যাচাইয়ের মাধ্যমে তৈরি" : "A considered process with review and testing." },
    { icon: Truck, title: bn ? "নিরাপদ রিটার্ন" : "Return Delivery", desc: bn ? "চূড়ান্ত কাজ শেষে আপনার ঠিকানায়" : "Your completed project delivered to your address." },
  ];

  if (!settings) return <main className="pb-custom-project"><div className="pb-custom-loading">{bn ? "কাস্টম প্রজেক্ট অপশন লোড হচ্ছে…" : "Loading custom project options…"}{message && <p role="alert">{message}</p>}</div></main>;
  if (!settings.enabled) return <main className="pb-custom-project"><div className="pb-custom-closed"><Sparkles /><h1>{bn ? "কাস্টম প্রজেক্ট আপাতত বন্ধ" : "Custom project requests are currently closed."}</h1></div></main>;

  return (
    <main className="pb-custom-project pb-custom-page">
      <section className="pb-custom-hero">
        <div className="pb-custom-hero-copy">
          <span className="pb-custom-eyebrow"><Sparkles size={14} /> {bn ? "PORAZKA কাস্টম স্টুডিও" : "PORAZKA CUSTOM STUDIO"}</span>
          <h1>{bn ? <>আপনার কল্পনা থেকে তৈরি হোক <span>বাস্তব রোবোটিক্স</span></> : <>Turn Your Idea Into <span>Real Robotics</span></>}</h1>
          <p>{bn ? "আপনার রোবট বা ইলেকট্রনিক্স প্রজেক্টের ধারণা জানান। আমাদের টিম পরিকল্পনা, ডেভেলপমেন্ট সময় এবং চূড়ান্ত কোটেশন নিশ্চিত করবে।" : "Tell us what you want to build. Our team will review your concept, estimate the development time, and confirm a clear final quote."}</p>
          <div className="pb-custom-hero-pills"><span><Clock3 size={15} /> {bn ? "ঘণ্টাভিত্তিক মূল্য" : "Hourly development"}</span><span><Wallet size={15} /> {bn ? "কোনো অগ্রিম নয়" : "No advance payment"}</span></div>
          {!isAdminUser && <a className="pb-custom-cta" href="#custom-request">{bn ? "প্রজেক্ট শুরু করুন" : "Start Your Project"}<ArrowRight size={17} /></a>}
        </div>
        <div className="pb-custom-hero-art" aria-hidden="true"><div className="pb-custom-orbit pb-custom-orbit-one"/><div className="pb-custom-orbit pb-custom-orbit-two"/><CircuitBoard className="pb-custom-circuit"/><Cpu className="pb-custom-cpu"/><span className="pb-custom-art-tag">IDEA → PROTOTYPE</span></div>
        <div className="pb-custom-hero-glow" />
      </section>

      <section className="pb-custom-rate-strip">
        <div><span className="pb-custom-rate-icon"><Clock3 /></span><div><small>{bn ? "ডেভেলপমেন্ট রেট" : "DEVELOPMENT RATE"}</small><strong>৳{settings.hourlyRate}<em> / {bn ? "ঘণ্টা" : "hour"}</em></strong></div></div>
        <p>{bn ? "প্রজেক্টের আকার ও কাজের সময় অনুযায়ী চূড়ান্ত ডেভেলপমেন্ট চার্জ নির্ধারিত হবে।" : "Final development cost is based on the confirmed hours required for your project."}</p>
        <span className="pb-custom-cod"><CheckCircle2 size={16}/>{bn ? "COD · অগ্রিম নেই" : "COD · No upfront payment"}</span>
      </section>

      <section className="pb-custom-benefits">
        <div className="pb-custom-section-heading"><span>{bn ? "কেন Porażka" : "WHY PORAŻKA"}</span><h2>{bn ? "আইডিয়া থেকে বাস্তব প্রজেক্ট" : "From Concept to Creation"}</h2><p>{bn ? "আপনার প্রজেক্ট তৈরির প্রতিটি ধাপে আমরা পাশে থাকব।" : "Thoughtful support at every stage of bringing your project to life."}</p></div>
        <div className="pb-custom-benefit-grid">{benefits.map(({icon: Icon,title,desc})=><article className="pb-custom-benefit" key={title}><div className="pb-custom-benefit-icon"><Icon size={25}/></div><h3>{title}</h3><p>{desc}</p></article>)}</div>
      </section>

      {!isAdminUser && <section className="pb-custom-request" id="custom-request">
        <div className="pb-custom-form-intro"><span className="pb-custom-form-kicker">01 / {bn ? "আপনার প্রজেক্ট" : "YOUR PROJECT"}</span><h2>{bn ? "আপনি কী তৈরি করতে চান?" : "What would you like to build?"}</h2><p>{bn ? "নিচের ফর্মটি পূরণ করুন। আপনার তথ্য দেখে আমাদের টিম পরবর্তী ধাপ জানাবে।" : "Share a few details below. Our team will review your request and get back with the next steps."}</p><div className="pb-custom-form-note"><ShieldCheck size={19}/><span>{bn ? "আপনার অনুরোধ যাচাইয়ের পরেই চূড়ান্ত মূল্য জানানো হবে।" : "Your final quote is confirmed only after our team reviews the request."}</span></div></div>
        <form className="pb-custom-form" onSubmit={submit}>
          <div className="pb-custom-form-heading"><div><span>{bn ? "রিকোয়েস্ট ফর্ম" : "PROJECT REQUEST FORM"}</span><h3>{bn ? "প্রজেক্টের বিবরণ" : "Project details"}</h3></div><span className="pb-custom-step-badge">STEP 01</span></div>
          <label className="pb-custom-field pb-custom-field-full"><span>{bn ? "প্রজেক্টের আইডিয়া *" : "Project idea *"}</span><textarea required minLength={10} maxLength={5000} value={idea} onChange={e=>setIdea(e.target.value)} rows={4} placeholder={bn ? "আপনি কী ধরনের রোবট বা ডিভাইস তৈরি করতে চান?" : "Describe the robot, device, or solution you have in mind…"}/><small>{bn ? "কমপক্ষে ১০ অক্ষর লিখুন" : "At least 10 characters"}</small></label>
          <label className="pb-custom-field pb-custom-field-full"><span>{bn ? "প্রয়োজনীয় ফিচার" : "Required features"}</span><textarea maxLength={3000} value={features} onChange={e=>setFeatures(e.target.value)} rows={3} placeholder={bn ? "যেমন: obstacle avoidance, Bluetooth control…" : "e.g. obstacle avoidance, Bluetooth control, line following…"}/></label>
          <div className="pb-custom-choice-wrap"><span className="pb-custom-field-label">{bn ? "কম্পোনেন্ট কে সরবরাহ করবে?" : "Who will provide the components?"}</span><div className="pb-custom-choice-grid">
            <button type="button" className={`pb-custom-choice ${!customerComponents?"is-selected":""}`} onClick={()=>setCustomerComponents(false)}><span className="pb-custom-choice-icon"><PackageCheck/></span><span><strong>{bn ? "Porażka সরবরাহ করবে" : "Porażka supplies"}</strong><small>{bn ? "কম্পোনেন্টসহ সম্পূর্ণ প্রজেক্ট" : "Complete build with components"}</small></span><i>{!customerComponents&&<CheckCircle2 size={18}/>}</i></button>
            <button type="button" className={`pb-custom-choice ${customerComponents?"is-selected":""}`} onClick={()=>setCustomerComponents(true)}><span className="pb-custom-choice-icon"><Cpu/></span><span><strong>{bn ? "আমি সরবরাহ করব" : "I will provide"}</strong><small>{bn ? "নিজের কম্পোনেন্ট দিয়ে তৈরি" : "Build using my own components"}</small></span><i>{customerComponents&&<CheckCircle2 size={18}/>}</i></button>
          </div></div>
          {customerComponents&&<label className="pb-custom-field pb-custom-field-full"><span>{bn ? "কম্পোনেন্টের বিবরণ" : "Component details"}</span><textarea value={componentNotes} onChange={e=>setComponentNotes(e.target.value)} rows={2} placeholder={bn ? "কম্পোনেন্টের নাম ও পরিমাণ লিখুন…" : "List the components and quantities you already have…"}/><small>{bn ? "আপনার কম্পোনেন্ট আনার প্রাথমিক Pickup Charge Porażka বহন করবে।" : "Porażka covers the initial pickup charge for your components."}</small></label>}
          <label className="pb-custom-field"><span>{bn ? "আপনার বাজেট (ঐচ্ছিক)" : "Your budget (optional)"}</span><div className="pb-custom-input-with-icon"><Wallet size={17}/><input type="number" min="0" value={budget} onChange={e=>setBudget(e.target.value)} placeholder={bn ? "যেমন ৫০০০" : "e.g. 5000"}/><em>BDT</em></div></label>
          <div className="pb-custom-delivery-block"><div className="pb-custom-delivery-title"><MapPin size={18}/><div><strong>{bn ? "রিটার্ন ডেলিভারি" : "Return delivery"}</strong><small>{bn ? "তৈরি প্রজেক্টটি কোথায় পাঠাতে হবে?" : "Where should we send your completed project?"}</small></div></div>
            <div className="pb-custom-delivery-grid"><label className="pb-custom-field"><span>{bn ? "এলাকা" : "Area"}</span><select value={areaType} onChange={e=>setAreaType(e.target.value)}><option value="insideDhaka">{bn ? "ঢাকার ভিতরে" : "Inside Dhaka City Corporation"}</option><option value="outsideDhaka">{bn ? "ঢাকার বাইরে" : "Outside Dhaka"}</option></select></label>
              <label className="pb-custom-field"><span>{bn ? "জেলা / এলাকা" : "District / area"}</span><select value={selectedArea?.id||""} onChange={e=>setAreaId(e.target.value)}>{areas.filter(a=>a.enabled).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
              <label className="pb-custom-field pb-custom-field-full"><span>{bn ? "ডেলিভারি অপশন" : "Delivery option"}</span><select value={selectedOption?.id||""} onChange={e=>setOptionId(e.target.value)}>{options.map(o=><option key={o.id} value={o.id}>{o.name} — {o.deliveryTime}</option>)}</select></label>
            </div>
            {selectedOption&&<div className="pb-custom-delivery-estimate"><span>{bn ? "আনুমানিক রিটার্ন চার্জ" : "Estimated return charge"}</span><strong>{deliveryEstimate}</strong><small>{bn ? "চূড়ান্ত চার্জ Admin নিশ্চিত করবেন।" : "Final charge will be confirmed by our team."}</small></div>}
          </div>
          <div className="pb-custom-payment-note"><Truck size={19}/><p>{bn ? "প্রথম Pickup Charge Porażka বহন করবে। Return Delivery Charge Customer বহন করবেন। কোনো অগ্রিম পেমেন্ট লাগবে না।" : "Porażka pays the initial pickup charge. You pay the return delivery charge after the build. No advance payment is required."}</p></div>
          {!getAuthUser()&&<p className="pb-custom-login-hint">{bn ? "রিকোয়েস্ট জমা দিতে আগে লগইন করুন।" : "Please log in before submitting your request."}</p>}
          <button className="pb-custom-submit" type="submit" disabled={busy||!selectedArea||!selectedOption}>{busy?(bn?"জমা হচ্ছে…":"Submitting request…"):(bn?"কাস্টম প্রজেক্ট রিকোয়েস্ট জমা দিন":"Submit custom project request")}<ArrowRight size={18}/></button>
          {message&&<p className="pb-custom-message" role="status">{message}</p>}
        </form>
      </section>}

      <section className="pb-custom-steps"><div className="pb-custom-section-heading"><span>{bn ? "সহজ প্রক্রিয়া" : "SIMPLE PROCESS"}</span><h2>{bn ? "যেভাবে কাজ এগোবে" : "How Your Project Moves Forward"}</h2><p>{bn ? "রিকোয়েস্ট থেকে ডেলিভারি—ধাপে ধাপে পরিষ্কার প্রক্রিয়া।" : "A clear, step-by-step process from your first request to delivery."}</p></div><div className="pb-custom-step-grid">{[
        ["01",bn?"আইডিয়া জমা দিন":"Submit your idea",bn?"প্রজেক্টের বিবরণ ও কম্পোনেন্ট অপশন জানান।":"Tell us your concept and component preference."],
        ["02",bn?"কোটেশন নিশ্চিত করুন":"Review your quote",bn?"আমরা কাজের ঘণ্টা, ডেভেলপমেন্ট চার্জ ও রিটার্ন চার্জ জানাব।":"We confirm the hours, development cost, and return delivery charge."],
        ["03",bn?"তৈরি ও ডেলিভারি":"Build & delivery",bn?"আপনার সম্মতির পর প্রজেক্ট তৈরি করে পাঠানো হবে।":"After your approval, we build and dispatch your project."]
      ].map(([n,t,d])=><article className="pb-custom-step" key={n}><span>{n}</span><h3>{t}</h3><p>{d}</p></article>)}</div></section>
      {!isAdminUser && <section className="pb-custom-bottom-cta"><div><h2>{bn ? "আপনার পরবর্তী রোবোটিক্স আইডিয়া কী?" : "Ready to build something extraordinary?"}</h2><p>{bn ? "আজই আপনার কাস্টম প্রজেক্ট রিকোয়েস্ট জমা দিন।" : "Share your idea and let’s make it real with Porażka."}</p></div><a className="pb-custom-cta" href="#custom-request">{bn ? "শুরু করুন" : "Get started"}<ArrowRight size={17}/></a></section>}
    </main>
  );
}
