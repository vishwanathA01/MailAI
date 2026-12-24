import { Router } from "express";
import { asyncHandler as h } from "../../utils/asyncHandler.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import { authenticate } from "../../middleware/authenticate.js";
import { authLimiter } from "../../middleware/rateLimiter.js";
import * as c from "./auth.controller.js";
import * as v from "./auth.validation.js";

const router = Router();
router.use(authLimiter);

router.post("/register", validateRequest({ body: v.registerSchema }), h(c.register));
router.post("/login", validateRequest({ body: v.loginSchema }), h(c.login));
router.post("/refresh", h(c.refresh));
router.post("/logout", h(c.logout));
router.post("/verify-email", validateRequest({ body: v.verifyEmailSchema }), h(c.verifyEmail));
router.post("/forgot-password", validateRequest({ body: v.forgotPasswordSchema }), h(c.forgotPassword));
router.post("/reset-password", validateRequest({ body: v.resetPasswordSchema }), h(c.resetPassword));
router.post("/accept-invite", validateRequest({ body: v.acceptInviteSchema }), h(c.acceptInvite));

router.get("/me", authenticate, h(c.me));
router.post("/resend-verification", authenticate, h(c.resendVerification));
router.post("/switch-organization", authenticate, validateRequest({ body: v.switchOrganizationSchema }), h(c.switchOrganization));

export default router;
