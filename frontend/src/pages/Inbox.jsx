import { useState } from "react";
import { FlaskConical } from "lucide-react";
import MailboxView from "../components/inbox/MailboxView.jsx";
import SimulateInboundModal from "../components/inbox/SimulateInboundModal.jsx";
import Button from "../components/common/Button.jsx";
import { useAuthStore, hasRole } from "../store/authStore.js";

export default function Inbox() {
  const [simulate, setSimulate] = useState(false);
  const canEdit = hasRole(useAuthStore((s) => s.role), "member");
  return (
    <>
      <MailboxView
        folder="inbox"
        title="Inbox"
        showFilters
        headerActions={canEdit && <Button size="sm" icon={FlaskConical} onClick={() => setSimulate(true)} title="Simulate an incoming email">Test email</Button>}
        emptyMessage="Your inbox is empty. Connect Gmail or Outlook in Integrations, or use “Test email” to try the AI pipeline."
      />
      <SimulateInboundModal open={simulate} onClose={() => setSimulate(false)} />
    </>
  );
}
