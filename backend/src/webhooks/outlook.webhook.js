import { Router } from "express";
import { Mailbox } from "../models/index.js";
import { enqueueSync } from "../queues/sync.queue.js";
import { isValidOutlookNotification } from "./webhook.validator.js";
import { logger } from "../utils/logger.js";

const router = Router();

router.post("/", async (req, res) => {
  // Subscription validation handshake: echo the token as text/plain within 10 seconds.
  if (req.query.validationToken) return res.status(200).type("text/plain").send(String(req.query.validationToken));

  res.status(202).end();
  const notifications = Array.isArray(req.body?.value) ? req.body.value : [];
  const subscriptionIds = new Set(notifications.filter(isValidOutlookNotification).map((n) => n.subscriptionId));
  if (notifications.length && !subscriptionIds.size) logger.warn("Rejected Outlook notifications with invalid clientState");
  try {
    for (const subscriptionId of subscriptionIds) {
      const mailbox = await Mailbox.findOne({ "webhook.subscriptionId": subscriptionId, provider: "outlook" }).select("_id");
      if (mailbox) await enqueueSync(mailbox._id, "push");
    }
  } catch (err) {
    logger.error(`Outlook webhook processing failed: ${err.message}`);
  }
});

export default router;
