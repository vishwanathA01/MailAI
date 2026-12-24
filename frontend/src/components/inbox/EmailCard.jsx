import { Paperclip, Star } from "lucide-react";
import PriorityBadge from "../ai/PriorityBadge.jsx";
import SentimentIndicator from "../ai/SentimentIndicator.jsx";
import { mailDate, formatRecipients, fullDate } from "../../utils/format.js";

const statusBadge = {
  pending_approval: ["Needs approval", "badge-amber"],
  scheduled: ["Scheduled", "badge-blue"],
  failed: ["Failed", "badge-red"],
  queued: ["Sending…", "badge-blue"],
  sending: ["Sending…", "badge-blue"],
  draft: ["Draft", ""],
};

export default function EmailCard({ email, selected, checked, onToggleCheck, onOpen, onStar, folder }) {
  const outbound = email.direction === "outbound";
  const who = outbound ? `To: ${formatRecipients(email.to) || "(no recipients)"}` : email.from?.name || email.from?.email;
  const date = email.status === "scheduled" ? email.scheduledAt : email.receivedAt || email.sentAt || email.updatedAt;
  const status = statusBadge[email.status];
  return (
    <div className={`mail-card ${selected ? "selected" : ""} ${!email.isRead && !outbound ? "unread" : ""}`} onClick={onOpen} role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && onOpen()}>
      <input type="checkbox" checked={checked} onClick={(e) => e.stopPropagation()} onChange={onToggleCheck} aria-label="Select email" style={{ marginTop: 3, accentColor: "var(--accent)" }} />
      <div className="mail-card-main">
        <div className="mail-from truncate">{who}</div>
        <div className="mail-subject truncate">{email.subject || "(no subject)"}</div>
        <div className="mail-snippet truncate">{email.ai?.summary || email.snippet}</div>
        <div className="mail-tags">
          {status && <span className={`badge ${status[1]}`}>{status[0]}</span>}
          {!outbound && <PriorityBadge priority={["urgent", "high"].includes(email.ai?.priority) ? email.ai.priority : null} />}
          {!outbound && email.ai?.sentiment === "negative" && <SentimentIndicator sentiment="negative" compact />}
          {email.ai?.isLead && <span className="badge badge-green">Lead</span>}
          {email.labels?.slice(0, 3).map((l) => <span key={l} className="badge badge-outline">{l}</span>)}
          {folder === "sent" && email.deliveredVia === "simulated" && <span className="badge badge-amber" title="This message was simulated and was not delivered">Not delivered</span>}
        </div>
      </div>
      <div className="mail-meta">
        <span title={fullDate(date)}>{mailDate(date)}</span>
        <div className="row" style={{ gap: 4 }}>
          {email.attachments?.length > 0 && <Paperclip size={13} />}
          <button className={`star-btn ${email.isStarred ? "on" : ""}`} onClick={(e) => { e.stopPropagation(); onStar(); }} aria-label={email.isStarred ? "Unstar" : "Star"}>
            <Star size={15} fill={email.isStarred ? "currentColor" : "none"} />
          </button>
        </div>
      </div>
    </div>
  );
}
