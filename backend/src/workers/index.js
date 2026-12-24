import { registerEmailWorker } from "./email.worker.js";
import { registerSyncWorker } from "./sync.worker.js";
import { registerAIWorker } from "./ai.worker.js";
import { registerWorkflowWorker } from "./workflow.worker.js";
import { registerNotificationWorker } from "./notification.worker.js";

export function registerAllWorkers() {
  registerEmailWorker();
  registerSyncWorker();
  registerAIWorker();
  registerWorkflowWorker();
  registerNotificationWorker();
}
