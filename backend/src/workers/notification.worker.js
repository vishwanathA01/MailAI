import { registerProcessor } from "../queues/queueFactory.js";
import { NOTIFICATION_QUEUE } from "../queues/notification.queue.js";
import { createNotification } from "../services/notification/notificationService.js";

export function registerNotificationWorker() {
  registerProcessor(NOTIFICATION_QUEUE, (job) => createNotification(job.data), { concurrency: 10 });
}
