import { Router } from "express";
import { asyncHandler as h } from "../../utils/asyncHandler.js";
import { authorize } from "../../middleware/authorize.js";
import { Mailbox } from "../../models/index.js";
import { ApiError } from "../../utils/ApiError.js";
import { enqueueSync } from "../../queues/sync.queue.js";
import { stopGmailWatch } from "../../integrations/gmail/gmail.webhook.js";
import { revokeGmailToken } from "../../integrations/gmail/gmail.oauth.js";
import { deleteOutlookSubscription } from "../../integrations/outlook/outlook.webhook.js";
import { decrypt } from "../../utils/crypto.js";

const router = Router();

router.get("/", h(async (req, res) => res.json({ success: true, data: await Mailbox.find(req.scoped({ status: { $ne: "disconnected" } })).sort({ createdAt: 1 }).lean() })));

router.post(
  "/:id/sync",
  authorize("member"),
  h(async (req, res) => {
    const mailbox = await Mailbox.findOne(req.scopedId(req.params.id));
    if (!mailbox) throw ApiError.notFound("Mailbox not found");
    if (mailbox.provider === "local") throw ApiError.badRequest("The workspace mailbox does not sync with a provider");
    await enqueueSync(mailbox._id, "manual");
    res.json({ success: true, data: { queued: true } });
  })
);

router.post(
  "/:id/default",
  authorize("admin"),
  h(async (req, res) => {
    const mailbox = await Mailbox.findOne(req.scopedId(req.params.id));
    if (!mailbox) throw ApiError.notFound("Mailbox not found");
    await Mailbox.updateMany(req.scoped(), { $set: { isDefault: false } });
    mailbox.isDefault = true;
    await mailbox.save();
    res.json({ success: true, data: mailbox });
  })
);

router.delete(
  "/:id",
  authorize("admin"),
  h(async (req, res) => {
    const mailbox = await Mailbox.findOne(req.scopedId(req.params.id)).select("+accessTokenEncrypted +refreshTokenEncrypted");
    if (!mailbox) throw ApiError.notFound("Mailbox not found");
    if (mailbox.provider === "local") throw ApiError.badRequest("The workspace mailbox cannot be disconnected");
    if (mailbox.provider === "gmail") {
      await stopGmailWatch(mailbox).catch(() => {});
      await revokeGmailToken(decrypt(mailbox.refreshTokenEncrypted));
    } else {
      await deleteOutlookSubscription(mailbox).catch(() => {});
    }
    mailbox.set({ status: "disconnected", accessTokenEncrypted: undefined, refreshTokenEncrypted: undefined, isDefault: false, webhook: {} });
    await mailbox.save();
    res.json({ success: true, data: { disconnected: true } });
  })
);

export default router;
