import { env } from "../../config/environment.js";
import { gmailRequest } from "./gmail.client.js";
import { logger } from "../../utils/logger.js";

/** Registers Gmail push notifications to a Google Cloud Pub/Sub topic (requires GMAIL_PUBSUB_TOPIC). */
export async function startGmailWatch(mailbox) {
  if (!env.GMAIL_PUBSUB_TOPIC) {
    logger.info(`GMAIL_PUBSUB_TOPIC not set; ${mailbox.emailAddress} will be synced by polling`);
    return null;
  }
  const res = await gmailRequest(mailbox, "/watch", {
    method: "POST",
    body: { topicName: env.GMAIL_PUBSUB_TOPIC, labelIds: ["INBOX"], labelFilterBehavior: "include" },
  });
  return { historyId: res.historyId, expiresAt: new Date(Number(res.expiration)) };
}

export async function stopGmailWatch(mailbox) {
  if (!env.GMAIL_PUBSUB_TOPIC) return;
  await gmailRequest(mailbox, "/stop", { method: "POST" }).catch((err) => logger.warn(`Gmail stop watch failed: ${err.message}`));
}
