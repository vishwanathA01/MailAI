import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { Mail, Plus, Target, Trash2 } from "lucide-react";
import Button from "../components/common/Button.jsx";
import Input, { Select, Textarea } from "../components/common/Input.jsx";
import Modal, { ConfirmModal } from "../components/common/Modal.jsx";
import Loader, { EmptyState } from "../components/common/Loader.jsx";
import Pagination from "../components/common/Pagination.jsx";
import EmailSearch from "../components/inbox/EmailSearch.jsx";
import { leadsApi } from "../services/resourceService.js";
import { useResourceList, useResourceMutation } from "../hooks/useResource.js";
import { useEmailStore } from "../store/emailStore.js";
import { useAuthStore, hasRole } from "../store/authStore.js";
import { LEAD_STAGES } from "../constants/navigation.js";
import { formatMoney, timeAgo, titleCase } from "../utils/format.js";

const blank = { name: "", email: "", company: "", phone: "", stage: "new", score: 50, value: 0, notes: "" };

function LeadForm({ lead, onClose }) {
  const [form, setForm] = useState({ ...blank, ...lead });
  const save = useResourceMutation(["leads", "analytics"], () => {
    const body = { name: form.name, email: form.email, company: form.company, phone: form.phone, stage: form.stage, score: Number(form.score), value: Number(form.value), notes: form.notes };
    return lead?._id ? leadsApi.update(lead._id, body) : leadsApi.create(body);
  }, { success: "Lead saved", onSuccess: onClose });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  return (
    <Modal open onClose={onClose} title={lead?._id ? "Edit lead" : "New lead"} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={save.isPending} onClick={() => save.mutate()}>Save</Button></>}>
      <div className="stack">
        <div className="grid-2">
          <Input label="Name" value={form.name} onChange={set("name")} />
          <Input label="Email *" type="email" value={form.email} onChange={set("email")} />
          <Input label="Company" value={form.company} onChange={set("company")} />
          <Input label="Phone" value={form.phone} onChange={set("phone")} />
          <Select label="Stage" value={form.stage} onChange={set("stage")} options={LEAD_STAGES.map((s) => ({ value: s, label: titleCase(s) }))} />
          <Input label="Deal value (USD)" type="number" min={0} value={form.value} onChange={set("value")} />
          <Input label="Score (0-100)" type="number" min={0} max={100} value={form.score} onChange={set("score")} />
        </div>
        <Textarea label="Notes" rows={4} value={form.notes} onChange={set("notes")} />
      </div>
    </Modal>
  );
}

export default function Leads() {
  const [params] = useSearchParams();
  const [stage, setStage] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(params.get("lead") ? { _id: params.get("lead") } : null);
  const [deleting, setDeleting] = useState(null);
  const canEdit = hasRole(useAuthStore((s) => s.role), "member");
  const openComposer = useEmailStore((s) => s.openComposer);
  const { data, isLoading } = useResourceList("leads", leadsApi, { stage: stage || undefined, q: q || undefined, page, limit: 25 });
  const { data: pipeline = [] } = useQuery({ queryKey: ["leads", "pipeline"], queryFn: leadsApi.pipeline });
  const { data: editingFull } = useQuery({ queryKey: ["leads", "detail", editing?._id], queryFn: () => leadsApi.get(editing._id), enabled: Boolean(editing?._id && !editing.email) });
  const updateStage = useResourceMutation(["leads"], ({ id, stage: s }) => leadsApi.update(id, { stage: s }), { success: "Stage updated" });
  const remove = useResourceMutation(["leads"], (id) => leadsApi.remove(id), { success: "Lead deleted", onSuccess: () => setDeleting(null) });

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Leads</h1>
          <p>Sales opportunities detected by AI or added by your team.</p>
        </div>
        {canEdit && <Button variant="primary" icon={Plus} onClick={() => setEditing({})}>Add lead</Button>}
      </div>
      <div className="kanban" style={{ marginBottom: 16 }}>
        {pipeline.map((p) => (
          <button key={p.stage} className="kanban-col" style={{ textAlign: "left", cursor: "pointer", outline: stage === p.stage ? "2px solid var(--accent)" : undefined }} onClick={() => { setStage(stage === p.stage ? "" : p.stage); setPage(1); }}>
            <div className="kanban-col-head"><span>{p.stage}</span><span>{p.count}</span></div>
            <div style={{ fontWeight: 700, fontSize: 16 }}>{formatMoney(p.value)}</div>
            <div className="muted small">avg score {p.avgScore}</div>
          </button>
        ))}
      </div>
      <div className="card">
        <div className="card-header">
          <div style={{ flex: 1, maxWidth: 360 }}><EmailSearch value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search leads…" /></div>
          {stage && <Button size="sm" onClick={() => setStage("")}>Stage: {stage} ✕</Button>}
        </div>
        {isLoading ? (
          <Loader />
        ) : !data?.items?.length ? (
          <EmptyState icon={Target} title="No leads yet" message="Turn on the “Capture sales leads” workflow or add leads manually." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Lead</th><th>Company</th><th>Stage</th><th>Score</th><th className="num">Value</th><th>Source</th><th>Added</th><th /></tr></thead>
              <tbody>
                {data.items.map((l) => (
                  <tr key={l._id}>
                    <td style={{ cursor: "pointer" }} onClick={() => setEditing(l)}><div style={{ fontWeight: 600 }}>{l.name || l.email}</div><div className="muted small">{l.email}</div></td>
                    <td>{l.company || <span className="muted">—</span>}</td>
                    <td>
                      <select className="select" style={{ height: 30, width: 130 }} value={l.stage} disabled={!canEdit} onChange={(e) => updateStage.mutate({ id: l._id, stage: e.target.value })} aria-label="Stage">
                        {LEAD_STAGES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
                      </select>
                    </td>
                    <td><span className="score"><span className="score-bar"><span style={{ width: `${l.score}%` }} /></span>{l.score}</span></td>
                    <td className="num">{formatMoney(l.value)}</td>
                    <td><span className="badge badge-outline">{l.source}</span></td>
                    <td className="small muted">{timeAgo(l.createdAt)}</td>
                    <td>
                      {canEdit && (
                        <div className="row" style={{ gap: 4 }}>
                          <Button size="sm" icon={Mail} onClick={() => openComposer({ to: l.name ? `${l.name} <${l.email}>` : l.email })} aria-label="Email lead" />
                          <Button size="sm" variant="danger" icon={Trash2} onClick={() => setDeleting(l)} aria-label="Delete lead" />
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination pagination={data.pagination} onChange={setPage} />
          </div>
        )}
      </div>
      {editing && (editing.email !== undefined || !editing._id ? <LeadForm lead={editing} onClose={() => setEditing(null)} /> : editingFull ? <LeadForm lead={editingFull} onClose={() => setEditing(null)} /> : null)}
      <ConfirmModal open={Boolean(deleting)} onClose={() => setDeleting(null)} danger title="Delete lead?" message={`${deleting?.name || deleting?.email} will be removed from the pipeline.`} confirmLabel="Delete" loading={remove.isPending} onConfirm={() => remove.mutate(deleting._id)} />
    </div>
  );
}
