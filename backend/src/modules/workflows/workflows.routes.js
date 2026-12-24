import { Router } from "express";
import { z } from "zod";
import { asyncHandler as h } from "../../utils/asyncHandler.js";
import { authorize } from "../../middleware/authorize.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import { Workflow, WorkflowExecution, Email } from "../../models/index.js";
import { TRIGGER_TYPES, CONDITION_FIELDS, ACTION_TYPES } from "../../models/Workflow.js";
import { ApiError } from "../../utils/ApiError.js";
import { getPagination, paginated } from "../../utils/pagination.js";
import { WORKFLOW_CATALOG } from "../../services/automation/catalog.js";
import { executeWorkflow, serializeWorkflow } from "../../services/automation/workflowRunner.js";
import { callAI } from "../../services/ai/aiClient.js";
import { logger } from "../../utils/logger.js";

const router = Router();
const objectId = z.string().regex(/^[a-f\d]{24}$/i);

const workflowSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().max(1000).default(""),
  isActive: z.boolean().default(false),
  trigger: z.object({ type: z.enum(TRIGGER_TYPES), config: z.record(z.any()).default({}) }),
  conditions: z.array(z.object({ field: z.enum(CONDITION_FIELDS), operator: z.string().min(1), value: z.any() })).max(20).default([]),
  conditionLogic: z.enum(["all", "any"]).default("all"),
  actions: z.array(z.object({ type: z.enum(ACTION_TYPES), params: z.record(z.any()).default({}) })).min(1, "Add at least one action").max(10),
  requireApproval: z.boolean().default(true),
});

/** The Python automation engine is the authority on workflow validity; skip only if it is offline. */
async function validateWithEngine(workflow) {
  try {
    const result = await callAI("/workflows/validate", { workflow: serializeWorkflow(workflow) }, { timeoutMs: 5000 });
    if (!result.valid) throw ApiError.badRequest(result.errors?.[0] || "Workflow is invalid", result.errors?.map((message) => ({ message })));
  } catch (err) {
    if (err.status === 400) throw err;
    logger.warn(`Workflow validation skipped (automation engine unavailable): ${err.message}`);
  }
}

router.get("/catalog", (_req, res) => res.json({ success: true, data: WORKFLOW_CATALOG }));

router.get(
  "/executions",
  h(async (req, res) => {
    const pg = getPagination(req.query);
    const filter = req.scoped(req.query.workflowId ? { workflowId: req.query.workflowId } : {});
    const [items, total] = await Promise.all([
      WorkflowExecution.find(filter).populate("workflowId", "name").populate("emailId", "subject from").sort({ createdAt: -1 }).skip(pg.skip).limit(pg.limit).lean(),
      WorkflowExecution.countDocuments(filter),
    ]);
    res.json({ success: true, data: paginated(items, total, pg) });
  })
);

router.get(
  "/",
  h(async (req, res) => {
    const items = await Workflow.find(req.scoped()).sort({ updatedAt: -1 }).lean();
    res.json({ success: true, data: items });
  })
);

router.get(
  "/:id",
  h(async (req, res) => {
    const wf = await Workflow.findOne(req.scopedId(req.params.id)).lean();
    if (!wf) throw ApiError.notFound("Workflow not found");
    res.json({ success: true, data: wf });
  })
);

router.post(
  "/",
  authorize("member"),
  validateRequest({ body: workflowSchema }),
  h(async (req, res) => {
    await validateWithEngine(req.body);
    const wf = await Workflow.create({ ...req.body, organizationId: req.tenant.organizationId, createdBy: req.user.id });
    res.status(201).json({ success: true, data: wf });
  })
);

router.put(
  "/:id",
  authorize("member"),
  validateRequest({ body: workflowSchema }),
  h(async (req, res) => {
    await validateWithEngine(req.body);
    const wf = await Workflow.findOneAndUpdate(req.scopedId(req.params.id), { $set: req.body }, { new: true, runValidators: true });
    if (!wf) throw ApiError.notFound("Workflow not found");
    res.json({ success: true, data: wf });
  })
);

router.patch(
  "/:id/toggle",
  authorize("member"),
  h(async (req, res) => {
    const wf = await Workflow.findOne(req.scopedId(req.params.id));
    if (!wf) throw ApiError.notFound("Workflow not found");
    wf.isActive = !wf.isActive;
    await wf.save();
    res.json({ success: true, data: wf });
  })
);

router.delete(
  "/:id",
  authorize("member"),
  h(async (req, res) => {
    const wf = await Workflow.findOneAndDelete(req.scopedId(req.params.id));
    if (!wf) throw ApiError.notFound("Workflow not found");
    await WorkflowExecution.deleteMany(req.scoped({ workflowId: wf._id }));
    res.json({ success: true, data: { deleted: true } });
  })
);

const runSchema = z.object({ emailId: objectId.optional(), dryRun: z.boolean().default(true) });

/** Test (dry run, default) or run a workflow against an email. Without emailId the latest inbox email is used. */
router.post(
  "/:id/run",
  authorize("member"),
  validateRequest({ body: runSchema }),
  h(async (req, res) => {
    const wf = await Workflow.findOne(req.scopedId(req.params.id));
    if (!wf) throw ApiError.notFound("Workflow not found");
    let email = null;
    if (wf.trigger.type !== "time") {
      email = req.body.emailId
        ? await Email.findOne(req.scopedId(req.body.emailId))
        : await Email.findOne(req.scoped({ direction: "inbound", folder: { $ne: "trash" } })).sort({ receivedAt: -1 });
      if (!email && ["email_received", "email_replied"].includes(wf.trigger.type)) throw ApiError.badRequest("No email available to test against");
    }
    const execution = await executeWorkflow(wf, { triggerType: wf.trigger.type, email, dryRun: req.body.dryRun });
    res.json({ success: true, data: execution });
  })
);

export default router;
