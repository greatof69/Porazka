import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { authFetch, logoutAuthSession } from "../../utils/authSession";
import "./business-control.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
const copy = {
  en: {
    title: "Business Control Center", subtitle: "Delegate operations. Keep accountability and approvals under control.",
    overview: "Overview", departments: "Departments", employees: "Employees", tasks: "Tasks", approvals: "Approvals", audit: "Audit trail",
    refresh: "Refresh", logout: "Sign out", loading: "Loading secure business workspace…", retry: "Try again",
    activeEmployees: "Active employees", departmentsCount: "Departments", openTasks: "Open tasks", overdueTasks: "Overdue tasks", pendingApprovals: "Pending approvals",
    financeNotice: "Financial dashboards remain disabled until the ledger, payment reconciliation and opening balances are implemented and verified. No estimated profit is shown.",
    seed: "Initialize 15 departments", departmentCode: "Department code", departmentName: "Department name", createDepartment: "Create department",
    onboard: "Onboard employee", email: "Existing verified account email", employeeCode: "Employee code", jobTitle: "Job title", department: "Department", accessRole: "Access role", addEmployee: "Add employee",
    registeredOnly: "Employees must first register and verify their email through the existing PreBotix account system. This form does not create passwords or bypass verification.",
    taskTitle: "Task title", taskDescription: "Instructions / expected result", assignee: "Assign to employee", dueAt: "Deadline", priority: "Priority", createTask: "Assign task",
    submit: "Submit for review", verify: "Verify", revise: "Request revision", completionNote: "Completion note", evidenceUrl: "HTTPS evidence link (optional)",
    approvalTitle: "Approval request", category: "Category", reason: "Business reason", amount: "Amount (BDT)", requestApproval: "Submit approval request",
    approve: "Approve", reject: "Reject", decisionNote: "Decision note", noData: "No records yet.", noPermission: "Your employee role does not have access to this section.",
    owner: "Owner", employee: "Employee", manager: "Manager", auditor: "Auditor", status: "Status", action: "Action", due: "Due", assigned: "Assigned to", created: "Created",
    error: "Something went wrong.", success: "Saved successfully.", search: "Search", roleLabels: {coo:"COO",department_manager:"Department manager",finance_manager:"Finance manager",inventory_manager:"Inventory manager",sales_manager:"Sales manager",hr_manager:"HR manager",auditor:"Internal auditor",supervisor:"Supervisor",employee:"Employee"},
    categories: {expense:"Expense",purchase:"Purchase",refund:"Refund",pricing:"Pricing",supplier:"Supplier",staffing:"Staffing",contract:"Contract",other:"Other"},
  },
  bn: {
    title: "বিজনেস কন্ট্রোল সেন্টার", subtitle: "দায়িত্ব ভাগ করে দিন, কিন্তু জবাবদিহি ও অনুমোদন নিজের নিয়ন্ত্রণে রাখুন।",
    overview: "সারসংক্ষেপ", departments: "বিভাগ", employees: "কর্মী", tasks: "কাজ", approvals: "অনুমোদন", audit: "অডিট লগ",
    refresh: "রিফ্রেশ", logout: "লগআউট", loading: "নিরাপদ বিজনেস ওয়ার্কস্পেস লোড হচ্ছে…", retry: "আবার চেষ্টা করুন",
    activeEmployees: "সক্রিয় কর্মী", departmentsCount: "বিভাগ", openTasks: "চলমান কাজ", overdueTasks: "সময় পেরোনো কাজ", pendingApprovals: "অপেক্ষমাণ অনুমোদন",
    financeNotice: "Ledger, payment reconciliation ও opening balance যাচাই সম্পন্ন না হওয়া পর্যন্ত আর্থিক Dashboard চালু হবে না। অনুমানভিত্তিক লাভ দেখানো হবে না।",
    seed: "১৫টি বিভাগ তৈরি করুন", departmentCode: "বিভাগের কোড", departmentName: "বিভাগের নাম", createDepartment: "বিভাগ তৈরি",
    onboard: "কর্মী নিয়োগ", email: "আগে থেকে যাচাইকৃত অ্যাকাউন্টের ইমেইল", employeeCode: "কর্মী কোড", jobTitle: "পদবি", department: "বিভাগ", accessRole: "অ্যাক্সেস রোল", addEmployee: "কর্মী যুক্ত করুন",
    registeredOnly: "কর্মীকে আগে PreBotix-এ নিবন্ধন করে ইমেইল যাচাই করতে হবে। এই ফর্ম পাসওয়ার্ড তৈরি বা যাচাইকরণ এড়িয়ে যায় না।",
    taskTitle: "কাজের শিরোনাম", taskDescription: "নির্দেশনা / প্রত্যাশিত ফলাফল", assignee: "কর্মীকে দায়িত্ব দিন", dueAt: "শেষ সময়", priority: "অগ্রাধিকার", createTask: "কাজ বরাদ্দ করুন",
    submit: "রিভিউয়ের জন্য জমা", verify: "যাচাই করুন", revise: "সংশোধন চাইুন", completionNote: "কাজের বিবরণ", evidenceUrl: "HTTPS প্রমাণের লিংক (ঐচ্ছিক)",
    approvalTitle: "অনুমোদনের অনুরোধ", category: "ধরন", reason: "ব্যবসায়িক কারণ", amount: "পরিমাণ (BDT)", requestApproval: "অনুমোদনের অনুরোধ জমা",
    approve: "অনুমোদন", reject: "প্রত্যাখ্যান", decisionNote: "সিদ্ধান্তের নোট", noData: "এখনো কোনো রেকর্ড নেই।", noPermission: "আপনার কর্মী রোলে এই অংশ দেখার অনুমতি নেই।",
    owner: "মালিক", employee: "কর্মী", manager: "ম্যানেজার", auditor: "অডিটর", status: "অবস্থা", action: "কাজ", due: "শেষ সময়", assigned: "দায়িত্বপ্রাপ্ত", created: "তৈরি",
    error: "সমস্যা হয়েছে।", success: "সফলভাবে সংরক্ষিত হয়েছে।", search: "খুঁজুন", roleLabels: {coo:"COO",department_manager:"বিভাগীয় ম্যানেজার",finance_manager:"ফাইন্যান্স ম্যানেজার",inventory_manager:"ইনভেন্টরি ম্যানেজার",sales_manager:"সেলস ম্যানেজার",hr_manager:"HR ম্যানেজার",auditor:"অভ্যন্তরীণ অডিটর",supervisor:"সুপারভাইজার",employee:"কর্মী"},
    categories: {expense:"খরচ",purchase:"ক্রয়",refund:"রিফান্ড",pricing:"মূল্য",supplier:"সরবরাহকারী",staffing:"কর্মী",contract:"চুক্তি",other:"অন্যান্য"},
  },
};

