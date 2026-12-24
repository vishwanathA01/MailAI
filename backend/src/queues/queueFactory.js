import { Queue, Worker } from "bullmq";
import { randomUUID } from "node:crypto";
import { logger } from "../utils/logger.js";
import { activeCount } from "../utils/activityTracker.js";

const PREFIX = "mailpilot";
const DEFAULT_JOB_OPTIONS = { attempts: 3, backoff: { type: "exponential", delay: 2000 }, removeOnComplete: 500, removeOnFail: 1000 };

const processors = new Map();
const bullQueues = new Map();
const bullWorkers = [];
const inlineTimers = new Set();
let inFlight = 0;
let connection = null;

/**
 * Two drivers behind one interface:
 *  - "bullmq": durable Redis-backed queues (production, multiple workers)
 *  - "inline": in-process timers with retry/backoff (local dev without Redis, tests)
 */
export function configureQueues(redisConnection) {
  connection = redisConnection || null;
}

export const queueDriver = () => (connection ? "bullmq" : "inline");

function runInline(queueName, job, delay) {
  const timer = setTimeout(async () => {
    inlineTimers.delete(timer);
    const processor = processors.get(queueName);
    if (!processor) {
      logger.warn(`No processor registered for queue "${queueName}"; job "${job.name}" dropped`);
      return;
    }
    inFlight += 1;
    try {
      await processor(job);
    } catch (err) {
      job.attemptsMade += 1;
      if (job.attemptsMade < job.opts.attempts) {
        const base = job.opts.backoff?.delay ?? 1000;
        const wait = job.opts.backoff?.type === "exponential" ? base * 2 ** (job.attemptsMade - 1) : base;
        logger.warn(`Job ${queueName}:${job.name} failed (attempt ${job.attemptsMade}), retrying in ${wait}ms: ${err.message}`);
        runInline(queueName, job, wait);
      } else {
        logger.error(`Job ${queueName}:${job.name} failed permanently: ${err.message}`);
      }
    } finally {
      inFlight -= 1;
    }
  }, delay);
  inlineTimers.add(timer);
}

export function createQueue(name) {
  return {
    name,
    async add(jobName, data, opts = {}) {
      const options = { ...DEFAULT_JOB_OPTIONS, ...opts };
      if (connection) {
        if (!bullQueues.has(name)) bullQueues.set(name, new Queue(name, { connection, prefix: PREFIX }));
        return bullQueues.get(name).add(jobName, data, options);
      }
      const job = { id: options.jobId || randomUUID(), name: jobName, data, attemptsMade: 0, opts: options };
      runInline(name, job, options.delay || 0);
      return job;
    },
  };
}

export function registerProcessor(name, processor, { concurrency = 5 } = {}) {
  processors.set(name, processor);
  if (connection) {
    const worker = new Worker(name, processor, { connection: connection.duplicate(), prefix: PREFIX, concurrency });
    worker.on("failed", (job, err) => logger.warn(`Job ${name}:${job?.name} failed (attempt ${job?.attemptsMade}): ${err.message}`));
    worker.on("error", (err) => logger.error(`Worker ${name} error: ${err.message}`));
    bullWorkers.push(worker);
  }
}

/** Resolves once no inline jobs or event handlers are pending or running (used by tests, scripts and shutdown). */
export async function waitForIdle(timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  let quietPolls = 0;
  while (quietPolls < 3) {
    if (Date.now() > deadline) throw new Error("Timed out waiting for background work to finish");
    await new Promise((r) => setTimeout(r, 20));
    quietPolls = inlineTimers.size || inFlight || activeCount() ? 0 : quietPolls + 1;
  }
}

export async function closeQueues() {
  inlineTimers.forEach(clearTimeout);
  inlineTimers.clear();
  await Promise.allSettled(bullWorkers.map((w) => w.close()));
  await Promise.allSettled([...bullQueues.values()].map((q) => q.close()));
  bullWorkers.length = 0;
  bullQueues.clear();
}
