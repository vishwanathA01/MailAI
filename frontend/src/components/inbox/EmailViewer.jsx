import { Archive, ArrowLeft, CalendarX, Check, Inbox, MailOpen, Pencil, Reply, Send, Star, Tag, Trash2 } from "lucide-react";
import Button from "../common/Button.jsx";
import Dropdown from "../common/Dropdown.jsx";
import Loader, { EmptyState } from "../common/Loader.jsx";
import ThreadView from "./ThreadView.jsx";
import EmailSummarizer from "../ai/EmailSummarizer.jsx";
import AIReplyGenerator from "../ai/AIReplyGenerator.jsx";
import { useEmail, useThread, useUpdateEmail, useEmailMutation, useLabels } from "../../hooks/useEmails.js";
import { emailService } from "../../services/emailService.js";
import { useEmailStore } from "../../store/emailStore.js";
import { useAuthStore, hasRole } from "../../store/authStore.js";
import { formatRecipients, fullDate } from "../../utils/format.js";

const EDITABLE = ["draft", "pending_approval", "failed"];

export default function EmailViewer({ emailId, onClose }) {
  const { data: email, isLoading } = useEmail(emailId);
  const { data: thread } = useThread(emailId);
  const { data: labels = [] } = useLabels();
  const update = useUpdateEmail();
  const openComposer = useEmailStore((s) => s.openComposer);
  const canEdit = hasRole(useAuthStore((s) => s.role), "member");
  const remove = useEmailMutation(() => emailService.remove(emailId), { success: "Email deleted", onSuccess: onClose });
  const send = useEmailMutation(() => emailService.send(emailId), { success: "Email queued for delivery", onSuccess: onClose });
  const approve = useEmailMutation(() => emailService.approve(emailId), { success: "Approved and queued for delivery", onSuccess: onClose });
  const cancel = useEmailMutation(() => emailService.cancel(emailId), { success: "Moved back to drafts" });

  if (!emailId) return <EmptyState icon={MailOpen} title="Select an email" message="Choose a message from the list to read it, see AI insights and draft a reply." />;
  if (isLoading || !email) return <Loader />;

  const editable = EDITABLE.includes(email.status);
  const inbound = email.direction === "inbound";
  const editDraft = () =>
    openComposer({
      id: email._id,
      to: formatRecipients(email.to),
      cc: formatRecipients(email.cc),
      bcc: formatRecipients(email.bcc),
      subject: email.subject,
      bodyText: email.bodyText,
      scheduledAt: email.scheduledAt,
    });
  const reply = () =>
    openComposer({ to: formatRecipients([email.from]), subject: `Re: ${email.subject.replace(/^re:\s*/i, "")}`, bodyText: "", inReplyToEmailId: email._id });

  return (
    <div className="mail-view">
      <div className="row-wrap">
        <Button variant="ghost" size="sm" icon={ArrowLeft} onClick={onClose} aria-label="Back to list" />
        {canEdit && inbound && (
          <>
            <Button size="sm" icon={Reply} onClick={reply}>Reply</Button>
            <Button size="sm" icon={email.folder === "archive" ? Inbox : Archive} onClick={() => update.mutate({ id: email._id, folder: email.folder === "archive" ? "inbox" : "archive" })}>
              {email.folder === "archive" ? "Move to inbox" : "Archive"}
            </Button>
            <Button size="sm" icon={MailOpen} onClick={() => update.mutate({ id: email._id, isRead: false })}>Mark unread</Button>
            {email.folder === "spam" && <Button size="sm" icon={Inbox} onClick={() => update.mutate({ id: email._id, folder: "inbox" })}>Not spam</Button>}
          </>
        )}
        {canEdit && editable && (
          <>
            <Button size="sm" icon={Pencil} onClick={editDraft}>Edit</Button>
            {email.status === "pending_approval" ? (
              <Button size="sm" variant="primary" icon={Check} loading={approve.isPending} onClick={() => approve.mutate()}>Approve & send</Button>
            ) : (
              <Button size="sm" variant="primary" icon={Send} loading={send.isPending} onClick={() => send.mutate()}>Send</Button>
            )}
          </>
        )}
        {canEdit && email.status === "scheduled" && (
          <Button size="sm" icon={CalendarX} loading={cancel.isPending} onClick={() => cancel.mutate()}>Cancel schedule</Button>
        )}
        <span className="spacer" />
        {canEdit && (
          <>
            <Dropdown
              trigger={<Button size="sm" icon={Tag} aria-label="Labels" />}
              items={[
                { heading: "Apply label" },
                ...labels.filter((l) => !email.labels.includes(l)).map((l) => ({ label: l, onClick: () => update.mutate({ id: email._id, labels: [...email.labels, l] }) })),
                {
                  label: "New label…",
                  icon: Tag,
                  onClick: () => {
                    const name = window.prompt("Label name")?.trim();
                    if (name) update.mutate({ id: email._id, labels: [...new Set([...email.labels, name])] });
                  },
                },
                ...(email.labels.length ? [{ divider: true }, { heading: "Remove" }, ...email.labels.map((l) => ({ label: l, onClick: () => update.mutate({ id: email._id, labels: email.labels.filter((x) => x !== l) }) }))] : []),
              ]}
            />
            <Button size="sm" icon={Star} className={email.isStarred ? "star-btn on" : ""} onClick={() => update.mutate({ id: email._id, isStarred: !email.isStarred })} aria-label="Star" />
            <Button size="sm" variant="danger" icon={Trash2} loading={remove.isPending} onClick={() => remove.mutate()} aria-label={email.folder === "trash" || email.status === "draft" ? "Delete permanently" : "Move to trash"} />
          </>
        )}
      </div>

      <div>
        <h1 style={{ fontSize: 20 }}>{email.subject || "(no subject)"}</h1>
        <div className="row-wrap" style={{ marginTop: 6 }}>
          {email.labels.map((l) => <span key={l} className="badge badge-outline">{l}</span>)}
          {email.status === "pending_approval" && <span className="badge badge-amber">Waiting for approval{email.source === "workflow" ? " · created by a workflow" : ""}</span>}
          {email.status === "scheduled" && <span className="badge badge-blue">Scheduled for {fullDate(email.scheduledAt)}</span>}
          {email.status === "failed" && <span className="badge badge-red">Delivery failed: {email.sendError}</span>}
          {email.status === "sent" && email.deliveredVia === "simulated" && <span className="badge badge-amber">Simulated — not delivered</span>}
          {email.status === "sent" && email.deliveredVia && email.deliveredVia !== "simulated" && <span className="badge">Delivered via {email.deliveredVia}</span>}
        </div>
      </div>

      {inbound && <EmailSummarizer email={email} canEdit={canEdit} />}
      <ThreadView messages={thread || [email]} selectedId={email._id} />
      {inbound && canEdit && <AIReplyGenerator email={email} />}
    </div>
  );
}
