import { registerProcessor } from "../queues/queueFactory.js";
import { EMAIL_QUEUE } from "../queues/email.queue.js";
import { deliverEmail } from "../services/email/emailService.js";

export function registerEmailWorker() {
  registerProcessor(
    EMAIL_QUEUE,
    async (job) => {
      if (job.name !== "send") return;
      const finalAttempt = job.attemptsMade + 1 >= (job.opts?.attempts || 1);
      await deliverEmail(job.data.emailId, { finalAttempt });
    },
    { concurrency: 5 }
  );
}
