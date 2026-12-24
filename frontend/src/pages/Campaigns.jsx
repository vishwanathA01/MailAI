import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock, Eye, Megaphone, Plus, Rocket, Trash2 } from "lucide-react";
import Button from "../components/common/Button.jsx";
import Input, { Textarea, Select } from "../components/common/Input.jsx";
import Modal, { ConfirmModal } from "../components/common/Modal.jsx";
import Loader, { EmptyState } from "../components/common/Loader.jsx";
import { campaignsApi, contactsApi, templatesApi } from "../services/resourceService.js";
import { useResourceList, useResourceMutation } from "../hooks/useResource.js";
import { useAuthStore, hasRole } from "../store/authStore.js";
import { fullDate, toLocalInput } from "../utils/format.js";

const statusClass = { draft: "", scheduled: "badge-blue", sending: "badge-blue", sent: "badge-green", failed: "badge-red", cancelled: "" };

function CampaignForm({ onClose }) {
  const { data: tags = [] } = useQuery({ queryKey: ["contacts", "tags"], queryFn: contactsApi.tags });
  const { data: templates } = useQuery({ queryKey: ["templates", "list"], queryFn: () => templatesApi.list({ limit: 100 }) });
  const [form, setForm] = useState({ name: "", subject: "", body: "Hi {{first_name}},\n\n\n\nBest regards", tags: [] });
  const save = useResourceMutation(["campaigns"], () => campaignsApi.create({ name: form.name, subject: form.subject, body: form.body, audience: { tags: form.tags, contactIds: [] } }), { success: "Campaign created", onSuccess: onClose });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const applyTemplate = (id) => {
    const t = templates?.items?.find((x) => x._id === id);
    if (t) setForm({ ...form, subject: t.subject, body: t.body, name: form.name || t.name });
  };
  return (
    <Modal open size="lg" onClose={onClose} title="New campaign" footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!form.name || !form.subject || !form.tags.length} loading={save.isPending} onClick={() => save.mutate()}>Create campaign</Button></>}>
      <div className="stack">
        <div className="grid-2">
          <Input label="Campaign name *" value={form.name} onChange={set("name")} />
          {templates?.items?.length > 0 && <Select label="Start from template" value="" onChange={(e) => applyTemplate(e.target.value)} placeholder="Choose…" options={templates.items.map((t) => ({ value: t._id, label: t.name }))} />}
        </div>
        <div className="field">
          <span className="field-label">Audience (contact tags) *</span>
          {tags.length === 0 ? (
            <span className="muted small">No tags yet. Add tags to contacts first.</span>
          ) : (
            <div className="row-wrap">
              {tags.map((t) => (
                <label key={t} className="checkbox chip" style={form.tags.includes(t) ? { borderColor: "var(--accent)", color: "var(--accent-text)" } : undefined}>
                  <input type="checkbox" checked={form.tags.includes(t)} onChange={() => setForm({ ...form, tags: form.tags.includes(t) ? form.tags.filter((x) => x !== t) : [...form.tags, t] })} />
                  {t}
                </label>
              ))}
            </div>
          )}
        </div>
        <Input label="Subject *" value={form.subject} onChange={set("subject")} />
        <Textarea label="Body *" rows={9} value={form.body} onChange={set("body")} hint="Personalize with {{name}}, {{first_name}}, {{company}}, {{email}}." />
      </div>
    </Modal>
  );
}

