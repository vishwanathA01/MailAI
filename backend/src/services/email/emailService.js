import { randomUUID } from "node:crypto";
import { Email, Thread, Contact, Mailbox, Campaign, UsageRecord, User } from "../../models/index.js";
import { integrations } from "../../config/environment.js";
import { eventBus } from "../../events/eventBus.js";
import { EventTypes } from "../../events/eventTypes.js";
import { enqueueSend } from "../../queues/email.queue.js";
import { makeSnippet, normalizeSubject, htmlToText, escapeRegex } from "../../utils/email.js";
import { ApiError } from "../../utils/ApiError.js";
import { sendViaSmtp } from "./mailer.js";
import { readAttachment, storeAttachments } from "../storage/attachmentService.js";
import { sendGmailMessage } from "../../integrations/gmail/gmail.messages.js";
import { sendOutlookMessage } from "../../integrations/outlook/outlook.messages.js";
import { logger } from "../../utils/logger.js";

const ensureDeliveryConfigured = (mailbox) => {
  if (mailbox?.provider === "local" && !integrations.smtpConfigured) {
    throw ApiError.unavailable("Email was not sent. Select a connected Gmail or Outlook mailbox, or configure SMTP_HOST in backend/.env to enable real delivery.");
  }
};

/* ------------------------------------------------------------------ mailboxes */

/** Every organization has a built-in workspace mailbox so the app works before Gmail/Outlook are connected. */
export async function getOrCreateLocalMailbox(organizationId, user) {
  const existing = await Mailbox.findOne({ organizationId, provider: "local" });
  if (existing) return existing;
  return Mailbox.create({
    organizationId,
    userId: user._id || user.id,
    provider: "local",
    emailAddress: user.email,
    displayName: user.name,
    isDefault: true,
  });
}

export async function resolveSendingMailbox(organizationId, mailboxId, user) {
  if (mailboxId) {
    const mailbox = await Mailbox.findOne({ _id: mailboxId, organizationId, status: { $ne: "disconnected" } });
    if (!mailbox) throw ApiError.badRequest("Selected mailbox is not available");
    return mailbox;
  }
  const preferred =
    (await Mailbox.findOne({ organizationId, isDefault: true, status: { $ne: "disconnected" } })) ||
    (await Mailbox.findOne({ organizationId, provider: { $ne: "local" }, status: "active" }));
  if (preferred) return preferred;
  const owner = user || (await User.findOne({ defaultOrganizationId: organizationId }));
  return getOrCreateLocalMailbox(organizationId, owner);
}

/* ------------------------------------------------------------------ threads & contacts */

export async function resolveThread({ organizationId, mailboxId, providerThreadId, inReplyTo, subject, participants = [], date = new Date() }) {
  let thread = null;
  if (providerThreadId) thread = await Thread.findOne({ organizationId, mailboxId, providerThreadId });
  if (!thread && inReplyTo) {
    const parent = await Email.findOne({ organizationId, internetMessageId: inReplyTo }).select("threadId").lean();
    if (parent?.threadId) thread = await Thread.findById(parent.threadId);
  }
  const normalized = normalizeSubject(subject);
  if (!thread && normalized && /^\s*(re|fw|fwd)\s*:/i.test(subject || "")) {
    const emails = participants.map((p) => p.email);
    thread = await Thread.findOne({
      organizationId,
      normalizedSubject: normalized,
      "participants.email": { $in: emails },
      lastMessageAt: { $gte: new Date(Date.now() - 30 * 24 * 3600 * 1000) },
    }).sort({ lastMessageAt: -1 });
  }
  if (!thread) {
    thread = await Thread.create({ organizationId, mailboxId, providerThreadId, subject, normalizedSubject: normalized, participants: [], lastMessageAt: date });
  }
  const known = new Set(thread.participants.map((p) => p.email));
  for (const p of participants) if (p?.email && !known.has(p.email)) thread.participants.push({ name: p.name, email: p.email });
  await thread.save();
  return thread;
}

