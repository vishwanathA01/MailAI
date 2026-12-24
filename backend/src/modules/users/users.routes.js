import { Router } from "express";
import { z } from "zod";
import { asyncHandler as h } from "../../utils/asyncHandler.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import { User } from "../../models/index.js";
import { ApiError } from "../../utils/ApiError.js";

const router = Router();

router.patch(
  "/me",
  validateRequest({
    body: z.object({
      name: z.string().trim().min(1).max(120).optional(),
      avatarUrl: z.string().url().max(500).optional(),
      preferences: z.object({ theme: z.enum(["light", "dark", "system"]).optional(), signature: z.string().max(2000).optional(), emailNotifications: z.boolean().optional() }).optional(),
    }),
  }),
  h(async (req, res) => {
    const update = {};
    if (req.body.name) update.name = req.body.name;
    if (req.body.avatarUrl) update.avatarUrl = req.body.avatarUrl;
    for (const [k, v] of Object.entries(req.body.preferences || {})) update[`preferences.${k}`] = v;
    const user = await User.findByIdAndUpdate(req.user.id, { $set: update }, { new: true });
    res.json({ success: true, data: user });
  })
);

router.post(
  "/me/password",
  validateRequest({
    body: z.object({
      currentPassword: z.string().min(1),
      newPassword: z.string().min(8, "Password must be at least 8 characters").regex(/[A-Za-z]/, "Password must contain a letter").regex(/\d/, "Password must contain a number"),
    }),
  }),
  h(async (req, res) => {
    const user = await User.findById(req.user.id).select("+passwordHash");
    if (!(await user.comparePassword(req.body.currentPassword))) throw ApiError.badRequest("Current password is incorrect");
    await user.setPassword(req.body.newPassword);
    await user.save();
    res.json({ success: true, data: { updated: true } });
  })
);

export default router;