const roleOptions = ["coo","department_manager","finance_manager","inventory_manager","sales_manager","hr_manager","auditor","supervisor","employee"];
const categories = ["expense","purchase","refund","pricing","supplier","staffing","contract","other"];
const statusLabel = (value) => String(value || "").replaceAll("_", " ");

async function api(path, options = {}) {
  const response = await authFetch(`${API}/api/business-control${path}`, {
    ...options,
    headers: { ...(options.headers || {}), ...(options.body ? { "Content-Type": "application/json" } : {}) },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.message || `Request failed (${response.status})`);
  return body.data;
}

function Field({ label, children }) {
  return <label className="bc-field"><span>{label}</span>{children}</label>;
}

export default function BusinessControlDashboard({ lang = "en" }) {
  const t = copy[lang === "bn" ? "bn" : "en"];
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [overview, setOverview] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [approvals, setApprovals] = useState([]);
  const [audit, setAudit] = useState([]);
  const [tab, setTab] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [departmentForm, setDepartmentForm] = useState({ code: "", name: "" });
  const [employeeForm, setEmployeeForm] = useState({ email: "", employeeCode: "", jobTitle: "", departmentId: "", accessRole: "employee" });
  const [taskForm, setTaskForm] = useState({ title: "", description: "", departmentId: "", assignedTo: "", dueAt: "", priority: "normal" });
  const [approvalForm, setApprovalForm] = useState({ title: "", category: "expense", reason: "", amount: "" });
  const [taskNotes, setTaskNotes] = useState({});
  const [approvalNotes, setApprovalNotes] = useState({});

  const isOwner = profile?.kind === "owner";
  const accessRole = profile?.accessRole || "employee";
  const canAssign = isOwner || ["coo","department_manager","supervisor"].includes(accessRole);
  const canSeeEmployees = isOwner || ["coo","hr_manager","auditor","department_manager","supervisor"].includes(accessRole);
  const canSeeAudit = isOwner || accessRole === "auditor";
  const canDecideManagerApprovals = isOwner || ["coo","department_manager","supervisor","finance_manager"].includes(accessRole);
  const canSeeOverview = isOwner || ["coo","auditor"].includes(accessRole);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const me = await api("/me");
      setProfile(me);
      const [deptResult, taskResult, approvalResult] = await Promise.all([
        api("/departments"), api("/tasks"), api("/approvals"),
      ]);
      setDepartments(deptResult || []);
      setTasks(taskResult || []);
      setApprovals(approvalResult || []);
      if (me.kind === "owner" || ["coo","auditor"].includes(me.accessRole)) {
        try { setOverview(await api("/overview")); } catch { setOverview(null); }
      }
      if (me.kind === "owner" || ["coo","hr_manager","auditor"].includes(me.accessRole)) {
        try { setEmployees(await api("/employees")); } catch { setEmployees([]); }
      }
      if (me.kind === "owner" || me.accessRole === "auditor") {
        try { setAudit(await api("/audit?limit=100")); } catch { setAudit([]); }
      }
    } catch (err) {
      setError(err.message || t.error);
    } finally {
      setLoading(false);
    }
  }, [t.error]);

  // Loading is an external API synchronization; state updates occur after the request resolves.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, [load]);

  const departmentOptions = useMemo(() => departments.map((d) => ({ value: d._id, label: `${d.code} · ${lang === "bn" ? d.nameBn || d.name : d.name}` })), [departments, lang]);
  const selectedDepartmentEmployees = useMemo(
    () => employees.filter((e) => String(e.department?._id || e.departmentId?._id || e.departmentId) === String(taskForm.departmentId)),
    [employees, taskForm.departmentId]
  );

  async function run(action, successMessage = t.success) {
    setBusy(true); setError(""); setNotice("");
    try { await action(); setNotice(successMessage); await load(); }
    catch (err) { setError(err.message || t.error); }
    finally { setBusy(false); }
  }

  async function seedDepartments() {
    await run(async () => {
      const result = await api("/departments/seed-defaults", { method: "POST", body: JSON.stringify({}) });
      setDepartments(result || []);
    });
  }

  async function createDepartment(event) {
    event.preventDefault();
    await run(async () => {
      await api("/departments", { method: "POST", body: JSON.stringify(departmentForm) });
      setDepartmentForm({ code: "", name: "" });
    });
  }

  async function onboardEmployee(event) {
    event.preventDefault();
    await run(async () => {
      await api("/employees", { method: "POST", body: JSON.stringify(employeeForm) });
      setEmployeeForm({ email: "", employeeCode: "", jobTitle: "", departmentId: "", accessRole: "employee" });
    });
  }

  async function createTask(event) {
    event.preventDefault();
    await run(async () => {
      await api("/tasks", { method: "POST", body: JSON.stringify(taskForm) });
      setTaskForm({ title: "", description: "", departmentId: "", assignedTo: "", dueAt: "", priority: "normal" });
    });
  }

  async function submitTask(task) {
    const note = taskNotes[task._id]?.note || "";
    const url = taskNotes[task._id]?.url || "";
    const evidence = url ? [{ label: "Work evidence", url }] : [];
    await run(() => api(`/tasks/${task._id}/submit`, { method: "PATCH", body: JSON.stringify({ completionNote: note, evidence }) }));
  }

  async function reviewTask(task, decision) {
    await run(() => api(`/tasks/${task._id}/review`, { method: "PATCH", body: JSON.stringify({ decision, reviewNote: taskNotes[task._id]?.review || "" }) }));
  }

  async function createApproval(event) {
    event.preventDefault();
    await run(async () => {
      await api("/approvals", { method: "POST", body: JSON.stringify(approvalForm) });
      setApprovalForm({ title: "", category: "expense", reason: "", amount: "" });
    });
  }

  async function decideApproval(item, decision) {
    await run(() => api(`/approvals/${item._id}/decision`, { method: "PATCH", body: JSON.stringify({ decision, decisionNote: approvalNotes[item._id] || "" }) }));
  }

  if (loading) return <main className="bc-shell"><div className="bc-loading">{t.loading}</div></main>;

  return (
    <main className="bc-shell">
      <header className="bc-header">
        <div>
          <div className="bc-eyebrow">PREBOTIX · ENTERPRISE</div>
          <h1>{t.title}</h1>
          <p>{t.subtitle}</p>
        </div>
        <div className="bc-header-actions">
          <span className="bc-role">{isOwner ? t.owner : (t.roleLabels[accessRole] || t.employee)}</span>
          <button type="button" className="bc-button bc-secondary" onClick={load}>{t.refresh}</button>
          <button type="button" className="bc-button bc-secondary" onClick={async () => { await logoutAuthSession(); navigate("/login", { replace: true }); }}>{t.logout}</button>
        </div>
      </header>

      {error && <div className="bc-alert bc-danger" role="alert">{error} <button type="button" onClick={() => setError("")}>×</button></div>}
      {notice && <div className="bc-alert bc-success" role="status">{notice}</div>}

      <nav className="bc-tabs" aria-label="Business control sections">
        {(canSeeOverview ? [["overview",t.overview]] : []).concat([
          ["departments",t.departments],
          ...(canSeeEmployees ? [["employees",t.employees]] : []),
          ["tasks",t.tasks], ["approvals",t.approvals],
          ...(canSeeAudit ? [["audit",t.audit]] : []),
        ]).map(([key,label]) => <button key={key} type="button" className={tab === key ? "active" : ""} onClick={() => setTab(key)}>{label}</button>)}
      </nav>

      {tab === "overview" && canSeeOverview && (
        <section className="bc-section">
          <div className="bc-metric-grid">
            {[
              [t.departmentsCount, overview?.departments ?? departments.length],
              [t.activeEmployees, overview?.activeEmployees ?? employees.length],
              [t.openTasks, overview?.openTasks ?? tasks.filter(x => !["verified","cancelled"].includes(x.status)).length],
              [t.overdueTasks, overview?.overdueTasks ?? "—"],
              [t.pendingApprovals, overview?.pendingApprovals ?? approvals.filter(x => x.status === "pending").length],
            ].map(([label,value]) => <article className="bc-metric" key={label}><span>{label}</span><strong>{value}</strong></article>)}
          </div>
          <div className="bc-notice"><strong>Finance control:</strong> {t.financeNotice}</div>
          <div className="bc-panel">
            <h2>{t.approvals}</h2>
            <p>{approvals.filter(x => x.status === "pending").length} {t.pendingApprovals.toLowerCase()}</p>
            <button type="button" className="bc-button bc-primary" onClick={() => setTab("approvals")}>{t.approvals}</button>
          </div>
        </section>
      )}

      {tab === "departments" && (
        <section className="bc-section">
          {isOwner && <div className="bc-panel">
            <div className="bc-panel-heading"><h2>{t.departments}</h2><button type="button" className="bc-button bc-primary" disabled={busy} onClick={seedDepartments}>{t.seed}</button></div>
            <form className="bc-form bc-form-inline" onSubmit={createDepartment}>
              <Field label={t.departmentCode}><input required maxLength="32" value={departmentForm.code} onChange={e => setDepartmentForm(v => ({...v,code:e.target.value.toUpperCase()}))}/></Field>
              <Field label={t.departmentName}><input required maxLength="100" value={departmentForm.name} onChange={e => setDepartmentForm(v => ({...v,name:e.target.value}))}/></Field>
              <button className="bc-button bc-primary" disabled={busy}>{t.createDepartment}</button>
            </form>
          </div>}
          <div className="bc-card-grid">{departments.map(d => <article className="bc-card" key={d._id}><strong>{d.name}</strong><span>{d.nameBn}</span><small>{d.code}</small></article>)}</div>
        </section>
      )}

      {tab === "employees" && canSeeEmployees && (
        <section className="bc-section">
          {isOwner && <div className="bc-panel">
            <h2>{t.onboard}</h2><p className="bc-muted">{t.registeredOnly}</p>
            <form className="bc-form" onSubmit={onboardEmployee}>
              <Field label={t.email}><input type="email" required value={employeeForm.email} onChange={e => setEmployeeForm(v => ({...v,email:e.target.value}))}/></Field>
              <Field label={t.employeeCode}><input required value={employeeForm.employeeCode} onChange={e => setEmployeeForm(v => ({...v,employeeCode:e.target.value.toUpperCase()}))}/></Field>
              <Field label={t.jobTitle}><input required value={employeeForm.jobTitle} onChange={e => setEmployeeForm(v => ({...v,jobTitle:e.target.value}))}/></Field>
              <Field label={t.department}><select required value={employeeForm.departmentId} onChange={e => setEmployeeForm(v => ({...v,departmentId:e.target.value}))}><option value="">—</option>{departmentOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select></Field>
              <Field label={t.accessRole}><select value={employeeForm.accessRole} onChange={e => setEmployeeForm(v => ({...v,accessRole:e.target.value}))}>{roleOptions.map(role => <option key={role} value={role}>{t.roleLabels[role]}</option>)}</select></Field>
              <button className="bc-button bc-primary" disabled={busy}>{t.addEmployee}</button>
            </form>
          </div>}
          <div className="bc-table-wrap"><table className="bc-table"><thead><tr><th>{t.employeeCode}</th><th>{t.employee}</th><th>{t.department}</th><th>{t.accessRole}</th><th>{t.status}</th></tr></thead><tbody>
            {employees.map(e => <tr key={e._id}><td>{e.employeeCode}</td><td>{e.user?.name}<small>{e.user?.email}</small></td><td>{e.department?.name}</td><td>{t.roleLabels[e.accessRole] || e.accessRole}</td><td>{e.employmentStatus}</td></tr>)}
            {!employees.length && <tr><td colSpan="5">{t.noData}</td></tr>}
          </tbody></table></div>
        </section>
      )}

      {tab === "tasks" && (
        <section className="bc-section">
          {canAssign && <div className="bc-panel">
            <h2>{t.createTask}</h2>
            <form className="bc-form" onSubmit={createTask}>
              <Field label={t.taskTitle}><input required maxLength="180" value={taskForm.title} onChange={e => setTaskForm(v => ({...v,title:e.target.value}))}/></Field>
              <Field label={t.taskDescription}><textarea rows="3" value={taskForm.description} onChange={e => setTaskForm(v => ({...v,description:e.target.value}))}/></Field>
              <Field label={t.department}><select required value={taskForm.departmentId} onChange={e => setTaskForm(v => ({...v,departmentId:e.target.value,assignedTo:""}))}><option value="">—</option>{departmentOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select></Field>
              <Field label={t.assignee}><select required value={taskForm.assignedTo} onChange={e => setTaskForm(v => ({...v,assignedTo:e.target.value}))}><option value="">—</option>{selectedDepartmentEmployees.map(e => <option key={e._id} value={e._id}>{e.employeeCode} · {e.user?.name || e.jobTitle}</option>)}</select></Field>
              <Field label={t.dueAt}><input type="datetime-local" value={taskForm.dueAt} onChange={e => setTaskForm(v => ({...v,dueAt:e.target.value}))}/></Field>
              <Field label={t.priority}><select value={taskForm.priority} onChange={e => setTaskForm(v => ({...v,priority:e.target.value}))}>{["low","normal","high","critical"].map(x => <option key={x}>{x}</option>)}</select></Field>
              <button className="bc-button bc-primary" disabled={busy}>{t.createTask}</button>
            </form>
          </div>}
          <div className="bc-card-grid">{tasks.map(task => <article className="bc-panel" key={task._id}>
            <div className="bc-panel-heading"><h3>{task.title}</h3><span className={`bc-status bc-${task.status}`}>{statusLabel(task.status)}</span></div>
            <p>{task.description}</p><small>{task.taskNumber} · {task.departmentId?.name || task.departmentId?.code || ""}</small>
            <p>{t.assigned}: {task.assignedTo?.userId?.name || task.assignedTo?.employeeCode || "—"}</p>
            <p>{t.due}: {task.dueAt ? new Date(task.dueAt).toLocaleString() : "—"}</p>
            {task.status === "submitted" && canAssign && <div className="bc-inline-actions"><input placeholder={t.decisionNote} value={taskNotes[task._id]?.review || ""} onChange={e => setTaskNotes(v => ({...v,[task._id]:{...v[task._id],review:e.target.value}}))}/><button type="button" className="bc-button bc-primary" disabled={busy} onClick={() => reviewTask(task,"verified")}>{t.verify}</button><button type="button" className="bc-button bc-secondary" disabled={busy} onClick={() => reviewTask(task,"needs_revision")}>{t.revise}</button></div>}
            {profile?.kind === "employee" && String(task.assignedTo?._id) === String(profile._id) && ["open","in_progress","needs_revision"].includes(task.status) && <div className="bc-form"><Field label={t.completionNote}><textarea rows="2" value={taskNotes[task._id]?.note || ""} onChange={e => setTaskNotes(v => ({...v,[task._id]:{...v[task._id],note:e.target.value}}))}/></Field><Field label={t.evidenceUrl}><input type="url" placeholder="https://" value={taskNotes[task._id]?.url || ""} onChange={e => setTaskNotes(v => ({...v,[task._id]:{...v[task._id],url:e.target.value}}))}/></Field><button type="button" className="bc-button bc-primary" disabled={busy} onClick={() => submitTask(task)}>{t.submit}</button></div>}
          </article>)}{!tasks.length && <div className="bc-panel">{t.noData}</div>}</div>
        </section>
      )}

      {tab === "approvals" && (
        <section className="bc-section">
          <div className="bc-panel"><h2>{t.approvalTitle}</h2><form className="bc-form" onSubmit={createApproval}>
            <Field label={t.approvalTitle}><input required maxLength="180" value={approvalForm.title} onChange={e => setApprovalForm(v => ({...v,title:e.target.value}))}/></Field>
            <Field label={t.category}><select value={approvalForm.category} onChange={e => setApprovalForm(v => ({...v,category:e.target.value}))}>{categories.map(x => <option key={x} value={x}>{t.categories[x]}</option>)}</select></Field>
            <Field label={t.reason}><textarea required rows="3" maxLength="3000" value={approvalForm.reason} onChange={e => setApprovalForm(v => ({...v,reason:e.target.value}))}/></Field>
            <Field label={t.amount}><input type="number" min="0" step="0.01" value={approvalForm.amount} onChange={e => setApprovalForm(v => ({...v,amount:e.target.value}))}/></Field>
            <button className="bc-button bc-primary" disabled={busy}>{t.requestApproval}</button>
          </form></div>
          <div className="bc-card-grid">{approvals.map(item => <article className="bc-panel" key={item._id}>
            <div className="bc-panel-heading"><h3>{item.title}</h3><span className={`bc-status bc-${item.status}`}>{statusLabel(item.status)}</span></div>
            <p>{item.reason}</p><small>{item.requestNumber} · {item.category} · {item.approvalLevel || "owner"} approval · {item.amount == null ? "—" : `৳${Number(item.amount).toLocaleString("en-BD")}`}</small>
            <p>{t.created}: {item.requestedBy?.name || "—"}</p>
            {item.status === "pending" && item.requestedBy?._id !== profile?._id &&
              ((isOwner) || (canDecideManagerApprovals && item.approvalLevel === "manager")) &&
              <div className="bc-inline-actions"><input placeholder={t.decisionNote} value={approvalNotes[item._id] || ""} onChange={e => setApprovalNotes(v => ({...v,[item._id]:e.target.value}))}/><button type="button" className="bc-button bc-primary" disabled={busy} onClick={() => decideApproval(item,"approved")}>{t.approve}</button><button type="button" className="bc-button bc-secondary" disabled={busy} onClick={() => decideApproval(item,"rejected")}>{t.reject}</button></div>}
          </article>)}{!approvals.length && <div className="bc-panel">{t.noData}</div>}</div>
        </section>
      )}

      {tab === "audit" && canSeeAudit && (
        <section className="bc-section"><div className="bc-panel"><h2>{t.audit}</h2><p className="bc-muted">Append-only application audit events. Production deployment must also enable restricted database roles and off-site log retention.</p><div className="bc-table-wrap"><table className="bc-table"><thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Resource</th><th>Outcome</th></tr></thead><tbody>
          {audit.map(event => <tr key={event.eventId}><td>{new Date(event.occurredAt).toLocaleString()}</td><td>{event.actorRole}</td><td>{event.action}</td><td>{event.resourceType} · {event.resourceId}</td><td>{event.outcome}</td></tr>)}
          {!audit.length && <tr><td colSpan="5">{t.noData}</td></tr>}
        </tbody></table></div></div></section>
      )}
    </main>
  );
}