export async function refreshThreadStats(threadId) {
  if (!threadId) return;
  const emails = await Email.find({ threadId, folder: { $nin: ["trash", "drafts"] }, status: { $nin: ["draft", "pending_approval", "cancelled"] } })
    .sort({ createdAt: 1 })
    .select("snippet isRead receivedAt sentAt createdAt direction")
    .lean();
  const last = emails[emails.length - 1];
  await Thread.updateOne(
    { _id: threadId },
    {
      $set: {
        messageCount: emails.length,
        hasUnread: emails.some((e) => e.direction === "inbound" && !e.isRead),
        snippet: last?.snippet,
        lastMessageAt: last ? last.receivedAt || last.sentAt || last.createdAt : undefined,
      },
    }
  );
}

export async function touchContact(organizationId, address, { inbound = false } = {}) {
  if (!address?.email || /no-?reply|mailer-daemon/i.test(address.email)) return null;
  return Contact.findOneAndUpdate(
    { organizationId, email: address.email.toLowerCase() },
    {
      $setOnInsert: { name: address.name || address.email.split("@")[0], organizationId, email: address.email.toLowerCase() },
      $set: { lastContactedAt: new Date() },
      ...(inbound ? { $inc: { emailCount: 1 } } : {}),
    },
    { upsert: true, new: true }
  ).catch((err) => {
    if (err.code !== 11000) logger.warn(`Contact upsert failed: ${err.message}`);
    return null;
  });
}

/* ------------------------------------------------------------------ inbound */

/**
 * Stores a provider-neutral inbound message. Returns the new Email, or null when it was already imported.
 * Publishes EMAIL_RECEIVED, which drives AI classification and workflows.
 */
export async function ingestInboundMessage({ organizationId, mailbox, message, source = "sync" }) {
  if (message.providerMessageId) {
    const exists = await Email.exists({ organizationId, mailboxId: mailbox._id, providerMessageId: message.providerMessageId });
    if (exists) return null;
  }
  const bodyText = message.bodyText || htmlToText(message.bodyHtml);
  const thread = await resolveThread({
    organizationId,
    mailboxId: mailbox._id,
    providerThreadId: message.providerThreadId,
    inReplyTo: message.inReplyTo,
    subject: message.subject,
    participants: [message.from, ...(message.to || [])],
    date: message.receivedAt,
  });

  let email;
  try {
    email = await Email.create({
      organizationId,
      mailboxId: mailbox._id,
      threadId: thread._id,
      provider: mailbox.provider,
      providerMessageId: message.providerMessageId,
      providerThreadId: message.providerThreadId,
      internetMessageId: message.internetMessageId || `<${randomUUID()}@inbound.mailpilot.ai>`,
      inReplyTo: message.inReplyTo,
      direction: "inbound",
      folder: "inbox",
      status: "received",
      from: message.from,
      to: message.to?.length ? message.to : [{ name: mailbox.displayName || "", email: mailbox.emailAddress }],
      cc: message.cc || [],
      subject: message.subject || "(no subject)",
      bodyText,
      bodyHtml: message.bodyHtml || "",
      snippet: makeSnippet(bodyText),
      labels: message.labels || [],
      isRead: Boolean(message.isRead),
      isStarred: Boolean(message.isStarred),
      attachments: message.attachments || [],
      receivedAt: message.receivedAt || new Date(),
      source,
    });
  } catch (err) {
    if (err.code === 11000) return null; // concurrent sync imported it first
    throw err;
  }

  await Promise.all([refreshThreadStats(thread._id), touchContact(organizationId, message.from, { inbound: true })]);
  eventBus.publish(EventTypes.EMAIL_RECEIVED, { organizationId: String(organizationId), emailId: String(email._id), threadId: String(thread._id) });
  return email;
}

