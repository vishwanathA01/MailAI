import { env, isProduction } from "../config/environment.js";
import { timingSafeEqual } from "../utils/crypto.js";

/** Gmail Pub/Sub push: the subscription URL carries ?token=GMAIL_PUBSUB_VERIFICATION_TOKEN. */
export function isValidGmailPush(req) {
  if (!env.GMAIL_PUBSUB_VERIFICATION_TOKEN) return !isProduction;
  return timingSafeEqual(String(req.query.token || ""), env.GMAIL_PUBSUB_VERIFICATION_TOKEN);
}

export function decodeGmailPush(body) {
  const data = body?.message?.data;
  if (!data) return null;
  try {
    const decoded = JSON.parse(Buffer.from(data, "base64").toString("utf8"));
    return decoded.emailAddress ? { emailAddress: String(decoded.emailAddress).toLowerCase(), historyId: String(decoded.historyId || "") } : null;
  } catch {
    return null;
  }
}

/** Microsoft Graph notifications echo the clientState we set when subscribing. */
export function isValidOutlookNotification(notification) {
  if (!env.OUTLOOK_WEBHOOK_CLIENT_STATE) return false;
  return timingSafeEqual(String(notification?.clientState || ""), env.OUTLOOK_WEBHOOK_CLIENT_STATE);
}
