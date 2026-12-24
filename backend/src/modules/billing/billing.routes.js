import { Router } from "express";
import { asyncHandler as h } from "../../utils/asyncHandler.js";
import { UsageRecord, Organization, Membership, Mailbox } from "../../models/index.js";

const router = Router();

router.get(
  "/usage",
  h(async (req, res) => {
    const period = new Date().toISOString().slice(0, 7);
    const [org, records, seats, mailboxes] = await Promise.all([
      Organization.findById(req.tenant.organizationId).lean(),
      UsageRecord.find(req.scoped({ period })).lean(),
      Membership.countDocuments(req.scoped({ status: { $ne: "suspended" } })),
      Mailbox.countDocuments(req.scoped({ provider: { $ne: "local" }, status: { $ne: "disconnected" } })),
    ]);
    const usage = Object.fromEntries(records.map((r) => [r.metric, r.count]));
    res.json({
      success: true,
      data: {
        plan: org.plan,
        period,
        usage: { ai_requests: 0, emails_sent: 0, emails_synced: 0, workflow_runs: 0, ...usage },
        limits: org.limits,
        seats: { used: seats, limit: org.limits?.seats },
        mailboxes: { used: mailboxes, limit: org.limits?.mailboxes },
      },
    });
  })
);

export default router;
