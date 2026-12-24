import { registerProcessor } from "../queues/queueFactory.js";
import { AI_QUEUE } from "../queues/ai.queue.js";
import { triageEmail } from "../services/ai/emailIntelligence.js";
import { workflowQueue } from "../queues/workflow.queue.js";
import { eventBus } from "../events/eventBus.js";
import { EventTypes } from "../events/eventTypes.js";
import { logger } from "../utils/logger.js";

export function registerAIWorker() {
  registerProcessor(
    AI_QUEUE,
    async (job) => {
      if (job.name !== "classify") return;
      const { organizationId, emailId } = job.data;
      try {
        const result = await triageEmail(emailId, { organizationId });
        if (!result) return;
        eventBus.publish(EventTypes.EMAIL_CLASSIFIED, { organizationId, emailId, ai: result.email.ai });
      } catch (err) {
        const finalAttempt = job.attemptsMade + 1 >= (job.opts?.attempts || 1);
        if (!finalAttempt) throw err;
        // AI is unavailable: still run workflows so automation does not silently stop.
        logger.warn(`Classification failed for ${emailId}; running workflows without AI data: ${err.message}`);
        await workflowQueue.add("trigger", { organizationId, triggerType: "email_received", emailId });
      }
    },
    { concurrency: 4 }
  );
}
