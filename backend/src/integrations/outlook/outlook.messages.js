import { graphRequest } from "./outlook.client.js";
import { htmlToText } from "../../utils/email.js";

export const MESSAGE_SELECT =
  "id,conversationId,internetMessageId,subject,from,toRecipients,ccRecipients,body,bodyPreview,receivedDateTime,isRead,flag,categories,hasAttachments";

const addr = (r) => ({ name: r?.emailAddress?.name || "", email: (r?.emailAddress?.address || "").toLowerCase() });
const toRecipient = (a) => ({ emailAddress: { address: a.email, name: a.name || undefined } });

export const listOutlookMessages = (mailbox, { top = 50 } = {}) =>
  graphRequest(mailbox, `/me/mailFolders/inbox/messages?$top=${top}&$orderby=receivedDateTime desc&$select=${MESSAGE_SELECT}`);

export const getOutlookMessage = (mailbox, id) => graphRequest(mailbox, `/me/messages/${id}?$select=${MESSAGE_SELECT}`);

export async function listOutlookAttachments(mailbox, id) {
  const res = await graphRequest(mailbox, `/me/messages/${id}/attachments?$select=id,name,contentType,size`);
  return (res.value || []).map((a) => ({ filename: a.name, mimeType: a.contentType, size: a.size, providerAttachmentId: a.id }));
}

export async function getOutlookAttachment(mailbox, messageId, attachmentId) {
  const res = await graphRequest(mailbox, `/me/messages/${messageId}/attachments/${attachmentId}/$value`, { raw: true });
  return Buffer.from(await res.arrayBuffer());
}

/** Normalizes a Graph message into MailPilot's provider-neutral message shape. */
export function parseOutlookMessage(m) {
  const isHtml = m.body?.contentType === "html";
  return {
    providerMessageId: m.id,
    providerThreadId: m.conversationId,
    internetMessageId: m.internetMessageId,
    from: addr(m.from),
    to: (m.toRecipients || []).map(addr),
    cc: (m.ccRecipients || []).map(addr),
    subject: m.subject || "(no subject)",
    bodyText: isHtml ? htmlToText(m.body?.content) : m.body?.content || m.bodyPreview || "",
    bodyHtml: isHtml ? m.body?.content : "",
    receivedAt: m.receivedDateTime ? new Date(m.receivedDateTime) : new Date(),
    isRead: Boolean(m.isRead),
    isStarred: m.flag?.flagStatus === "flagged",
    labels: m.categories || [],
    attachments: [],
    hasAttachments: m.hasAttachments,
  };
}

export async function sendOutlookMessage(mailbox, email, attachments = []) {
  const message = {
    subject: email.subject,
    body: email.bodyHtml ? { contentType: "HTML", content: email.bodyHtml } : { contentType: "Text", content: email.bodyText },
    toRecipients: email.to.map(toRecipient),
    ccRecipients: email.cc.map(toRecipient),
    bccRecipients: email.bcc.map(toRecipient),
    attachments: attachments.map((a) => ({
      "@odata.type": "#microsoft.graph.fileAttachment",
      name: a.filename,
      contentType: a.mimeType,
      contentBytes: a.content.toString("base64"),
    })),
  };
  await graphRequest(mailbox, "/me/sendMail", { method: "POST", body: { message, saveToSentItems: true } });
  return { id: null };
}

export const updateOutlookMessage = (mailbox, id, patch) => graphRequest(mailbox, `/me/messages/${id}`, { method: "PATCH", body: patch });
