import { useState } from "react";
import { initials, fullDate, formatRecipients } from "../../utils/format.js";
import AttachmentViewer from "./AttachmentViewer.jsx";

const DRAFT_STATUS = {
  draft: ["Draft", "badge-amber"],
  pending_approval: ["Needs approval", "badge-amber"],
  scheduled: ["Scheduled", "badge-blue"],
  failed: ["Not delivered", "badge-red"],
  queued: ["Sending", "badge-blue"],
};

function Message({ email, defaultOpen }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <article className={`mail-message ${open ? "" : "collapsed"}`}>
      <div className="mail-message-head" onClick={() => setOpen((o) => !o)}>
        <span className="avatar">{initials(email.from?.name, email.from?.email)}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="row" style={{ gap: 6 }}>
            <strong className="truncate">{email.from?.name || email.from?.email}</strong>
            <span className="muted small truncate">&lt;{email.from?.email}&gt;</span>
            {email.direction === "outbound" && <span className="badge badge-outline">You</span>}
            {DRAFT_STATUS[email.status] && <span className={`badge ${DRAFT_STATUS[email.status][1]}`}>{DRAFT_STATUS[email.status][0]}</span>}
          </div>
          <div className="muted small truncate">
            {open ? `to ${formatRecipients(email.to)}${email.cc?.length ? `, cc ${formatRecipients(email.cc)}` : ""}` : email.snippet}
          </div>
        </div>
        <span className="muted small" style={{ whiteSpace: "nowrap" }}>{fullDate(email.receivedAt || email.sentAt || email.createdAt)}</span>
      </div>
      {open && (
        <>
          <div className="mail-message-body">{email.bodyText || email.snippet}</div>
          <AttachmentViewer email={email} />
        </>
      )}
    </article>
  );
}

export default function ThreadView({ messages = [], selectedId }) {
  return (
    <div className="stack">
      {messages.map((m, i) => (
        <Message key={m._id} email={m} defaultOpen={m._id === selectedId || i === messages.length - 1} />
      ))}
    </div>
  );
}