export default function Campaigns() {
  const [creating, setCreating] = useState(false);
  const [preview, setPreview] = useState(null);
  const [launching, setLaunching] = useState(null);
  const [scheduling, setScheduling] = useState(null);
  const [scheduleAt, setScheduleAt] = useState(toLocalInput(Date.now() + 3600000));
  const canEdit = hasRole(useAuthStore((s) => s.role), "member");
  const { data, isLoading } = useResourceList("campaigns", campaignsApi, { limit: 50 });
  const launch = useResourceMutation(["campaigns", "emails"], (id) => campaignsApi.launch(id), { success: (c) => `Launched: ${c.stats.recipients} emails queued`, onSuccess: () => setLaunching(null) });
  const schedule = useResourceMutation(["campaigns"], () => campaignsApi.schedule(scheduling._id, new Date(scheduleAt).toISOString()), { success: "Campaign scheduled", onSuccess: () => setScheduling(null) });
  const cancel = useResourceMutation(["campaigns"], (id) => campaignsApi.cancel(id), { success: "Schedule cancelled" });
  const remove = useResourceMutation(["campaigns"], (id) => campaignsApi.remove(id), { success: "Campaign deleted" });
  const showPreview = async (c) => setPreview({ campaign: c, ...(await campaignsApi.preview(c._id)) });

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Campaigns</h1>
          <p>Personalized one-to-one emails to a tagged audience, sent from your mailbox.</p>
        </div>
        {canEdit && <Button variant="primary" icon={Plus} onClick={() => setCreating(true)}>New campaign</Button>}
      </div>
      <div className="card">
        {isLoading ? (
          <Loader />
        ) : !data?.items?.length ? (
          <EmptyState icon={Megaphone} title="No campaigns yet" message="Tag contacts, write one template and MailPilot sends a personalized email to each." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Campaign</th><th>Audience</th><th>Status</th><th className="num">Sent</th><th className="num">Failed</th><th>When</th><th /></tr></thead>
              <tbody>
                {data.items.map((c) => (
                  <tr key={c._id}>
                    <td><div style={{ fontWeight: 600 }}>{c.name}</div><div className="muted small truncate" style={{ maxWidth: 280 }}>{c.subject}</div></td>
                    <td><div className="row-wrap" style={{ gap: 4 }}>{c.audience.tags.map((t) => <span key={t} className="badge badge-outline">{t}</span>)}</div></td>
                    <td><span className={`badge ${statusClass[c.status]}`}>{c.status}</span></td>
                    <td className="num">{c.stats.sent}/{c.stats.recipients}</td>
                    <td className="num">{c.stats.failed}</td>
                    <td className="small muted">{c.status === "scheduled" ? fullDate(c.scheduledAt) : c.sentAt ? fullDate(c.sentAt) : "—"}</td>
                    <td>
                      <div className="row" style={{ gap: 4, justifyContent: "flex-end" }}>
                        <Button size="sm" icon={Eye} onClick={() => showPreview(c)} aria-label="Preview" />
                        {canEdit && c.status === "draft" && (
                          <>
                            <Button size="sm" icon={CalendarClock} onClick={() => setScheduling(c)}>Schedule</Button>
                            <Button size="sm" variant="primary" icon={Rocket} onClick={() => setLaunching(c)}>Launch</Button>
                          </>
                        )}
                        {canEdit && c.status === "scheduled" && <Button size="sm" onClick={() => cancel.mutate(c._id)}>Unschedule</Button>}
                        {canEdit && ["draft", "sent", "failed"].includes(c.status) && <Button size="sm" variant="ghost" icon={Trash2} onClick={() => remove.mutate(c._id)} aria-label="Delete campaign" />}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {creating && <CampaignForm onClose={() => setCreating(false)} />}
      <Modal open={Boolean(preview)} onClose={() => setPreview(null)} title={`Preview: ${preview?.campaign.name}`} size="lg">
        {preview && (
          <div className="stack">
            <div className="alert alert-info">{preview.recipients} recipient(s). Showing the email for {preview.sampleRecipient}.</div>
            <div className="mail-message" style={{ padding: 16 }}>
              <strong>{preview.subject}</strong>
              <div style={{ whiteSpace: "pre-wrap", marginTop: 10 }}>{preview.body}</div>
            </div>
          </div>
        )}
      </Modal>
      <Modal open={Boolean(scheduling)} onClose={() => setScheduling(null)} title="Schedule campaign" footer={<><Button onClick={() => setScheduling(null)}>Cancel</Button><Button variant="primary" loading={schedule.isPending} onClick={() => schedule.mutate()}>Schedule</Button></>}>
        <Input label="Send at" type="datetime-local" value={scheduleAt} min={toLocalInput(new Date())} onChange={(e) => setScheduleAt(e.target.value)} />
      </Modal>
      <ConfirmModal open={Boolean(launching)} onClose={() => setLaunching(null)} title="Launch campaign now?" message={`"${launching?.name}" will send one personalized email to each contact tagged ${launching?.audience.tags.join(", ")}.`} confirmLabel="Launch" loading={launch.isPending} onConfirm={() => launch.mutate(launching._id)} />
    </div>
  );
}
