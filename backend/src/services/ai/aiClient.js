import { env } from "../../config/environment.js";
import { ApiError } from "../../utils/ApiError.js";
import { AgentRun, UsageRecord } from "../../models/index.js";

/** Calls the Python AI service with the shared internal secret. */
export async function callAI(path, body, { timeoutMs = 45000, method = "POST" } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${env.AI_SERVICE_URL}/api/v1${path}`, {
      method,
      headers: { "Content-Type": "application/json", "X-Internal-Secret": env.INTERNAL_SERVICE_SECRET },
      body: method === "GET" ? undefined : JSON.stringify(body ?? {}),
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const detail = typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail || data);
      throw new ApiError(res.status >= 500 ? 502 : res.status, `AI service error: ${detail}`);
    }
    return data;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    const reason = err.name === "AbortError" ? "timed out" : "is unreachable";
    throw ApiError.unavailable(`AI service ${reason} at ${env.AI_SERVICE_URL}. Start it with: cd ai-service && .venv/bin/uvicorn app.main:app --port 8001`);
  } finally {
    clearTimeout(timer);
  }
}

/** Runs an AI task and records it as an AgentRun plus a usage record. */
export async function runAgentTask({ organizationId, userId, agent, task, emailId, path, input }) {
  const started = Date.now();
  const run = await AgentRun.create({ organizationId, userId, agent, task, emailId, status: "running", input: summarizeInput(input) });
  try {
    const output = await callAI(path, input);
    run.set({ status: "success", output, provider: output?.provider || output?.source, durationMs: Date.now() - started });
    await run.save();
    await UsageRecord.increment(organizationId, "ai_requests");
    return output;
  } catch (err) {
    run.set({ status: "failed", error: err.message, durationMs: Date.now() - started });
    await run.save();
    throw err;
  }
}

/** Keeps AgentRun documents small: drop long bodies from stored inputs. */
function summarizeInput(input) {
  if (!input) return input;
  return JSON.parse(
    JSON.stringify(input, (_k, v) => (typeof v === "string" && v.length > 500 ? `${v.slice(0, 500)}…` : v))
  );
}

/** Shapes an Email document into the payload the AI service expects. */
export function toAIEmail(email) {
  return {
    id: String(email._id),
    sender: email.from?.email || "",
    sender_name: email.from?.name || "",
    to: (email.to || []).map((t) => t.email),
    subject: email.subject || "",
    body: (email.bodyText || "").slice(0, 12000),
    received_at: (email.receivedAt || email.createdAt || new Date()).toISOString?.() || null,
    labels: email.labels || [],
    ai: email.ai ? { priority: email.ai.priority, sentiment: email.ai.sentiment, category: email.ai.category, is_lead: email.ai.isLead } : undefined,
  };
}
