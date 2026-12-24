import { createQueue } from "./queueFactory.js";

export const WORKFLOW_QUEUE = "workflow";
export const workflowQueue = createQueue(WORKFLOW_QUEUE);
