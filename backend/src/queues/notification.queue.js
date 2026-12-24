import { createQueue } from "./queueFactory.js";

export const NOTIFICATION_QUEUE = "notification";
export const notificationQueue = createQueue(NOTIFICATION_QUEUE);
