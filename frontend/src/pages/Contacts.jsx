import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Mail, Plus, Trash2, Upload, Users } from "lucide-react";
import Button from "../components/common/Button.jsx";
import Input, { Textarea, Select } from "../components/common/Input.jsx";
import Modal, { ConfirmModal } from "../components/common/Modal.jsx";
import Loader, { EmptyState } from "../components/common/Loader.jsx";
import Pagination from "../components/common/Pagination.jsx";
import EmailSearch from "../components/inbox/EmailSearch.jsx";
import { contactsApi } from "../services/resourceService.js";
import { useResourceList, useResourceMutation } from "../hooks/useResource.js";
import { useEmailStore } from "../store/emailStore.js";
import { useAuthStore, hasRole } from "../store/authStore.js";
import { timeAgo } from "../utils/format.js";

const blank = { name: "", email: "", company: "", title: "", phone: "", tags: "", notes: "" };

function ContactForm({ contact, onClose }) {
  const [form, setForm] = useState({ ...blank, ...contact, tags: (contact?.tags || []).join(", ") });
  const save = useResourceMutation(["contacts"], () => {
    const body = { name: form.name, email: form.email, company: form.company, title: form.title, phone: form.phone, notes: form.notes, tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean) };
    return contact?._id ? contactsApi.update(contact._id, body) : contactsApi.create(body);
  }, { success: "Contact saved", onSuccess: onClose });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  return (
    <Modal open onClose={onClose} title={contact?._id ? "Edit contact" : "New contact"} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={save.isPending} onClick={() => save.mutate()}>Save</Button></>}>
      <div className="stack">
        <div className="grid-2">
          <Input label="Name" value={form.name} onChange={set("name")} />
          <Input label="Email *" type="email" value={form.email} onChange={set("email")} />
          <Input label="Company" value={form.company} onChange={set("company")} />
          <Input label="Title" value={form.title} onChange={set("title")} />
          <Input label="Phone" value={form.phone} onChange={set("phone")} />
          <Input label="Tags" value={form.tags} onChange={set("tags")} hint="Comma separated; campaigns target tags." />
        </div>
        <Textarea label="Notes" rows={3} value={form.notes} onChange={set("notes")} />
      </div>
    </Modal>
  );
}

/** Parses "name,email,company,tags" CSV (header optional). */
function parseCsv(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return [];
  const first = lines[0].toLowerCase();
  const header = first.includes("email") ? first.split(",").map((h) => h.trim()) : ["name", "email", "company", "tags"];
  const rows = first.includes("email") ? lines.slice(1) : lines;
  return rows
    .map((line) => {
      const cells = line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
      const row = Object.fromEntries(header.map((h, i) => [h, cells[i] || ""]));
      return { name: row.name || "", email: (row.email || "").toLowerCase(), company: row.company || "", tags: (row.tags || "").split(/[;|]/).map((t) => t.trim()).filter(Boolean) };
    })
    .filter((r) => /\S+@\S+\.\S+/.test(r.email));
}

