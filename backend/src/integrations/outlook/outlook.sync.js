import { Mailbox, UsageRecord } from "../../models/index.js";
import { outlookInboxDelta } from "./outlook.delta.js";
import { parseOutlookMessage, listOutlookAttachments } from "./outlook.messages.js";
import { ingestInboundMessage } from "../../services/email/emailService.js";
import { logger } from "../../utils/logger.js";

const INITIAL_SYNC_LIMIT = 50;

export async function syncOutlookMailbox(mailbox) {
  let result;
  try {
    result = await outlookInboxDelta(mailbox, mailbox.sync?.deltaLink);
  } catch (err) {
    if (err.status !== 410 && err.status !== 400) throw err;
    logger.warn(`Outlook delta token expired for ${mailbox.emailAddress}; restarting delta`);
    result = await outlookInboxDelta(mailbox, null);
  }

  const isInitial = !mailbox.sync?.deltaLink;
  const messages = isInitial
    ? result.messages.sort((a, b) => new Date(b.receivedDateTime) - new Date(a.receivedDateTime)).slice(0, INITIAL_SYNC_LIMIT)
    : result.messages;

  let imported = 0;
  for (const raw of messages) {
    const message = parseOutlookMessage(raw);
    if (message.hasAttachments) message.attachments = await listOutlookAttachments(mailbox, raw.id).catch(() => []);
    const created = await ingestInboundMessage({ organizationId: mailbox.organizationId, mailbox, message, source: "sync" });
    if (created) imported += 1;
  }

  await Mailbox.updateOne(
    { _id: mailbox._id },
    { $set: { "sync.deltaLink": result.deltaLink, "sync.lastSyncedAt": new Date(), "sync.lastError": null, status: "active" }, $inc: { "sync.messagesSynced": imported } }
  );
  if (imported) await UsageRecord.increment(mailbox.organizationId, "emails_synced", imported);
  return { imported };
}
