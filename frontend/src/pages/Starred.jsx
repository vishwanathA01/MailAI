import MailboxView from "../components/inbox/MailboxView.jsx";

export default function Starred() {
  return <MailboxView folder="starred" title="Starred" emptyMessage="Star important emails to find them here." />;
}
