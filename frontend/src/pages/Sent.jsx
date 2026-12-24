import MailboxView from "../components/inbox/MailboxView.jsx";

export default function Sent() {
  return <MailboxView folder="sent" title="Sent" emptyMessage="Emails you send appear here." />;
}