/* ------------------------------------------------------------------ outbound */

/**
 * Creates an outbound email.
 * mode: "draft" | "send" | "schedule" | "approval"  ("approval" parks it until a human approves)
 */
export async function createOutboundEmail({
  organizationId,
  user,
  mailboxId,
  to = [],
  cc = [],
  bcc = [],
  subject = "",
  bodyText = "",
  bodyHtml = "",
  attachments = [],
  inReplyToEmailId,
  mode = "draft",
  scheduledAt,
  source = "user",
  workflowId,
  campaignId,
}) {
  if (mode !== "draft" && !to.length) throw ApiError.badRequest("At least one recipient is required");
  if (mode === "schedule" && (!scheduledAt || new Date(scheduledAt) <= new Date())) throw ApiError.badRequest("scheduledAt must be in the future");

  const mailbox = await resolveSendingMailbox(organizationId, mailboxId, user);
  if (mode === "send") ensureDeliveryConfigured(mailbox);
  let parent = null;
  if (inReplyToEmailId) {
    parent = await Email.findOne({ _id: inReplyToEmailId, organizationId });
    if (!parent) throw ApiError.notFound("Original email not found");
  }

  const text = bodyText || htmlToText(bodyHtml);
  const thread = parent?.threadId
    ? await Thread.findById(parent.threadId)
    : mode === "draft"
      ? null
      : await resolveThread({ organizationId, mailboxId: mailbox._id, subject, participants: to });

  const storedAttachments = await storeAttachments(organizationId, attachments);
  const status = { draft: "draft", send: "queued", schedule: "scheduled", approval: "pending_approval" }[mode];
  const folder = { draft: "drafts", send: "sent", schedule: "scheduled", approval: "drafts" }[mode];

  const email = await Email.create({
    organizationId,
    mailboxId: mailbox._id,
    threadId: thread?._id,
    createdBy: user?._id || user?.id,
    provider: mailbox.provider,
    providerThreadId: parent?.providerThreadId,
    internetMessageId: `<${randomUUID()}@mailpilot.ai>`,
    inReplyTo: parent?.internetMessageId,
    direction: "outbound",
    folder,
    status,
    requiresApproval: mode === "approval",
    from: { name: user?.name || mailbox.displayName || "", email: mailbox.emailAddress },
    to,
    cc,
    bcc,
    subject: subject || (parent ? `Re: ${parent.subject.replace(/^re:\s*/i, "")}` : ""),
    bodyText: text,
    bodyHtml,
    snippet: makeSnippet(text),
    attachments: storedAttachments,
    isRead: true,
    scheduledAt: scheduledAt ? new Date(scheduledAt) : undefined,
    source,
    workflowId,
    campaignId,
  });

  if (mode === "send") await enqueueSend(email._id);
  if (thread) await refreshThreadStats(thread._id);
  return email;
}

/** Moves a draft / approved email into the delivery queue (or schedule). */
export async function releaseForDelivery(email) {
  if (!email.to?.length) throw ApiError.badRequest("Add at least one recipient before sending");
  if (["sent", "sending", "queued"].includes(email.status)) throw ApiError.conflict("Email is already being sent");
  const future = email.scheduledAt && email.scheduledAt > new Date();
  if (!future) ensureDeliveryConfigured({ provider: email.provider });
  if (!email.threadId) {
    const thread = await resolveThread({ organizationId: email.organizationId, mailboxId: email.mailboxId, subject: email.subject, participants: email.to });
    email.threadId = thread._id;
  }
  email.set({ status: future ? "scheduled" : "queued", folder: future ? "scheduled" : "sent", requiresApproval: false });
  await email.save();
  if (!future) await enqueueSend(email._id);
  return email;
}

