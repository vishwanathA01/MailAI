import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Monitor, Moon, Sun } from "lucide-react";
import Button from "../components/common/Button.jsx";
import Input, { Select, Switch, Textarea } from "../components/common/Input.jsx";
import Loader from "../components/common/Loader.jsx";
import { billingApi, orgApi, userApi } from "../services/resourceService.js";
import { useAuth } from "../hooks/useAuth.js";
import { hasRole } from "../store/authStore.js";
import { useWorkspaceStore } from "../store/workspaceStore.js";
import { toast } from "../store/notificationStore.js";
import { getErrorMessage } from "../services/api.js";
import { TONES } from "../services/aiService.js";
import { formatNumber, titleCase } from "../utils/format.js";

function Profile() {
  const { user, refreshProfile } = useAuth();
  const [form, setForm] = useState({ name: user?.name || "", signature: user?.preferences?.signature || "", emailNotifications: user?.preferences?.emailNotifications ?? true });
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    try {
      await userApi.update({ name: form.name, preferences: { signature: form.signature, emailNotifications: form.emailNotifications } });
      await refreshProfile();
      toast.success("Profile saved");
    } catch (err) {
      toast.error("Could not save", getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="card card-body stack" style={{ maxWidth: 640 }}>
      <Input label="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      <Input label="Email" value={user?.email || ""} disabled hint={user?.isEmailVerified ? "Verified" : "Not verified yet"} />
      <Textarea label="Email signature" rows={3} value={form.signature} onChange={(e) => setForm({ ...form, signature: e.target.value })} hint="Appended to emails you send from the composer." />
      <Switch label="Email notifications" description="Receive important alerts by email (requires SMTP)." checked={form.emailNotifications} onChange={(v) => setForm({ ...form, emailNotifications: v })} />
      <div><Button variant="primary" loading={saving} onClick={save}>Save profile</Button></div>
    </div>
  );
}

function Password() {
  const [form, setForm] = useState({ currentPassword: "", newPassword: "" });
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    try {
      await userApi.changePassword(form);
      setForm({ currentPassword: "", newPassword: "" });
      toast.success("Password changed");
    } catch (err) {
      toast.error("Could not change password", getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="card card-body stack" style={{ maxWidth: 480 }}>
      <Input label="Current password" type="password" autoComplete="current-password" value={form.currentPassword} onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} />
      <Input label="New password" type="password" autoComplete="new-password" value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} hint="At least 8 characters with a letter and a number." />
      <div><Button variant="primary" loading={saving} disabled={!form.currentPassword || !form.newPassword} onClick={save}>Change password</Button></div>
    </div>
  );
}

function Workspace({ canEdit }) {
  const qc = useQueryClient();
  const { refreshProfile } = useAuth();
  const { data: org, isLoading } = useQuery({ queryKey: ["organization"], queryFn: orgApi.current });
  const [form, setForm] = useState(null);
  useEffect(() => {
    if (org) setForm({ name: org.name, ...org.settings });
  }, [org]);
  if (isLoading || !form) return <Loader />;
  const save = async () => {
    try {
      const { name, ...settings } = form;
      await orgApi.update({ name, settings: { autoClassify: settings.autoClassify, requireApprovalForOutbound: settings.requireApprovalForOutbound, defaultTone: settings.defaultTone, timezone: settings.timezone, aiEnabled: settings.aiEnabled } });
      qc.invalidateQueries({ queryKey: ["organization"] });
      await refreshProfile();
      toast.success("Workspace settings saved");
    } catch (err) {
      toast.error("Could not save", getErrorMessage(err));
    }
  };
  const set = (k) => (v) => setForm({ ...form, [k]: v });
  return (
    <div className="card card-body stack" style={{ maxWidth: 640 }}>
      {!canEdit && <div className="alert alert-info">Only admins can change workspace settings.</div>}
      <Input label="Workspace name" value={form.name} disabled={!canEdit} onChange={(e) => set("name")(e.target.value)} />
      <Switch label="AI features" description="Classification, summaries, writing tools and the assistant." checked={form.aiEnabled} disabled={!canEdit} onChange={set("aiEnabled")} />
      <Switch label="Auto-classify incoming email" description="Run AI triage (priority, sentiment, category, lead score) on every new email." checked={form.autoClassify} disabled={!canEdit} onChange={set("autoClassify")} />
      <Switch label="Require approval for automated outbound email" description="Recommended. Workflow-generated emails wait in Drafts until a person approves them." checked={form.requireApprovalForOutbound} disabled={!canEdit} onChange={set("requireApprovalForOutbound")} />
      <div className="grid-2">
        <Select label="Default AI tone" value={form.defaultTone} disabled={!canEdit} onChange={(e) => set("defaultTone")(e.target.value)} options={TONES.map((t) => ({ value: t, label: titleCase(t) }))} />
        <Input label="Timezone" value={form.timezone} disabled={!canEdit} onChange={(e) => set("timezone")(e.target.value)} />
      </div>
      {canEdit && <div><Button variant="primary" onClick={save}>Save workspace</Button></div>}
    </div>
  );
}

