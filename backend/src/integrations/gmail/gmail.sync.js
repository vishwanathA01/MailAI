import { Mailbox, UsageRecord } from "../../models/index.js";
import { listGmailMessages, getGmailMessage, getGmailProfile, parseGmailMessage } from "./gmail.messages.js";
import { listGmailHistory } from "./gmail.history.js";
import { ingestInboundMessage } from "../../services/email/emailService.js";
import { logger } from "../../utils/logger.js";

const INITIAL_SYNC_LIMIT = 50;

/** Initial sync imports recent INBOX messages; later syncs use the Gmail history API. */
export async function syncGmailMailbox(mailbox) {
  let ids = [];
  let historyId = mailbox.sync?.historyId;

  if (historyId) {
    try {
      const history = await listGmailHistory(mailbox, historyId);
      ids = history.messageIds;
      historyId = history.historyId;
    } catch (err) {
      if (err.status !== 404) throw err;
      logger.warn(`Gmail historyId expired for ${mailbox.emailAddress}; running full resync`);
      historyId = null;
    }
  }
  if (!historyId) {
    const list = await listGmailMessages(mailbox, { labelIds: "INBOX", maxResults: INITIAL_SYNC_LIMIT });
    ids = (list.messages || []).map((m) => m.id);
    historyId = (await getGmailProfile(mailbox)).historyId;
  }

  let imported = 0;
  for (const id of ids) {
    const message = await getGmailMessage(mailbox, id).catch((err) => (err.status === 404 ? null : Promise.reject(err)));
    if (!message || !(message.labelIds || []).includes("INBOX")) continue;
    const created = await ingestInboundMessage({ organizationId: mailbox.organizationId, mailbox, message: parseGmailMessage(message), source: "sync" });
    if (created) imported += 1;
  }

  await Mailbox.updateOne(
    { _id: mailbox._id },
    { $set: { "sync.historyId": String(historyId), "sync.lastSyncedAt": new Date(), "sync.lastError": null, status: "active" }, $inc: { "sync.messagesSynced": imported } }
  );
  if (imported) await UsageRecord.increment(mailbox.organizationId, "emails_synced", imported);
  return { imported };
}
