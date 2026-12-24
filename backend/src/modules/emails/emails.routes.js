import { Router } from "express";
import { asyncHandler as h } from "../../utils/asyncHandler.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import { authorize } from "../../middleware/authorize.js";
import { Email, Mailbox, User } from "../../models/index.js";
import { ApiError } from "../../utils/ApiError.js";
import { getPagination, paginated } from "../../utils/pagination.js";
import { isProduction } from "../../config/environment.js";
import { readAttachment } from "../../services/storage/attachmentService.js";
import { getGmailAttachment } from "../../integrations/gmail/gmail.messages.js";
import { getOutlookAttachment } from "../../integrations/outlook/outlook.messages.js";
import {
  buildEmailFilter,
  createOutboundEmail,
  releaseForDelivery,
  ingestInboundMessage,
  getOrCreateLocalMailbox,
  refreshThreadStats,
} from "../../services/email/emailService.js";
import { makeSnippet } from "../../utils/email.js";
import * as v from "./emails.validation.js";

const router = Router();
const LIST_FIELDS = "-bodyHtml -bodyText";
const EDITABLE_STATUSES = ["draft", "pending_approval", "failed"];

router.get(
  "/",
  validateRequest({ query: v.listEmailsQuery }),
  h(async (req, res) => {
    const pg = getPagination(req.query);
    const filter = buildEmailFilter(req.scoped(), req.query);
    const sortField = ["sent", "scheduled", "drafts"].includes(req.query.folder) ? { updatedAt: -1 } : { receivedAt: -1, createdAt: -1 };
    const [items, total] = await Promise.all([
      Email.find(filter).select(LIST_FIELDS).sort(sortField).skip(pg.skip).limit(pg.limit).lean(),
      Email.countDocuments(filter),
    ]);
    res.json({ success: true, data: paginated(items, total, pg) });
  })
);

router.get(
  "/counts",
  h(async (req, res) => {
    const org = req.tenant.organizationId;
    const [folders, unread, starred, approvals] = await Promise.all([
      Email.aggregate([{ $match: { organizationId: org } }, { $group: { _id: "$folder", count: { $sum: 1 } } }]),
      Email.countDocuments({ organizationId: org, folder: "inbox", isRead: false }),
      Email.countDocuments({ organizationId: org, isStarred: true, folder: { $nin: ["trash", "spam"] } }),
      Email.countDocuments({ organizationId: org, status: "pending_approval" }),
    ]);
    res.json({
      success: true,
      data: { folders: Object.fromEntries(folders.map((f) => [f._id, f.count])), unread, starred, pendingApproval: approvals },
    });
  })
);

router.get(
  "/labels",
  h(async (req, res) => {
    const labels = await Email.distinct("labels", req.scoped());
    res.json({ success: true, data: labels.sort() });
  })
);

router.post(
  "/",
  authorize("member"),
  validateRequest({ body: v.composeSchema }),
  h(async (req, res) => {
    const { action, ...body } = req.body;
    const user = await User.findById(req.user.id).lean();
    const signature = user?.preferences?.signature;
    const bodyText = signature && action !== "draft" && !body.bodyText.includes(signature) ? `${body.bodyText}\n\n${signature}` : body.bodyText;
    const email = await createOutboundEmail({ ...body, bodyText, organizationId: req.tenant.organizationId, user, mode: action });
    res.status(201).json({ success: true, data: email });
  })
);

router.post(
  "/bulk",
  authorize("member"),
  validateRequest({ body: v.bulkSchema }),
  h(async (req, res) => {
    const { ids, action, label } = req.body;
    const filter = req.scoped({ _id: { $in: ids } });
    const updates = {
      read: { $set: { isRead: true } },
      unread: { $set: { isRead: false } },
      star: { $set: { isStarred: true } },
      unstar: { $set: { isStarred: false } },
      archive: { $set: { folder: "archive" } },
      trash: { $set: { folder: "trash" } },
      inbox: { $set: { folder: "inbox" } },
      label: label ? { $addToSet: { labels: label } } : null,
      unlabel: label ? { $pull: { labels: label } } : null,
    };
    let modified;
    if (action === "delete") {
      modified = (await Email.deleteMany({ ...filter, folder: "trash" })).deletedCount;
    } else {
      if (!updates[action]) throw ApiError.badRequest("label is required for this action");
      modified = (await Email.updateMany(filter, updates[action])).modifiedCount;
    }
    const threads = await Email.distinct("threadId", { organizationId: req.tenant.organizationId, _id: { $in: ids } });
    await Promise.all(threads.map(refreshThreadStats));
    res.json({ success: true, data: { modified } });
  })
);

router.post(
  "/simulate-inbound",
  authorize("member"),
  validateRequest({ body: v.simulateInboundSchema }),
  h(async (req, res) => {
    if (isProduction && !["owner", "admin"].includes(req.role)) throw ApiError.forbidden("Only admins can simulate inbound email in production");
    const user = await User.findById(req.user.id).lean();
    const mailbox = await getOrCreateLocalMailbox(req.tenant.organizationId, user);
    let inReplyTo;
    if (req.body.inReplyToEmailId) {
      const parent = await Email.findOne(req.scopedId(req.body.inReplyToEmailId)).lean();
      inReplyTo = parent?.internetMessageId;
    }
    const email = await ingestInboundMessage({
      organizationId: req.tenant.organizationId,
      mailbox,
      source: "simulation",
      message: {
        from: req.body.from,
        to: [{ name: mailbox.displayName, email: mailbox.emailAddress }],
        subject: req.body.subject,
        bodyText: req.body.body,
        inReplyTo,
        receivedAt: new Date(),
      },
    });
    res.status(201).json({ success: true, data: email });
  })
);

