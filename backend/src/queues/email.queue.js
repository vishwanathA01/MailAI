import { createQueue } from "./queueFactory.js";

export const EMAIL_QUEUE = "email";
export const emailQueue = createQueue(EMAIL_QUEUE);

export const enqueueSend = (emailId, opts = {}) => emailQueue.add("send", { emailId: String(emailId) }, { attempts: 4, ...opts });
