import { Email, FollowUp, Workflow, Campaign, Mailbox } from "../../models/index.js";
import { enqueueSend } from "../../queues/email.queue.js";
import { enqueueSync } from "../../queues/sync.queue.js";
import { executeWorkflow } from "./workflowRunner.js";
import { launchCampaign } from "../campaigns/campaignService.js";
import { createNotification } from "../notification/notificationService.js";
import { logger } from "../../utils/logger.js";

const TICK_MS = 30 * 1000;
const POLL_SYNC_MINUTES = 5;
let timer = null;
let running = false;
let tickCount = 0;

async function releaseScheduledEmails(now) {
  // Claim one at a time so multiple scheduler instances never double-send.
  for (let i = 0; i < 100; i += 1) {
    const email = await Email.findOneAndUpdate(
      { status: "scheduled", scheduledAt: { $lte: now } },
      { $set: { status: "queued", folder: "sent" } },
      { new: true }
    );
    if (!email) break;
    await enqueueSend(email._id);
  }
}

async function remindDueFollowUps(now) {
  const due = await FollowUp.find({ status: "pending", dueAt: { $lte: now }, reminderSentAt: null }).limit(200);
  for (const f of due) {
    const claimed = await FollowUp.updateOne({ _id: f._id, reminderSentAt: null }, { $set: { reminderSentAt: now } });
    if (!claimed.modifiedCount) continue;
    await createNotification({
      organizationId: f.organizationId,
      userId: f.assigneeId || null,
      type: "followup",
      severity: "warning",
      title: "Follow-up due",
      message: f.title,
      link: `/followups?id=${f._id}`,
    });
  }
}

async function runTimeWorkflows(now) {
  const workflows = await Workflow.find({ isActive: true, "trigger.type": "time" });
  for (const wf of workflows) {
    await executeWorkflow(wf, { triggerType: "time", now }).catch((err) => logger.error(`Time workflow ${wf._id}: ${err.message}`));
  }
}

async function launchScheduledCampaigns(now) {
  const campaigns = await Campaign.find({ status: "scheduled", scheduledAt: { $lte: now } }).limit(20);
  for (const c of campaigns) await launchCampaign(c).catch((err) => logger.error(`Campaign ${c._id}: ${err.message}`));
}

async function pollMailboxes(now) {
  const stale = new Date(now.getTime() - POLL_SYNC_MINUTES * 60 * 1000);
  const mailboxes = await Mailbox.find({
    provider: { $in: ["gmail", "outlook"] },
    status: { $in: ["active", "error"] },
    $or: [{ "sync.lastSyncedAt": { $lte: stale } }, { "sync.lastSyncedAt": null }],
  }).select("_id").limit(50);
  for (const m of mailboxes) await enqueueSync(m._id, "poll");
}

export async function schedulerTick(now = new Date()) {
  if (running) return;
  running = true;
  tickCount += 1;
  try {
    await releaseScheduledEmails(now);
    await remindDueFollowUps(now);
    await launchScheduledCampaigns(now);
    if (tickCount % 2 === 1) await runTimeWorkflows(now); // ~every minute
    if (tickCount % 4 === 1) await pollMailboxes(now); // ~every 2 minutes
  } catch (err) {
    logger.error(`Scheduler tick failed: ${err.stack || err.message}`);
  } finally {
    running = false;
  }
}

export function startScheduler() {
  if (timer) return;
  timer = setInterval(() => schedulerTick(), TICK_MS);
  setTimeout(() => schedulerTick(), 2000).unref();
  logger.info("Scheduler started (30s tick)");
}

export function stopScheduler() {
  if (timer) clearInterval(timer);
  timer = null;
}
