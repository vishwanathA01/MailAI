import { eventBus } from "./eventBus.js";
import { EventTypes } from "./eventTypes.js";
import { aiQueue } from "../queues/ai.queue.js";
import { workflowQueue } from "../queues/workflow.queue.js";
import { notificationQueue } from "../queues/notification.queue.js";
import { emitToOrg } from "../realtime/socket.js";
import { Organization, FollowUp, Email } from "../models/index.js";

let registered = false;

export function registerEventHandlers() {
  if (registered) return;
  registered = true;

  eventBus.subscribe(EventTypes.EMAIL_RECEIVED, async ({ organizationId, emailId, threadId }) => {
    emitToOrg(organizationId, "email:new", { emailId, threadId });
    const org = await Organization.findById(organizationId).select("settings").lean();
    if (org?.settings?.autoClassify !== false && org?.settings?.aiEnabled !== false) {
      await aiQueue.add("classify", { organizationId, emailId });
    } else {
      await workflowQueue.add("trigger", { organizationId, triggerType: "email_received", emailId });
    }

    // A reply in a thread where we previously sent a message: fire email_replied and close follow-ups.
    if (threadId) {
      const hadOutbound = await Email.exists({ organizationId, threadId, direction: "outbound", status: "sent" });
      if (hadOutbound) eventBus.publish(EventTypes.EMAIL_REPLIED, { organizationId, emailId, threadId });
    }
  });

  eventBus.subscribe(EventTypes.EMAIL_REPLIED, async ({ organizationId, emailId, threadId }) => {
    const { modifiedCount } = await FollowUp.updateMany(
      { organizationId, threadId, status: "pending", autoCancelOnReply: true },
      { $set: { status: "completed", completedAt: new Date(), notes: "Auto-completed: contact replied" } }
    );
    if (modifiedCount) emitToOrg(organizationId, "followups:updated", { threadId });
    await workflowQueue.add("trigger", { organizationId, triggerType: "email_replied", emailId });
  });

  eventBus.subscribe(EventTypes.EMAIL_CLASSIFIED, async ({ organizationId, emailId, ai }) => {
    emitToOrg(organizationId, "email:updated", { emailId, ai });
    await workflowQueue.add("trigger", { organizationId, triggerType: "email_received", emailId });
    if (ai?.priority === "urgent") {
      await notificationQueue.add("notify", {
        organizationId,
        type: "email",
        severity: "warning",
        title: "Urgent email received",
        message: ai.summary || "An email was classified as urgent.",
        link: `/inbox?email=${emailId}`,
      });
    }
  });

  eventBus.subscribe(EventTypes.EMAIL_SENT, ({ organizationId, emailId }) => emitToOrg(organizationId, "email:sent", { emailId }));

  eventBus.subscribe(EventTypes.EMAIL_FAILED, async ({ organizationId, emailId, error, userId }) => {
    emitToOrg(organizationId, "email:updated", { emailId });
    await notificationQueue.add("notify", {
      organizationId,
      userId,
      type: "email",
      severity: "error",
      title: "Email delivery failed",
      message: error,
      link: `/drafts?email=${emailId}`,
    });
  });

  eventBus.subscribe(EventTypes.LEAD_CREATED, async ({ organizationId, leadId, name, email }) => {
    emitToOrg(organizationId, "lead:new", { leadId });
    await notificationQueue.add("notify", {
      organizationId,
      type: "lead",
      severity: "success",
      title: "New lead captured",
      message: `${name || email} was added to your pipeline.`,
      link: `/leads?lead=${leadId}`,
    });
    await workflowQueue.add("trigger", { organizationId, triggerType: "lead_created", leadId });
  });

  eventBus.subscribe(EventTypes.WORKFLOW_EXECUTED, ({ organizationId, ...rest }) => emitToOrg(organizationId, "workflow:executed", rest));
  eventBus.subscribe(EventTypes.MAILBOX_SYNCED, ({ organizationId, ...rest }) => emitToOrg(organizationId, "mailbox:synced", rest));
}
