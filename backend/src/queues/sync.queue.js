import { createQueue } from "./queueFactory.js";

export const SYNC_QUEUE = "sync";
export const syncQueue = createQueue(SYNC_QUEUE);

export const enqueueSync = (mailboxId, reason = "manual") =>
  syncQueue.add("sync", { mailboxId: String(mailboxId), reason }, { attempts: 3, backoff: { type: "exponential", delay: 5000 } });