/** Delivers a queued email via its mailbox provider (Gmail / Outlook / SMTP). */
export async function deliverEmail(emailId, { finalAttempt = true } = {}) {
  const email = await Email.findOneAndUpdate(
    { _id: emailId, status: { $in: ["queued", "scheduled", "failed"] } },
    { $set: { status: "sending" } },
    { new: true }
  );
  if (!email) return null; // already sent, cancelled or awaiting approval

  const mailbox = await Mailbox.findById(email.mailboxId).select("+accessTokenEncrypted +refreshTokenEncrypted");
  try {
    if (!mailbox) throw ApiError.unavailable("Sending mailbox is no longer available.");
    ensureDeliveryConfigured(mailbox);
    const files = await Promise.all(
      (email.attachments || [])
        .filter((a) => a.storageKey)
        .map(async (a) => ({ filename: a.filename, mimeType: a.mimeType, content: await readAttachment(email.organizationId, a.storageKey) }))
    );

    let result = null;
    let via;
    if (mailbox?.provider === "gmail") {
      result = await sendGmailMessage(mailbox, email, files);
      via = "gmail";
    } else if (mailbox?.provider === "outlook") {
      result = await sendOutlookMessage(mailbox, email, files);
      via = "outlook";
    } else {
      result = await sendViaSmtp(email, files);
      if (!result) {
        throw ApiError.unavailable("Email was not sent. Select a connected Gmail or Outlook mailbox, or configure SMTP_HOST in backend/.env to enable real delivery.");
      }
      via = "smtp";
    }

    email.set({
      status: "sent",
      folder: "sent",
      sentAt: new Date(),
      deliveredVia: via,
      sendError: null,
      ...(result?.id ? { providerMessageId: result.id } : {}),
      ...(result?.threadId ? { providerThreadId: result.threadId } : {}),
    });
    await email.save();

    await Promise.all([
      refreshThreadStats(email.threadId),
      ...email.to.map((a) => touchContact(email.organizationId, a)),
      UsageRecord.increment(email.organizationId, "emails_sent"),
      email.campaignId ? Campaign.updateOne({ _id: email.campaignId }, { $inc: { "stats.sent": 1 } }) : null,
    ]);
    eventBus.publish(EventTypes.EMAIL_SENT, { organizationId: String(email.organizationId), emailId: String(email._id) });
    return email;
  } catch (err) {
    email.set({ status: finalAttempt ? "failed" : "queued", sendError: err.message, folder: finalAttempt ? "drafts" : email.folder });
    await email.save();
    if (finalAttempt) {
      if (email.campaignId) await Campaign.updateOne({ _id: email.campaignId }, { $inc: { "stats.failed": 1 } });
      eventBus.publish(EventTypes.EMAIL_FAILED, {
        organizationId: String(email.organizationId),
        emailId: String(email._id),
        userId: email.createdBy ? String(email.createdBy) : null,
        error: err.message,
      });
    }
    throw err;
  }
}

/* ------------------------------------------------------------------ search helpers */

export function buildEmailFilter(scoped, query) {
  const filter = { ...scoped };
  if (query.folder === "starred") {
    filter.isStarred = true;
    filter.folder = { $nin: ["trash", "spam"] };
  } else if (query.folder) {
    filter.folder = query.folder;
  } else {
    filter.folder = { $nin: ["trash", "spam"] };
  }
  if (query.unread === "true") filter.isRead = false;
  if (query.priority) filter["ai.priority"] = query.priority;
  if (query.category) filter["ai.category"] = query.category;
  if (query.sentiment) filter["ai.sentiment"] = query.sentiment;
  if (query.label) filter.labels = query.label;
  if (query.mailboxId) filter.mailboxId = query.mailboxId;
  if (query.status) filter.status = query.status;
  if (query.q) {
    const rx = new RegExp(escapeRegex(query.q.trim()), "i");
    filter.$or = [{ subject: rx }, { snippet: rx }, { "from.email": rx }, { "from.name": rx }, { "to.email": rx }];
  }
  return filter;
}
