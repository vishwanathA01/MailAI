import { gmailRequest } from "./gmail.client.js";
import { buildMimeMessage, toBase64Url } from "../../services/email/mime.js";
import { parseAddress, parseAddressList, htmlToText } from "../../utils/email.js";

const decode64 = (data = "") => Buffer.from(data.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");

export const listGmailMessages = (mailbox, { q, labelIds, maxResults = 50, pageToken } = {}) =>
  gmailRequest(mailbox, "/messages", {
    query: Object.fromEntries(Object.entries({ q, labelIds, maxResults, pageToken }).filter(([, v]) => v !== undefined)),
  });

export const getGmailMessage = (mailbox, id) => gmailRequest(mailbox, `/messages/${id}`, { query: { format: "full" } });

export const getGmailProfile = (mailbox) => gmailRequest(mailbox, "/profile");

export async function getGmailAttachment(mailbox, messageId, attachmentId) {
  const data = await gmailRequest(mailbox, `/messages/${messageId}/attachments/${attachmentId}`);
  return Buffer.from((data.data || "").replace(/-/g, "+").replace(/_/g, "/"), "base64");
}

function walkParts(part, acc) {
  if (!part) return acc;
  const mime = part.mimeType || "";
  if (part.filename && part.body?.attachmentId) {
    acc.attachments.push({ filename: part.filename, mimeType: mime, size: part.body.size, providerAttachmentId: part.body.attachmentId });
  } else if (mime === "text/plain" && part.body?.data && !acc.text) {
    acc.text = decode64(part.body.data);
  } else if (mime === "text/html" && part.body?.data && !acc.html) {
    acc.html = decode64(part.body.data);
  }
  (part.parts || []).forEach((p) => walkParts(p, acc));
  return acc;
}

/** Normalizes a Gmail API message into MailPilot's provider-neutral message shape. */
export function parseGmailMessage(message) {
  const headers = Object.fromEntries((message.payload?.headers || []).map((h) => [h.name.toLowerCase(), h.value]));
  const { text, html, attachments } = walkParts(message.payload, { text: "", html: "", attachments: [] });
  const labels = message.labelIds || [];
  return {
    providerMessageId: message.id,
    providerThreadId: message.threadId,
    internetMessageId: headers["message-id"],
    inReplyTo: headers["in-reply-to"],
    from: parseAddress(headers.from) || { name: "", email: "unknown@unknown" },
    to: parseAddressList(headers.to),
    cc: parseAddressList(headers.cc),
    subject: headers.subject || "(no subject)",
    bodyText: text || htmlToText(html) || message.snippet || "",
    bodyHtml: html,
    receivedAt: message.internalDate ? new Date(Number(message.internalDate)) : new Date(),
    isRead: !labels.includes("UNREAD"),
    isStarred: labels.includes("STARRED"),
    labels: labels.filter((l) => !/^(UNREAD|INBOX|STARRED|IMPORTANT|CATEGORY_)/.test(l)),
    attachments,
  };
}

export async function sendGmailMessage(mailbox, email, attachments = []) {
  const mime = buildMimeMessage({
    from: email.from,
    to: email.to,
    cc: email.cc,
    bcc: email.bcc,
    subject: email.subject,
    text: email.bodyText,
    html: email.bodyHtml,
    inReplyTo: email.inReplyTo,
    attachments,
  });
  const body = { raw: toBase64Url(mime) };
  if (email.providerThreadId) body.threadId = email.providerThreadId;
  const sent = await gmailRequest(mailbox, "/messages/send", { method: "POST", body });
  return { id: sent.id, threadId: sent.threadId };
}

export const modifyGmailLabels = (mailbox, id, { add = [], remove = [] }) =>
  gmailRequest(mailbox, `/messages/${id}/modify`, { method: "POST", body: { addLabelIds: add, removeLabelIds: remove } });

export const trashGmailMessage = (mailbox, id) => gmailRequest(mailbox, `/messages/${id}/trash`, { method: "POST" });
