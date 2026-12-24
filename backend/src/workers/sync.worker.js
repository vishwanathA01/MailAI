import { registerProcessor } from "../queues/queueFactory.js";
import { SYNC_QUEUE } from "../queues/sync.queue.js";
import { Mailbox } from "../models/index.js";
import { syncGmailMailbox } from "../integrations/gmail/gmail.sync.js";
import { syncOutlookMailbox } from "../integrations/outlook/outlook.sync.js";
import { eventBus } from "../events/eventBus.js";
import { EventTypes } from "../events/eventTypes.js";
import { logger } from "../utils/logger.js";

export async function syncMailbox(mailboxId) {
  const mailbox = await Mailbox.findById(mailboxId).select("+accessTokenEncrypted +refreshTokenEncrypted");
  if (!mailbox || mailbox.provider === "local" || mailbox.status === "disconnected") return { imported: 0 };
  await Mailbox.updateOne({ _id: mailbox._id }, { $set: { status: "syncing" } });
  try {
    const result = mailbox.provider === "gmail" ? await syncGmailMailbox(mailbox) : await syncOutlookMailbox(mailbox);
    eventBus.publish(EventTypes.MAILBOX_SYNCED, { organizationId: String(mailbox.organizationId), mailboxId: String(mailbox._id), ...result });
    return result;
  } catch (err) {
    logger.warn(`Sync failed for ${mailbox.emailAddress}: ${err.message}`);
    await Mailbox.updateOne({ _id: mailbox._id }, { $set: { status: "error", "sync.lastError": err.message, "sync.lastSyncedAt": new Date() } });
    if (err.status === 401 || err.status === 403) return { imported: 0, error: err.message }; // needs reconnect, do not retry
    throw err;
  }
}

export function registerSyncWorker() {
  registerProcessor(SYNC_QUEUE, (job) => syncMailbox(job.data.mailboxId), { concurrency: 3 });
}
