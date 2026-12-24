import { Router } from "express";
import { Mailbox } from "../models/index.js";
import { enqueueSync } from "../queues/sync.queue.js";
import { isValidGmailPush, decodeGmailPush } from "./webhook.validator.js";
import { logger } from "../utils/logger.js";

const router = Router();

router.post("/", async (req, res) => {
  if (!isValidGmailPush(req)) return res.status(403).json({ success: false, error: { message: "Invalid push token" } });
  const push = decodeGmailPush(req.body);
  // Always acknowledge quickly so Pub/Sub does not redeliver; work happens in the sync queue.
  res.status(204).end();
  if (!push) return;
  try {
    const mailboxes = await Mailbox.find({ provider: "gmail", emailAddress: push.emailAddress, status: { $ne: "disconnected" } }).select("_id");
    await Promise.all(mailboxes.map((m) => enqueueSync(m._id, "push")));
  } catch (err) {
    logger.error(`Gmail webhook processing failed: ${err.message}`);
  }
});

export default router;
