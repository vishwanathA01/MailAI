import { registerProcessor } from "../queues/queueFactory.js";
import { WORKFLOW_QUEUE } from "../queues/workflow.queue.js";
import { triggerWorkflows } from "../services/automation/workflowRunner.js";

export function registerWorkflowWorker() {
  registerProcessor(
    WORKFLOW_QUEUE,
    async (job) => {
      if (job.name === "trigger") await triggerWorkflows(job.data);
    },
    { concurrency: 3 }
  );
}
