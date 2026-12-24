import { Link } from "react-router-dom";
import { Workflow } from "lucide-react";
import { timeAgo, titleCase } from "../../utils/format.js";

export default function AutomationOverview({ workflows = [] }) {
  return (
    <div className="card">
      <div className="card-header">
        <h3 style={{ flex: 1 }}>Automations</h3>
        <Link to="/workflows" className="small">Manage</Link>
      </div>
      {workflows.length === 0 ? (
        <div className="card-body muted">
          No workflows yet. <Link to="/workflows">Create your first automation</Link>.
        </div>
      ) : (
        workflows.map((w) => (
          <div key={w._id} className="wf-card">
            <Workflow size={16} color={w.isActive ? "var(--success)" : "var(--text-3)"} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="truncate" style={{ fontWeight: 600 }}>{w.name}</div>
              <div className="muted small">{titleCase(w.trigger?.type || "")} · {w.stats?.runs || 0} runs{w.stats?.lastRunAt ? ` · last ${timeAgo(w.stats.lastRunAt)}` : ""}</div>
            </div>
            <span className={`badge ${w.isActive ? "badge-green" : ""}`}>{w.isActive ? "Active" : "Paused"}</span>
          </div>
        ))
      )}
    </div>
  );
}
