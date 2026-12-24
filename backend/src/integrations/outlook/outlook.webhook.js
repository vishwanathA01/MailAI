import { env } from "../../config/environment.js";
import { graphRequest } from "./outlook.client.js";
import { logger } from "../../utils/logger.js";

const MAX_MINUTES = 4200; // Graph limit for message subscriptions is 4230 minutes.

export const outlookWebhookEnabled = () => /^https:\/\//.test(env.BACKEND_URL) && Boolean(env.OUTLOOK_WEBHOOK_CLIENT_STATE);

/** Creates a Graph change-notification subscription for new Inbox messages (needs a public HTTPS BACKEND_URL). */
export async function createOutlookSubscription(mailbox) {
  if (!outlookWebhookEnabled()) {
    logger.info(`Outlook webhooks disabled (needs https BACKEND_URL + OUTLOOK_WEBHOOK_CLIENT_STATE); ${mailbox.emailAddress} will be polled`);
    return null;
  }
  const expiresAt = new Date(Date.now() + MAX_MINUTES * 60 * 1000);
  const sub = await graphRequest(mailbox, "/subscriptions", {
    method: "POST",
    body: {
      changeType: "created",
      notificationUrl: `${env.BACKEND_URL}/api/v1/webhooks/outlook`,
      resource: "me/mailFolders('Inbox')/messages",
      expirationDateTime: expiresAt.toISOString(),
      clientState: env.OUTLOOK_WEBHOOK_CLIENT_STATE,
    },
  });
  return { subscriptionId: sub.id, expiresAt: new Date(sub.expirationDateTime) };
}

export async function renewOutlookSubscription(mailbox) {
  const expiresAt = new Date(Date.now() + MAX_MINUTES * 60 * 1000);
  await graphRequest(mailbox, `/subscriptions/${mailbox.webhook.subscriptionId}`, {
    method: "PATCH",
    body: { expirationDateTime: expiresAt.toISOString() },
  });
  return expiresAt;
}

export async function deleteOutlookSubscription(mailbox) {
  if (!mailbox.webhook?.subscriptionId) return;
  await graphRequest(mailbox, `/subscriptions/${mailbox.webhook.subscriptionId}`, { method: "DELETE" }).catch((err) =>
    logger.warn(`Outlook subscription delete failed: ${err.message}`)
  );
}
