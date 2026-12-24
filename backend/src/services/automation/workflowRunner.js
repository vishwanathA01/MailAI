import { Workflow, WorkflowExecution, Email, Lead, User, UsageRecord } from "../../models/index.js";
import { callAI, toAIEmail } from "../ai/aiClient.js";
import { actionExecutors, loadOrganization } from "./actions.js";
import { createNotification } from "../notification/notificationService.js";
import { eventBus } from "../../events/eventBus.js";
import { EventTypes } from "../../events/eventTypes.js";
import { logger } from "../../utils/logger.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function serializeWorkflow(workflow) {
  return {
    id: String(workflow._id || "draft"),
    name: workflow.name,
    trigger: workflow.trigger,
    conditions: workflow.conditions || [],
    condition_logic: workflow.conditionLogic || "all",
    actions: workflow.actions || [],
    require_approval: workflow.requireApproval !== false,
    last_run_at: workflow.stats?.lastRunAt ? new Date(workflow.stats.lastRunAt).toISOString() : null,
  };
}

export function buildEvent(triggerType, { email, lead, now = new Date() }) {
  return {
    type: triggerType,
    now: now.toISOString(),
    email: email ? toAIEmail(email) : null,
    lead: lead ? { id: String(lead._id), name: lead.name, email: lead.email, company: lead.company, stage: lead.stage, score: lead.score } : null,
  };
}

/** Asks the Python automation engine which actions to run (with small retry for transient failures). */
export async function planWorkflow(workflow, event, org) {
  let lastError;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await callAI("/workflows/plan", {
        workflow: serializeWorkflow(workflow),
        event,
        settings: { require_approval_for_outbound: org?.settings?.requireApprovalForOutbound !== false },
      }, { timeoutMs: 15000 });
    } catch (err) {
      lastError = err;
      if (err.status && err.status < 500) break;
      await sleep(400 * 2 ** attempt);
    }
  }
  throw lastError;
}

async function runAction(ctx, action, retryPolicy) {
  const executor = actionExecutors[action.type];
  if (!executor) return { type: action.type, status: "failed", error: `Unknown action ${action.type}`, attempts: 0 };
  const maxAttempts = Math.max(1, Math.min(retryPolicy?.max_attempts || 2, 5));
  const backoff = retryPolicy?.backoff_seconds || [1, 2, 4];
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const output = await executor(ctx, action.params || {});
      return { type: action.type, status: "success", output, attempts: attempt };
    } catch (err) {
      if (attempt === maxAttempts) return { type: action.type, status: "failed", error: err.message, attempts: attempt };
      await sleep(Math.min(backoff[attempt - 1] ?? 4, 10) * 1000);
    }
  }
  return { type: action.type, status: "failed", error: "unreachable", attempts: maxAttempts };
}

/**
 * Plans and executes one workflow for one event. With dryRun the plan is recorded but no action runs.
 * Always resolves with the WorkflowExecution document.
 */
export async function executeWorkflow(workflow, { triggerType, email = null, lead = null, dryRun = false, now = new Date() }) {
  const organizationId = workflow.organizationId;
  const started = Date.now();
  const execution = await WorkflowExecution.create({
    organizationId,
    workflowId: workflow._id,
    triggerType,
    emailId: email?._id,
    leadId: lead?._id,
    dryRun,
    status: "running",
  });

  const org = await loadOrganization(organizationId);
  let plan;
  try {
    plan = await planWorkflow(workflow, buildEvent(triggerType, { email, lead, now }), org);
  } catch (err) {
    execution.set({ status: "failed", error: `Automation engine: ${err.message}`, finishedAt: new Date(), durationMs: Date.now() - started });
    await execution.save();
    if (!dryRun) await Workflow.updateOne({ _id: workflow._id }, { $inc: { "stats.runs": 1, "stats.failures": 1 }, $set: { "stats.lastRunAt": new Date() } });
    return execution;
  }

  execution.conditionResults = plan.condition_results || [];
  execution.log = plan.log || [];

  if (!plan.matched) {
    execution.set({ status: "skipped", finishedAt: new Date(), durationMs: Date.now() - started });
    await execution.save();
    if (!dryRun && triggerType !== "time") await Workflow.updateOne({ _id: workflow._id }, { $inc: { "stats.skipped": 1 } });
    return execution;
  }

  if (dryRun) {
    execution.actionResults = (plan.actions || []).map((a) => ({ type: a.type, status: "skipped", output: { planned: a.params }, attempts: 0 }));
    execution.set({ status: "success", finishedAt: new Date(), durationMs: Date.now() - started });
    execution.log.push("Dry run: actions were planned but not executed");
    await execution.save();
    return execution;
  }

  const owner = await User.findById(workflow.createdBy).lean();
  const ctx = { organizationId, workflow, email, lead, org, owner, execution };
  const results = [];
  for (const action of plan.actions || []) {
    const result = await runAction(ctx, action, plan.retry_policy);
    results.push(result);
    execution.log.push(`${action.type}: ${result.status}${result.error ? ` (${result.error})` : ""}`);
  }

  const failed = results.filter((r) => r.status === "failed").length;
  const status = failed === 0 ? "success" : failed === results.length ? "failed" : "partial";
  execution.set({ actionResults: results, status, finishedAt: new Date(), durationMs: Date.now() - started });
  await execution.save();

  await Promise.all([
    Workflow.updateOne(
      { _id: workflow._id },
      { $inc: { "stats.runs": 1, [status === "success" ? "stats.successes" : "stats.failures"]: 1 }, $set: { "stats.lastRunAt": new Date() } }
    ),
    UsageRecord.increment(organizationId, "workflow_runs"),
  ]);

  if (status !== "success") {
    await createNotification({
      organizationId,
      type: "workflow",
      severity: status === "failed" ? "error" : "warning",
      title: `Workflow ${status === "failed" ? "failed" : "partially failed"}: ${workflow.name}`,
      message: results.filter((r) => r.error).map((r) => `${r.type}: ${r.error}`).join("; "),
      link: `/workflows?id=${workflow._id}`,
    });
  }
  eventBus.publish(EventTypes.WORKFLOW_EXECUTED, { organizationId: String(organizationId), workflowId: String(workflow._id), executionId: String(execution._id), status });
  return execution;
}

/** Runs every active workflow listening to `triggerType` for this organization. */
export async function triggerWorkflows({ organizationId, triggerType, emailId, leadId }) {
  const workflows = await Workflow.find({ organizationId, isActive: true, "trigger.type": triggerType });
  if (!workflows.length) return [];
  const email = emailId ? await Email.findOne({ _id: emailId, organizationId }) : null;
  const lead = leadId ? await Lead.findOne({ _id: leadId, organizationId }) : null;
  if (emailId && !email) return [];

  const executions = [];
  for (const workflow of workflows) {
    // Idempotency: a retried job must not run the same workflow twice for the same email/lead.
    const subject = emailId ? { emailId } : leadId ? { leadId } : null;
    if (subject && (await WorkflowExecution.exists({ workflowId: workflow._id, triggerType, dryRun: false, status: { $ne: "failed" }, ...subject }))) continue;
    try {
      executions.push(await executeWorkflow(workflow, { triggerType, email, lead }));
    } catch (err) {
      logger.error(`Workflow ${workflow._id} crashed: ${err.stack || err.message}`);
    }
  }
  return executions;
}
