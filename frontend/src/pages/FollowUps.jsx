import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, ListChecks, Plus, Trash2 } from "lucide-react";
import Button from "../components/common/Button.jsx";
import Input, { Textarea } from "../components/common/Input.jsx";
import Modal from "../components/common/Modal.jsx";
import Loader, { EmptyState } from "../components/common/Loader.jsx";
import Pagination from "../components/common/Pagination.jsx";
import { followUpsApi } from "../services/resourceService.js";
import { useResourceList, useResourceMutation } from "../hooks/useResource.js";
import { useAuthStore, hasRole } from "../store/authStore.js";
import { fullDate, timeAgo, toLocalInput } from "../utils/format.js";

const TABS = [
  { key: "overdue", label: "Overdue", params: { due: "overdue" } },
  { key: "today", label: "Due today", params: { due: "today" } },
  { key: "upcoming", label: "Upcoming", params: { due: "upcoming" } },
  { key: "completed", label: "Completed", params: { status: "completed" } },
];

function FollowUpForm({ onClose }) {
  const [form, setForm] = useState({ title: "", contactEmail: "", notes: "", dueAt: toLocalInput(Date.now() + 2 * 86400000) });
  const save = useResourceMutation(["followups", "analytics"], () => followUpsApi.create({ ...form, contactEmail: form.contactEmail || undefined, dueAt: new Date(form.dueAt).toISOString() }), { success: "Follow-up created", onSuccess: onClose });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  return (
    <Modal open onClose={onClose} title="New follow-up" footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!form.title} loading={save.isPending} onClick={() => save.mutate()}>Create</Button></>}>
      <div className="stack">
        <Input label="Title *" value={form.title} onChange={set("title")} placeholder="Check in with Jane about the proposal" />
        <div className="grid-2">
          <Input label="Contact email" type="email" value={form.contactEmail} onChange={set("contactEmail")} />
          <Input label="Due" type="datetime-local" value={form.dueAt} onChange={set("dueAt")} />
        </div>
        <Textarea label="Notes" rows={3} value={form.notes} onChange={set("notes")} />
      </div>
    </Modal>
  );
}

export default function FollowUps() {
  const [tab, setTab] = useState("overdue");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const canEdit = hasRole(useAuthStore((s) => s.role), "member");
  const params = { ...TABS.find((t) => t.key === tab).params, page, limit: 25 };
  const { data, isLoading } = useResourceList("followups", followUpsApi, params);
  const complete = useResourceMutation(["followups", "analytics"], (id) => followUpsApi.complete(id), { success: "Marked as done" });
  const remove = useResourceMutation(["followups"], (id) => followUpsApi.remove(id), { success: "Follow-up deleted" });

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Follow-ups</h1>
          <p>Reminders created by you or by workflows. Replies from the contact close them automatically.</p>
        </div>
        {canEdit && <Button variant="primary" icon={Plus} onClick={() => setCreating(true)}>New follow-up</Button>}
      </div>
      <div className="tabs">
        {TABS.map((t) => <button key={t.key} className={`tab ${tab === t.key ? "active" : ""}`} onClick={() => { setTab(t.key); setPage(1); }}>{t.label}</button>)}
      </div>
      <div className="card">
        {isLoading ? (
          <Loader />
        ) : !data?.items?.length ? (
          <EmptyState icon={ListChecks} title="Nothing here" message={tab === "overdue" ? "No overdue follow-ups. Nice work!" : "No follow-ups in this view."} />
        ) : (
          <>
            {data.items.map((f) => (
              <div key={f._id} className="wf-card">
                {f.status === "pending" && canEdit ? (
                  <Button size="sm" icon={Check} onClick={() => complete.mutate(f._id)} aria-label="Mark done" title="Mark done" />
                ) : (
                  <span className="badge badge-green"><Check size={12} /> Done</span>
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600 }}>{f.title}</div>
                  <div className="muted small">
                    {f.contactEmail && <>{f.contactEmail} · </>}
                    {f.status === "completed" ? `completed ${timeAgo(f.completedAt)}` : `due ${fullDate(f.dueAt)} (${timeAgo(f.dueAt)})`}
                    {f.source !== "user" && <> · created by {f.source}</>}
                  </div>
                  {f.notes && <div className="small" style={{ marginTop: 4 }}>{f.notes}</div>}
                </div>
                {f.emailId?._id && <Link className="small" to={`/inbox?email=${f.emailId._id}`}>Open email</Link>}
                {canEdit && <Button size="sm" variant="ghost" icon={Trash2} onClick={() => remove.mutate(f._id)} aria-label="Delete follow-up" />}
              </div>
            ))}
            <Pagination pagination={data.pagination} onChange={setPage} />
          </>
        )}
      </div>
      {creating && <FollowUpForm onClose={() => setCreating(false)} />}
    </div>
  );
}