router.get(
  "/:id",
  h(async (req, res) => {
    const email = await Email.findOne(req.scopedId(req.params.id)).lean();
    if (!email) throw ApiError.notFound("Email not found");
    res.json({ success: true, data: email });
  })
);

router.get(
  "/:id/thread",
  h(async (req, res) => {
    const email = await Email.findOne(req.scopedId(req.params.id)).lean();
    if (!email) throw ApiError.notFound("Email not found");
    const messages = email.threadId
      ? await Email.find(req.scoped({ threadId: email.threadId, folder: { $ne: "trash" }, status: { $nin: ["cancelled"] } })).sort({ createdAt: 1 }).lean()
      : [email];
    res.json({ success: true, data: messages });
  })
);

router.patch(
  "/:id",
  authorize("member"),
  validateRequest({ body: v.updateEmailSchema }),
  h(async (req, res) => {
    const email = await Email.findOne(req.scopedId(req.params.id));
    if (!email) throw ApiError.notFound("Email not found");
    const contentFields = ["to", "cc", "bcc", "subject", "bodyText", "scheduledAt"].filter((f) => f in req.body);
    if (contentFields.length && !EDITABLE_STATUSES.includes(email.status)) throw ApiError.badRequest("Only drafts can be edited");
    email.set(req.body);
    if ("bodyText" in req.body) email.snippet = makeSnippet(req.body.bodyText);
    await email.save();
    if (email.threadId && ("isRead" in req.body || "folder" in req.body)) await refreshThreadStats(email.threadId);
    res.json({ success: true, data: email });
  })
);

router.post(
  "/:id/send",
  authorize("member"),
  h(async (req, res) => {
    const email = await Email.findOne(req.scopedId(req.params.id));
    if (!email) throw ApiError.notFound("Email not found");
    if (!EDITABLE_STATUSES.includes(email.status)) throw ApiError.badRequest(`Cannot send an email with status ${email.status}`);
    res.json({ success: true, data: await releaseForDelivery(email) });
  })
);

router.post(
  "/:id/approve",
  authorize("member"),
  h(async (req, res) => {
    const email = await Email.findOne(req.scopedId(req.params.id));
    if (!email) throw ApiError.notFound("Email not found");
    if (email.status !== "pending_approval") throw ApiError.badRequest("This email is not awaiting approval");
    res.json({ success: true, data: await releaseForDelivery(email) });
  })
);

router.post(
  "/:id/cancel",
  authorize("member"),
  h(async (req, res) => {
    const email = await Email.findOneAndUpdate(
      req.scoped({ _id: req.params.id, status: { $in: ["scheduled", "pending_approval", "queued"] } }),
      { $set: { status: "draft", folder: "drafts", requiresApproval: false } },
      { new: true }
    );
    if (!email) throw ApiError.badRequest("Only scheduled, queued or pending emails can be cancelled");
    res.json({ success: true, data: email });
  })
);

router.delete(
  "/:id",
  authorize("member"),
  h(async (req, res) => {
    const email = await Email.findOne(req.scopedId(req.params.id));
    if (!email) throw ApiError.notFound("Email not found");
    if (email.folder === "trash" || email.status === "draft") {
      await email.deleteOne();
      await refreshThreadStats(email.threadId);
      return res.json({ success: true, data: { deleted: true } });
    }
    email.folder = "trash";
    await email.save();
    await refreshThreadStats(email.threadId);
    return res.json({ success: true, data: { trashed: true } });
  })
);

router.get(
  "/:id/attachments/:index",
  h(async (req, res) => {
    const email = await Email.findOne(req.scopedId(req.params.id)).lean();
    const attachment = email?.attachments?.[Number(req.params.index)];
    if (!attachment) throw ApiError.notFound("Attachment not found");
    let content;
    if (attachment.storageKey) {
      content = await readAttachment(req.tenant.organizationId, attachment.storageKey);
    } else if (attachment.providerAttachmentId) {
      const mailbox = await Mailbox.findOne({ _id: email.mailboxId, organizationId: req.tenant.organizationId }).select("+accessTokenEncrypted +refreshTokenEncrypted");
      if (!mailbox) throw ApiError.notFound("Mailbox no longer connected");
      content =
        mailbox.provider === "gmail"
          ? await getGmailAttachment(mailbox, email.providerMessageId, attachment.providerAttachmentId)
          : await getOutlookAttachment(mailbox, email.providerMessageId, attachment.providerAttachmentId);
    } else {
      throw ApiError.notFound("Attachment content unavailable");
    }
    res.setHeader("Content-Type", attachment.mimeType || "application/octet-stream");
    res.setHeader("Content-Disposition", `attachment; filename="${encodeURIComponent(attachment.filename)}"`);
    res.send(content);
  })
);

export default router;
