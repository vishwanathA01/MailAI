import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock, Check } from "lucide-react";
import { followUpsApi } from "../../services/resourceService.js";
import { timeAgo } from "../../utils/format.js";
import Button from "../common/Button.jsx";
import { useQueryClient } from "@tanstack/react-query";

export default function ProductivityWidget() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["followups", "widget"], queryFn: () => followUpsApi.list({ status: "pending", limit: 5 }) });
  const complete = async (id) => {
    await followUpsApi.complete(id);
    qc.invalidateQueries({ queryKey: ["followups"] });
    qc.invalidateQueries({ queryKey: ["analytics"] });
  };
  const items = data?.items || [];
  return (
    <div className="card">
      <div className="card-header">
        <CalendarClock size={16} />
        <h3 style={{ flex: 1 }}>Upcoming follow-ups</h3>
        <Link to="/followups" className="small">View all</Link>
      </div>
      {items.length === 0 ? (
        <div className="card-body muted">You're all caught up.</div>
      ) : (
        items.map((f) => {
          const overdue = new Date(f.dueAt) < new Date();
          return (
            <div key={f._id} className="wf-card">
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="truncate" style={{ fontWeight: 550 }}>{f.title}</div>
                <div className={`small ${overdue ? "" : "muted"}`} style={overdue ? { color: "var(--danger)" } : undefined}>
                  {overdue ? "Overdue · " : "Due "}{timeAgo(f.dueAt)}
                </div>
              </div>
              <Button size="sm" icon={Check} onClick={() => complete(f._id)} aria-label="Mark done" title="Mark done" />
            </div>
          );
        })
      )}
    </div>
  );
}