function Appearance() {
  const { theme, setTheme } = useWorkspaceStore();
  const options = [
    { key: "light", label: "Light", icon: Sun },
    { key: "dark", label: "Dark", icon: Moon },
    { key: "system", label: "System", icon: Monitor },
  ];
  return (
    <div className="card card-body" style={{ maxWidth: 640 }}>
      <div className="grid-3">
        {options.map(({ key, label, icon: Icon }) => (
          <button key={key} className="card card-body" style={{ cursor: "pointer", textAlign: "center", outline: theme === key ? "2px solid var(--accent)" : undefined }} onClick={() => setTheme(key)}>
            <Icon size={22} />
            <div style={{ marginTop: 6, fontWeight: 600 }}>{label}</div>
          </button>
        ))}
      </div>
    </div>
  );
}

function Usage() {
  const { data, isLoading } = useQuery({ queryKey: ["billing"], queryFn: billingApi.usage });
  if (isLoading) return <Loader />;
  const rows = [
    ["AI requests", data.usage.ai_requests, data.limits.monthlyAiRequests],
    ["Emails sent", data.usage.emails_sent],
    ["Emails synced", data.usage.emails_synced],
    ["Workflow runs", data.usage.workflow_runs],
    ["Seats", data.seats.used, data.seats.limit],
    ["Connected mailboxes", data.mailboxes.used, data.mailboxes.limit],
  ];
  return (
    <div className="card" style={{ maxWidth: 640 }}>
      <div className="card-header"><h3 style={{ flex: 1 }}>Usage · {data.period}</h3><span className="badge badge-blue">{titleCase(data.plan)} plan</span></div>
      <table className="table">
        <tbody>
          {rows.map(([label, used, limit]) => (
            <tr key={label}>
              <td>{label}</td>
              <td className="num">{formatNumber(used)}{limit ? ` / ${formatNumber(limit)}` : ""}</td>
              <td style={{ width: 160 }}>{limit ? <div className="barlist-track"><div className="barlist-fill" style={{ width: `${Math.min(100, (used / limit) * 100)}%` }} /></div> : null}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Settings() {
  const { role } = useAuth();
  const [tab, setTab] = useState("profile");
  const tabs = [["profile", "Profile"], ["password", "Password"], ["workspace", "Workspace"], ["appearance", "Appearance"], ["usage", "Usage"]];
  return (
    <div className="page">
      <div className="page-header"><div><h1>Settings</h1><p>Your profile and workspace preferences.</p></div></div>
      <div className="tabs">{tabs.map(([k, l]) => <button key={k} className={`tab ${tab === k ? "active" : ""}`} onClick={() => setTab(k)}>{l}</button>)}</div>
      {tab === "profile" && <Profile />}
      {tab === "password" && <Password />}
      {tab === "workspace" && <Workspace canEdit={hasRole(role, "admin")} />}
      {tab === "appearance" && <Appearance />}
      {tab === "usage" && <Usage />}
    </div>
  );
}
