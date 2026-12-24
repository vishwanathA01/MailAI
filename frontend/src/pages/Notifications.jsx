import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, CheckCheck, Trash2 } from "lucide-react";
import Button from "../components/common/Button.jsx";
import Loader, { EmptyState } from "../components/common/Loader.jsx";
import Pagination from "../components/common/Pagination.jsx";
import { notificationsApi } from "../services/resourceService.js";
import { useResourceList, useResourceMutation } from "../hooks/useResource.js";
import { timeAgo } from "../utils/format.js";

const FILTERS = [
  { key: "", label: "All" },
  { key: "approval", label: "Approvals" },
  { key: "workflow", label: "Workflows" },
  { key: "lead", label: "Leads" },
  { key: "followup", label: "Follow-ups" },
  { key: "email", label: "Email" },
  { key: "system", label: "System" },
];
const dot = { success: "var(--success)", warning: "var(--warning)", error: "var(--danger)", info: "var(--info)" };

export default function Notifications() {
  const [type, setType] = useState("");
  const [unread, setUnread] = useState(false);
  const [page, setPage] = useState(1);
  const navigate = useNavigate();
  const { data, isLoading } = useResourceList("notifications", notificationsApi, { type: type || undefined, unread: unread ? "true" : undefined, page });
  const readAll = useResourceMutation(["notifications"], () => notificationsApi.readAll(), { success: "All caught up" });
  const read = useResourceMutation(["notifications"], (id) => notificationsApi.read(id));
  const remove = useResourceMutation(["notifications"], (id) => notificationsApi.remove(id));

  const open = (n) => {
    if (!n.isRead) read.mutate(n._id);
    if (n.link) navigate(n.link);
  };

  return (
    <div className="page" style={{ maxWidth: 900 }}>
      <div className="page-header">
        <div>
          <h1>Notifications</h1>
          <p>{data?.unread ?? 0} unread</p>
        </div>
        <Button icon={CheckCheck} loading={readAll.isPending} onClick={() => readAll.mutate()}>Mark all read</Button>
      </div>
      <div className="row-wrap" style={{ marginBottom: 12 }}>
        <div className="segmented">{FILTERS.map((f) => <button key={f.key} className={type === f.key ? "active" : ""} onClick={() => { setType(f.key); setPage(1); }}>{f.label}</button>)}</div>
        <label className="checkbox small"><input type="checkbox" checked={unread} onChange={(e) => { setUnread(e.target.checked); setPage(1); }} /> Unread only</label>
      </div>
      <div className="card">
        {isLoading ? (
          <Loader />
        ) : !data?.items?.length ? (
          <EmptyState icon={Bell} title="No notifications" message="Workflow results, approvals, new leads and reminders show up here." />
        ) : (
          <>
            {data.items.map((n) => (
              <div key={n._id} className="wf-card" style={{ cursor: n.link ? "pointer" : "default", background: n.isRead ? undefined : "var(--accent-soft)" }} onClick={() => open(n)}>
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: dot[n.severity], flexShrink: 0 }} aria-label={n.severity} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: n.isRead ? 500 : 700 }}>{n.title}</div>
                  {n.message && <div className="muted small">{n.message}</div>}
                </div>
                <span className="badge badge-outline">{n.type}</span>
                <span className="muted small" style={{ whiteSpace: "nowrap" }}>{timeAgo(n.createdAt)}</span>
                {n.userId && <Button size="sm" variant="ghost" icon={Trash2} onClick={(e) => { e.stopPropagation(); remove.mutate(n._id); }} aria-label="Delete notification" />}
              </div>
            ))}
            <Pagination pagination={data.pagination} onChange={setPage} />
          </>
        )}
      </div>
    </div>
  );
}
