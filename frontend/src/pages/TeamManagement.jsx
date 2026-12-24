import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Copy, UserPlus, UserMinus } from "lucide-react";
import Button from "../components/common/Button.jsx";
import Input, { Select } from "../components/common/Input.jsx";
import Modal, { ConfirmModal } from "../components/common/Modal.jsx";
import Loader from "../components/common/Loader.jsx";
import { teamApi } from "../services/resourceService.js";
import { useResourceMutation } from "../hooks/useResource.js";
import { useAuthStore, hasRole } from "../store/authStore.js";
import { initials, timeAgo, titleCase } from "../utils/format.js";
import { toast } from "../store/notificationStore.js";

const ROLE_INFO = {
  owner: "Full control, billing and workspace deletion",
  admin: "Manage team, integrations and settings",
  member: "Read and send email, manage CRM and workflows",
  viewer: "Read-only access",
};

export default function TeamManagement() {
  const { role, user } = useAuthStore();
  const isAdmin = hasRole(role, "admin");
  const { data: members, isLoading } = useQuery({ queryKey: ["team"], queryFn: teamApi.list });
  const [inviting, setInviting] = useState(false);
  const [form, setForm] = useState({ email: "", name: "", role: "member" });
  const [inviteLink, setInviteLink] = useState(null);
  const [removing, setRemoving] = useState(null);
  const invite = useResourceMutation(["team"], () => teamApi.invite({ ...form, name: form.name || undefined }), {
    success: (r) => `Invitation sent to ${r.email}`,
    onSuccess: (r) => {
      setInviting(false);
      setForm({ email: "", name: "", role: "member" });
      if (r.devInviteUrl) setInviteLink(r.devInviteUrl);
    },
  });
  const update = useResourceMutation(["team"], ({ id, ...body }) => teamApi.update(id, body), { success: "Member updated" });
  const remove = useResourceMutation(["team"], (id) => teamApi.remove(id), { success: "Member removed", onSuccess: () => setRemoving(null) });

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Team</h1>
          <p>Invite teammates and control what they can do.</p>
        </div>
        {isAdmin && <Button variant="primary" icon={UserPlus} onClick={() => setInviting(true)}>Invite member</Button>}
      </div>
      {inviteLink && (
        <div className="alert alert-info" style={{ marginBottom: 16 }}>
          <span style={{ flex: 1 }}>Development mode (no SMTP): share this invitation link: <span className="mono">{inviteLink}</span></span>
          <Button size="sm" icon={Copy} onClick={() => navigator.clipboard.writeText(inviteLink).then(() => toast.success("Link copied"))}>Copy</Button>
        </div>
      )}
      <div className="card">
        {isLoading ? (
          <Loader />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Member</th><th>Role</th><th>Status</th><th>Last active</th><th /></tr></thead>
              <tbody>
                {members.map((m) => {
                  const self = m.user.id === user?._id;
                  const editable = isAdmin && m.role !== "owner" && !self;
                  return (
                    <tr key={m.id}>
                      <td>
                        <div className="row">
                          <span className="avatar">{initials(m.user.name, m.user.email)}</span>
                          <div><div style={{ fontWeight: 600 }}>{m.user.name}{self && <span className="muted"> (you)</span>}</div><div className="muted small">{m.user.email}</div></div>
                        </div>
                      </td>
                      <td>
                        {editable ? (
                          <select className="select" style={{ height: 30, width: 120 }} value={m.role} onChange={(e) => update.mutate({ id: m.id, role: e.target.value })} aria-label="Role">
                            {(role === "owner" ? ["admin", "member", "viewer"] : ["member", "viewer"]).concat(role !== "owner" && m.role === "admin" ? ["admin"] : []).map((r) => <option key={r} value={r}>{titleCase(r)}</option>)}
                          </select>
                        ) : (
                          <span className="badge badge-outline" title={ROLE_INFO[m.role]}>{titleCase(m.role)}</span>
                        )}
                      </td>
                      <td><span className={`badge ${m.status === "active" ? "badge-green" : m.status === "invited" ? "badge-amber" : "badge-red"}`}>{m.status}</span></td>
                      <td className="small muted">{m.user.lastLoginAt ? timeAgo(m.user.lastLoginAt) : "—"}</td>
                      <td>
                        {editable && (
                          <div className="row" style={{ gap: 4, justifyContent: "flex-end" }}>
                            {m.status !== "invited" && <Button size="sm" onClick={() => update.mutate({ id: m.id, status: m.status === "active" ? "suspended" : "active" })}>{m.status === "active" ? "Suspend" : "Reactivate"}</Button>}
                            <Button size="sm" variant="danger" icon={UserMinus} onClick={() => setRemoving(m)} aria-label="Remove member" />
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <div className="grid-4" style={{ marginTop: 16 }}>
        {Object.entries(ROLE_INFO).map(([r, info]) => (
          <div key={r} className="card card-body"><strong>{titleCase(r)}</strong><p className="muted small">{info}</p></div>
        ))}
      </div>
      <Modal open={inviting} onClose={() => setInviting(false)} title="Invite a teammate" footer={<><Button onClick={() => setInviting(false)}>Cancel</Button><Button variant="primary" disabled={!form.email} loading={invite.isPending} onClick={() => invite.mutate()}>Send invitation</Button></>}>
        <div className="stack">
          <Input label="Email *" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <Input label="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Select label="Role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} options={(role === "owner" ? ["admin", "member", "viewer"] : ["member", "viewer"]).map((r) => ({ value: r, label: `${titleCase(r)}: ${ROLE_INFO[r]}` }))} />
        </div>
      </Modal>
      <ConfirmModal open={Boolean(removing)} onClose={() => setRemoving(null)} danger title="Remove member?" message={`${removing?.user.email} will lose access to this workspace.`} confirmLabel="Remove" loading={remove.isPending} onConfirm={() => remove.mutate(removing.id)} />
    </div>
  );
}