export default function Contacts() {
  const [q, setQ] = useState("");
  const [tag, setTag] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [importing, setImporting] = useState(false);
  const [csv, setCsv] = useState("");
  const canEdit = hasRole(useAuthStore((s) => s.role), "member");
  const openComposer = useEmailStore((s) => s.openComposer);
  const { data, isLoading } = useResourceList("contacts", contactsApi, { q: q || undefined, tag: tag || undefined, page, limit: 25 });
  const { data: tags = [] } = useQuery({ queryKey: ["contacts", "tags"], queryFn: contactsApi.tags });
  const remove = useResourceMutation(["contacts"], (id) => contactsApi.remove(id), { success: "Contact deleted", onSuccess: () => setDeleting(null) });
  const parsed = parseCsv(csv);
  const doImport = useResourceMutation(["contacts"], () => contactsApi.import(parsed), {
    success: (r) => `Imported ${r.upserted} new, updated ${r.updated}`,
    onSuccess: () => { setImporting(false); setCsv(""); },
  });

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Contacts</h1>
          <p>Everyone you email with. Contacts are created automatically from your conversations.</p>
        </div>
        {canEdit && (
          <div className="row">
            <Button icon={Upload} onClick={() => setImporting(true)}>Import CSV</Button>
            <Button variant="primary" icon={Plus} onClick={() => setEditing({})}>Add contact</Button>
          </div>
        )}
      </div>
      <div className="card">
        <div className="card-header">
          <div style={{ flex: 1, maxWidth: 360 }}><EmailSearch value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search name, email or company…" /></div>
          {tags.length > 0 && <div style={{ width: 160 }}><Select value={tag} onChange={(e) => { setTag(e.target.value); setPage(1); }} placeholder="All tags" options={tags} aria-label="Filter by tag" /></div>}
        </div>
        {isLoading ? (
          <Loader />
        ) : !data?.items?.length ? (
          <EmptyState icon={Users} title="No contacts" message="Contacts appear as you send and receive email, or import them from a CSV." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Name</th><th>Company</th><th>Tags</th><th className="num">Emails</th><th>Last contact</th><th /></tr></thead>
              <tbody>
                {data.items.map((c) => (
                  <tr key={c._id}>
                    <td style={{ cursor: "pointer" }} onClick={() => canEdit && setEditing(c)}><div style={{ fontWeight: 600 }}>{c.name || c.email}</div><div className="muted small">{c.email}</div></td>
                    <td>{c.company || <span className="muted">—</span>}{c.title && <div className="muted small">{c.title}</div>}</td>
                    <td><div className="row-wrap" style={{ gap: 4 }}>{c.tags.map((t) => <span key={t} className="badge badge-outline">{t}</span>)}{c.unsubscribed && <span className="badge badge-red">Unsubscribed</span>}</div></td>
                    <td className="num">{c.emailCount}</td>
                    <td className="small muted">{c.lastContactedAt ? timeAgo(c.lastContactedAt) : "—"}</td>
                    <td>
                      {canEdit && (
                        <div className="row" style={{ gap: 4 }}>
                          <Button size="sm" icon={Mail} onClick={() => openComposer({ to: c.name ? `${c.name} <${c.email}>` : c.email })} aria-label="Email contact" />
                          <Button size="sm" variant="danger" icon={Trash2} onClick={() => setDeleting(c)} aria-label="Delete contact" />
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
      {editing && <ContactForm contact={editing} onClose={() => setEditing(null)} />}
      <Modal open={importing} onClose={() => setImporting(false)} title="Import contacts" footer={<><Button onClick={() => setImporting(false)}>Cancel</Button><Button variant="primary" disabled={!parsed.length} loading={doImport.isPending} onClick={() => doImport.mutate()}>Import {parsed.length || ""}</Button></>}>
        <div className="stack">
          <p className="muted small">Paste CSV with columns <span className="mono">name,email,company,tags</span> (tags separated by <span className="mono">;</span>). Existing contacts are updated by email.</p>
          <Textarea rows={8} value={csv} onChange={(e) => setCsv(e.target.value)} placeholder={"name,email,company,tags\nJane Doe,jane@acme.com,Acme,vip;prospect"} />
          <input type="file" accept=".csv,text/csv" onChange={async (e) => e.target.files[0] && setCsv(await e.target.files[0].text())} />
          {csv && <span className="small">{parsed.length} valid row(s) found.</span>}
        </div>
      </Modal>
      <ConfirmModal open={Boolean(deleting)} onClose={() => setDeleting(null)} danger title="Delete contact?" message={`${deleting?.email} will be removed. Their emails are kept.`} confirmLabel="Delete" loading={remove.isPending} onConfirm={() => remove.mutate(deleting._id)} />
    </div>
  );
}
