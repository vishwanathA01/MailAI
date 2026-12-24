import MailboxView from "../components/inbox/MailboxView.jsx";

export default function Drafts() {
  return <MailboxView folder="drafts" title="Drafts & approvals" emptyMessage="Drafts, AI-generated replies and workflow emails waiting for approval appear here." />;
}
