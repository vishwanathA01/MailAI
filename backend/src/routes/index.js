import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { tenantIsolation } from "../middleware/tenantIsolation.js";
import { readOnlyForViewers } from "../middleware/authorize.js";
import { auditMiddleware } from "../middleware/auditMiddleware.js";
import { databaseStatus } from "../config/database.js";
import { queueDriver } from "../queues/queueFactory.js";
import { integrations } from "../config/environment.js";

import authRoutes from "../modules/auth/auth.routes.js";
import emailRoutes from "../modules/emails/emails.routes.js";
import threadRoutes from "../modules/threads/threads.routes.js";
import contactRoutes from "../modules/contacts/contacts.routes.js";
import leadRoutes from "../modules/leads/leads.routes.js";
import followUpRoutes from "../modules/followups/followups.routes.js";
import campaignRoutes from "../modules/campaigns/campaigns.routes.js";
import templateRoutes from "../modules/templates/templates.routes.js";
import workflowRoutes from "../modules/workflows/workflows.routes.js";
import notificationRoutes from "../modules/notifications/notifications.routes.js";
import analyticsRoutes from "../modules/analytics/analytics.routes.js";
import teamRoutes from "../modules/memberships/memberships.routes.js";
import organizationRoutes from "../modules/organizations/organizations.routes.js";
import userRoutes from "../modules/users/users.routes.js";
import mailboxRoutes from "../modules/mailboxes/mailboxes.routes.js";
import billingRoutes from "../modules/billing/billing.routes.js";
import aiRoutes from "../modules/ai/ai.routes.js";
import { integrationsRouter, oauthCallbackRouter } from "../modules/integrations/integrations.routes.js";
import gmailWebhook from "../webhooks/gmail.webhook.js";
import outlookWebhook from "../webhooks/outlook.webhook.js";

const router = Router();

router.get("/health", (_req, res) => {
  const db = databaseStatus();
  res.status(db === "connected" ? 200 : 503).json({
    success: db === "connected",
    service: "MailPilot API",
    status: db === "connected" ? "running" : "degraded",
    database: db,
    queue: queueDriver(),
    integrations,
    uptimeSeconds: Math.round(process.uptime()),
  });
});

// Public
router.use("/auth", authRoutes);
router.use("/integrations", oauthCallbackRouter);
router.use("/webhooks/gmail", gmailWebhook);
router.use("/webhooks/outlook", outlookWebhook);

// Authenticated + tenant-scoped
const protectedRouter = Router();
protectedRouter.use(authenticate, tenantIsolation, readOnlyForViewers, auditMiddleware);
protectedRouter.use("/emails", emailRoutes);
protectedRouter.use("/threads", threadRoutes);
protectedRouter.use("/contacts", contactRoutes);
protectedRouter.use("/leads", leadRoutes);
protectedRouter.use("/followups", followUpRoutes);
protectedRouter.use("/campaigns", campaignRoutes);
protectedRouter.use("/templates", templateRoutes);
protectedRouter.use("/workflows", workflowRoutes);
protectedRouter.use("/notifications", notificationRoutes);
protectedRouter.use("/analytics", analyticsRoutes);
protectedRouter.use("/team", teamRoutes);
protectedRouter.use("/organizations", organizationRoutes);
protectedRouter.use("/users", userRoutes);
protectedRouter.use("/mailboxes", mailboxRoutes);
protectedRouter.use("/billing", billingRoutes);
protectedRouter.use("/ai", aiRoutes);
protectedRouter.use("/integrations", integrationsRouter);
router.use(protectedRouter);

export default router;
