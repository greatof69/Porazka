import { useEffect, useState } from "react";
import { authFetch, getAuthUser, saveAuthUser } from "../utils/authSession";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function CustomerProfilePanel({ lang, onProfileUpdated }) {
  const bn = lang === "bn";
  const t = (en, bnText) => bn ? bnText : en;
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [addressDraft, setAddressDraft] = useState(null);
  const [passwords, setPasswords] = useState({ currentPassword: "", newPassword: "" });
  const [emailDraft, setEmailDraft] = useState("");
  const [emailOtp, setEmailOtp] = useState("");
  const [emailCurrentPassword, setEmailCurrentPassword] = useState("");
  const [emailStep, setEmailStep] = useState(false);

  const request = async (path, options = {}) => {
    const response = await authFetch(`${API}/api/customer${path}`, options);
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || data.error || `Request failed (${response.status})`);
    return data;
  };

  const syncAuthUser = (nextProfile) => {
    const current = getAuthUser();
    if (!current || !nextProfile) return;
    saveAuthUser({ ...current, name: nextProfile.name ?? current.name, email: nextProfile.email ?? current.email, phone: nextProfile.phone ?? current.phone, profilePictureUrl: nextProfile.profilePictureUrl ?? current.profilePictureUrl });
  };

  useEffect(() => {
    let active = true;

    const loadProfile = async () => {
      try {
        const response = await authFetch(`${API}/api/customer/profile`);
        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(data.message || data.error || `Request failed (${response.status})`);
        }

        if (!active) return;
        setProfile(data.profile);
        setEmailDraft(data.profile?.email || "");
        setError("");
      } catch (e) {
        if (active) setError(e.message);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadProfile();
    return () => {
      active = false;
    };
  }, []);

  const saveProfile = async (event) => {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const data = await request("/profile", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: profile.name, phone: profile.phone })
      });
      setProfile(data.profile);
      syncAuthUser(data.profile);
      onProfileUpdated?.(data.profile);
      setMessage(t("Profile updated.", "প্রোফাইল আপডেট হয়েছে।"));
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  const uploadPicture = async (event) => {
    const file = event.target.files?.[0]; event.target.value = "";
    if (!file) return;
    const body = new FormData(); body.append("profilePicture", file);
    setBusy(true); setError(""); setMessage("");
    try {
      const data = await request("/profile/picture", { method: "POST", body });
      setProfile(data.profile);
      syncAuthUser(data.profile);
      onProfileUpdated?.(data.profile);
      setMessage(t("Profile picture updated.", "প্রোফাইল ছবি আপডেট হয়েছে।"));
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  const saveAddress = async (event) => {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const editing = Boolean(addressDraft.id);
      const data = await request(editing ? `/addresses/${addressDraft.id}` : "/addresses", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(addressDraft)
      });
      setProfile(data.profile); setAddressDraft(null);
      setMessage(t("Address saved.", "ঠিকানা সংরক্ষণ হয়েছে।"));
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  const deleteAddress = async (id) => {
    if (!window.confirm(t("Delete this address?", "এই ঠিকানাটি মুছে ফেলবেন?"))) return;
    setBusy(true); setError(""); setMessage("");
    try { const data = await request(`/addresses/${id}`, { method: "DELETE" }); setProfile(data.profile); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  const setDefault = async (id) => {
    setBusy(true); setError("");
    try { const data = await request(`/addresses/${id}/default`, { method: "PATCH" }); setProfile(data.profile); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  const changePassword = async (event) => {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      await request("/password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(passwords) });
      setPasswords({ currentPassword: "", newPassword: "" });
      setMessage(t("Password changed. Please sign in again if requested.", "পাসওয়ার্ড পরিবর্তন হয়েছে। প্রয়োজনে আবার লগইন করুন।"));
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  const requestEmailOtp = async (event) => {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      await request("/email/request", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ newEmail: emailDraft, currentPassword: emailCurrentPassword }) });
      setEmailStep(true); setMessage(t("Verification code sent to the new email.", "নতুন ইমেইলে যাচাইকরণ কোড পাঠানো হয়েছে।"));
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  const verifyEmail = async (event) => {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const data = await request("/email/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ newEmail: emailDraft, otp: emailOtp }) });
      if (data.profile) { setProfile(data.profile); syncAuthUser(data.profile); onProfileUpdated?.(data.profile); }
      setEmailStep(false); setEmailOtp(""); setEmailCurrentPassword("");
      setMessage(t("Email updated.", "ইমেইল আপডেট হয়েছে।"));
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  if (loading) return <p>{t("Loading profile...", "প্রোফাইল লোড হচ্ছে...")}</p>;
  if (!profile) return <p className="form-error" role="alert">{error || t("Could not load profile.", "প্রোফাইল লোড করা যায়নি।")}</p>;

  const blankAddress = () => ({ id: "", label: "Home", fullName: profile.name || "", phone: profile.phone || "", addressLine: "", city: "", postalCode: "", country: "Bangladesh", isDefault: !(profile.addresses || []).length });

  return <div className="customer-profile-management">
    <h3>{t("Profile settings", "প্রোফাইল সেটিংস")}</h3>
    <form className="account-form" onSubmit={saveProfile}>
      <label>{t("Full name", "পূর্ণ নাম")}<input value={profile.name || ""} maxLength={100} required onChange={e => setProfile(p => ({...p, name:e.target.value}))}/></label>
      <label>{t("Phone", "মোবাইল")}<input value={profile.phone || ""} maxLength={30} onChange={e => setProfile(p => ({...p, phone:e.target.value}))}/></label>
      <label>{t("Profile picture", "প্রোফাইল ছবি")}<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={busy} onChange={uploadPicture}/></label>
      {profile.profilePictureUrl && <img src={profile.profilePictureUrl} alt="Profile" style={{width:76,height:76,borderRadius:"50%",objectFit:"cover"}}/>}
      <button className="button button-primary" disabled={busy}>{t("Save profile", "প্রোফাইল সংরক্ষণ")}</button>
    </form>
    <h3>{t("Saved addresses", "সংরক্ষিত ঠিকানা")}</h3>
    {(profile.addresses || []).map(a => <article className="account-order-card" key={a.id}>
      <strong>{a.label} {a.isDefault ? `— ${t("Default", "ডিফল্ট")}` : ""}</strong>
      <p>{a.fullName} · {a.phone}<br/>{a.addressLine}, {a.city}{a.postalCode ? ` ${a.postalCode}` : ""}, {a.country}</p>
      <button type="button" className="account-text-button" onClick={() => setAddressDraft({...a})}>{t("Edit", "সম্পাদনা")}</button>{" "}
      {!a.isDefault && <button type="button" className="account-text-button" disabled={busy} onClick={() => setDefault(a.id)}>{t("Make default", "ডিফল্ট করুন")}</button>}{" "}
      <button type="button" className="account-text-button" disabled={busy} onClick={() => deleteAddress(a.id)}>{t("Delete", "মুছুন")}</button>
    </article>)}
    {(profile.addresses || []).length < 10 && <button type="button" className="button button-outline" onClick={() => setAddressDraft(blankAddress())}>{t("Add address", "নতুন ঠিকানা")}</button>}
    {addressDraft && <form className="account-form" onSubmit={saveAddress}>
      <h4>{addressDraft.id ? t("Edit address", "ঠিকানা সম্পাদনা") : t("New address", "নতুন ঠিকানা")}</h4>
      {[
        ["label","Label"],["fullName","Full name"],["phone","Phone"],["addressLine","Address"],["city","City"],["postalCode","Postal code"],["country","Country"]
      ].map(([key,label]) => <label key={key}>{t(label, ({Label:"নাম", "Full name":"পূর্ণ নাম",Phone:"মোবাইল",Address:"ঠিকানা",City:"শহর","Postal code":"পোস্টাল কোড",Country:"দেশ"})[label])}
        <input required={!["postalCode"].includes(key)} maxLength={key==="addressLine"?300: key==="fullName"?100: key==="label"?40:100} value={addressDraft[key] || ""} onChange={e => setAddressDraft(p => ({...p,[key]:e.target.value}))}/>
      </label>)}
      <label><input type="checkbox" checked={Boolean(addressDraft.isDefault)} onChange={e => setAddressDraft(p => ({...p,isDefault:e.target.checked}))}/>{t("Set as default", "ডিফল্ট ঠিকানা করুন")}</label>
      <button className="button button-primary" disabled={busy}>{t("Save address", "ঠিকানা সংরক্ষণ")}</button>
      <button type="button" className="button button-outline" onClick={() => setAddressDraft(null)}>{t("Cancel", "বাতিল")}</button>
    </form>}
    <h3>{t("Change email", "ইমেইল পরিবর্তন")}</h3>
    {!emailStep ? <form className="account-form" onSubmit={requestEmailOtp}>
      <label>{t("New email", "নতুন ইমেইল")}<input type="email" required value={emailDraft} onChange={e => setEmailDraft(e.target.value)}/></label>
      <label>{t("Current password", "বর্তমান পাসওয়ার্ড")}<input type="password" required autoComplete="current-password" value={emailCurrentPassword} onChange={e => setEmailCurrentPassword(e.target.value)}/></label>
      <button className="button button-outline" disabled={busy || emailDraft.toLowerCase() === (profile.email || "").toLowerCase()}>{t("Send verification code", "যাচাইকরণ কোড পাঠান")}</button>
    </form> : <form className="account-form" onSubmit={verifyEmail}>
      <label>{t("Email OTP", "ইমেইল OTP")}<input required inputMode="numeric" maxLength={6} value={emailOtp} onChange={e => setEmailOtp(e.target.value.replace(/\D/g,"").slice(0,6))}/></label>
      <button className="button button-primary" disabled={busy}>{t("Verify email", "ইমেইল যাচাই")}</button>
    </form>}
    <h3>{t("Change password", "পাসওয়ার্ড পরিবর্তন")}</h3>
    <form className="account-form" onSubmit={changePassword}>
      <label>{t("Current password", "বর্তমান পাসওয়ার্ড")}<input type="password" required autoComplete="current-password" value={passwords.currentPassword} onChange={e => setPasswords(p => ({...p,currentPassword:e.target.value}))}/></label>
      <label>{t("New password", "নতুন পাসওয়ার্ড")}<input type="password" required minLength={8} maxLength={72} autoComplete="new-password" value={passwords.newPassword} onChange={e => setPasswords(p => ({...p,newPassword:e.target.value}))}/></label>
      <button className="button button-outline" disabled={busy}>{t("Update password", "পাসওয়ার্ড আপডেট")}</button>
    </form>
    {(error || message) && <p className={error ? "form-error" : "account-message"} role={error ? "alert" : "status"}>{error || message}</p>}
  </div>;
}
