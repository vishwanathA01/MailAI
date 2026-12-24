import { Link } from "react-router-dom";
import PriorityBadge from "../ai/PriorityBadge.jsx";
import { mailDate } from "../../utils/format.js";

export default function RecentEmails({ emails = [] }) {
  return (
    <div className="card">
      <div className="card-header">
        <h3 style={{ flex: 1 }}>Recent emails</h3>
        <Link to="/inbox" className="small">Open inbox</Link>
      </div>
      {emails.length === 0 ? (
        <div className="card-body muted">No emails yet.</div>
      ) : (
        emails.map((e) => (
          <Link key={e._id} to={`/inbox?email=${e._id}`} className="wf-card" style={{ textDecoration: "none", color: "inherit" }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="row" style={{ gap: 6 }}>
                <strong className="truncate" style={{ fontWeight: e.isRead ? 500 : 700 }}>{e.from?.name || e.from?.email}</strong>
                <PriorityBadge priority={["urgent", "high"].includes(e.ai?.priority) ? e.ai.priority : null} />
              </div>
              <div className="truncate muted small">{e.subject}</div>
            </div>
            <span className="muted small">{mailDate(e.receivedAt)}</span>
          </Link>
        ))
      )}
    </div>
  );
}
