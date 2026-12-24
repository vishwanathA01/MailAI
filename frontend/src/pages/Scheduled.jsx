import MailboxView from "../components/inbox/MailboxView.jsx";

export default function Scheduled() {
  return <MailboxView folder="scheduled" title="Scheduled" emptyMessage="Schedule an email from the composer to send it later." />;
}
