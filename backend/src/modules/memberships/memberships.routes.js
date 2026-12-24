import { Router } from "express";
import { z } from "zod";
import { asyncHandler as h } from "../../utils/asyncHandler.js";
import { authorize } from "../../middleware/authorize.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import { Membership, User, Organization } from "../../models/index.js";
import { ApiError } from "../../utils/ApiError.js";
import { randomToken, sha256 } from "../../utils/crypto.js";
import { env, isProduction } from "../../config/environment.js";
import { sendSystemEmail } from "../../services/email/mailer.js";
import { createNotification } from "../../services/notification/notificationService.js";

const router = Router();
const roleEnum = z.enum(["admin", "member", "viewer"]);

router.get(
  "/",
  h(async (req, res) => {
    const members = await Membership.find(req.scoped()).populate("userId", "name email avatarUrl status lastLoginAt").sort({ createdAt: 1 }).lean();
    res.json({
      success: true,
      data: members
        .filter((m) => m.userId)
        .map((m) => ({ id: m._id, role: m.role, status: m.status, joinedAt: m.createdAt, user: { id: m.userId._id, name: m.userId.name, email: m.userId.email, lastLoginAt: m.userId.lastLoginAt } })),
    });
  })
);

router.post(
  "/invite",
  authorize("admin"),
  validateRequest({ body: z.object({ email: z.string().trim().toLowerCase().email(), name: z.string().trim().max(120).optional(), role: roleEnum.default("member") }) }),
  h(async (req, res) => {
    const { email, name, role } = req.body;
    const org = await Organization.findById(req.tenant.organizationId).lean();
    const seats = await Membership.countDocuments(req.scoped({ status: { $ne: "suspended" } }));
    if (seats >= (org.limits?.seats || 25)) throw ApiError.badRequest("Seat limit reached for your plan");

    let user = await User.findOne({ email });
    if (!user) {
      user = new User({ name: name || email.split("@")[0], email, status: "invited" });
      await user.setPassword(randomToken(16));
      await user.save();
    }
    if (await Membership.exists(req.scoped({ userId: user._id }))) throw ApiError.conflict("This person is already a member");

    const token = randomToken(32);
    const membership = await Membership.create({ organizationId: req.tenant.organizationId, userId: user._id, role, status: "invited", invitedBy: req.user.id, inviteTokenHash: sha256(token) });
    const inviteUrl = `${env.FRONTEND_URL}/register?invite=${token}`;
    await sendSystemEmail({ to: email, subject: `You're invited to ${org.name} on MailPilot AI`, text: `${req.user.name} invited you to join ${org.name}.\n\nAccept: ${inviteUrl}` });
    await createNotification({ organizationId: req.tenant.organizationId, type: "system", title: "Team invitation sent", message: `${email} was invited as ${role}.` });
    res.status(201).json({ success: true, data: { id: membership._id, email, role, status: "invited", ...(isProduction ? {} : { devInviteUrl: inviteUrl }) } });
  })
);

router.patch(
  "/:id",
  authorize("admin"),
  validateRequest({ body: z.object({ role: roleEnum.optional(), status: z.enum(["active", "suspended"]).optional() }) }),
  h(async (req, res) => {
    const membership = await Membership.findOne(req.scopedId(req.params.id));
    if (!membership) throw ApiError.notFound("Member not found");
    if (membership.role === "owner") throw ApiError.forbidden("The owner's role cannot be changed");
    if (String(membership.userId) === req.user.id) throw ApiError.badRequest("You cannot change your own role");
    if (req.body.role === "admin" && req.role !== "owner") throw ApiError.forbidden("Only the owner can grant admin");
    if (req.body.status && membership.status === "invited") throw ApiError.badRequest("Pending invitations cannot be suspended; remove them instead");
    membership.set(req.body);
    await membership.save();
    res.json({ success: true, data: membership });
  })
);

router.delete(
  "/:id",
  authorize("admin"),
  h(async (req, res) => {
    const membership = await Membership.findOne(req.scopedId(req.params.id));
    if (!membership) throw ApiError.notFound("Member not found");
    if (membership.role === "owner") throw ApiError.forbidden("The owner cannot be removed");
    if (String(membership.userId) === req.user.id) throw ApiError.badRequest("You cannot remove yourself");
    await membership.deleteOne();
    res.json({ success: true, data: { removed: true } });
  })
);

export default router;
