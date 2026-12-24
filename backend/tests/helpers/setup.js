// Test environment must be configured before any app module is imported.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const AI_PORT = Number(process.env.TEST_AI_PORT || 8011);

Object.assign(process.env, {
  NODE_ENV: "test",
  MONGODB_URI: process.env.TEST_MONGODB_URI || "mongodb://127.0.0.1:27017/mailpilot_test",
  REDIS_URL: "",
  JWT_ACCESS_SECRET: "test_access_secret_0123456789abcdef",
  JWT_REFRESH_SECRET: "test_refresh_secret_0123456789abcdef",
  TOKEN_ENCRYPTION_KEY: "a".repeat(64),
  INTERNAL_SERVICE_SECRET: "test-internal-secret",
  SMTP_HOST: "",
  AI_SERVICE_URL: process.env.TEST_AI_SERVICE_URL || `http://127.0.0.1:${AI_PORT}`,
  ENABLE_SCHEDULER: "false",
  STORAGE_DIR: path.join(here, "..", ".storage-test"),
  LOG_LEVEL: "error",
});

async function isUp(url) {
  try {
    return (await fetch(`${url}/health`)).ok;
  } catch {
    return false;
  }
}

/** Uses a running AI service, or starts the real one from ../ai-service. Returns a stop() function. */
export async function startAIService() {
  const url = process.env.AI_SERVICE_URL;
  if (await isUp(url)) return { available: true, stop: () => {} };
  const serviceDir = path.resolve(here, "../../../ai-service");
  const venvPython = path.join(serviceDir, ".venv", "bin", "python");
  const python = existsSync(venvPython) ? venvPython : "python3";
  const child = spawn(python, ["-m", "uvicorn", "app.main:app", "--port", String(AI_PORT)], {
    cwd: serviceDir,
    env: { ...process.env, INTERNAL_SERVICE_SECRET: "test-internal-secret", OPENAI_API_KEY: "" },
    stdio: "ignore",
  });
  for (let i = 0; i < 60; i += 1) {
    if (await isUp(url)) return { available: true, stop: () => child.kill() };
    await new Promise((r) => setTimeout(r, 250));
  }
  child.kill();
  return { available: false, stop: () => {} };
}

export async function startApp() {
  const { connectDatabase } = await import("../../src/config/database.js");
  const { configureQueues } = await import("../../src/queues/queueFactory.js");
  const { registerAllWorkers } = await import("../../src/workers/index.js");
  const { registerEventHandlers } = await import("../../src/events/eventHandlers.js");
  const mongoose = (await import("mongoose")).default;
  const app = (await import("../../src/app.js")).default;

  await connectDatabase();
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  configureQueues(null);
  registerAllWorkers();
  registerEventHandlers();

  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}/api/v1`;
  return {
    base,
    async stop() {
      server.close();
      const { closeQueues } = await import("../../src/queues/queueFactory.js");
      await closeQueues();
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    },
  };
}

/** Minimal API client that keeps the refresh cookie like a browser would. */
export function createClient(base) {
  let token = null;
  let cookie = null;
  async function request(method, url, body, extraHeaders = {}) {
    const res = await fetch(`${base}${url}`, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
        ...extraHeaders,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const setCookie = res.headers.get("set-cookie");
    if (setCookie) cookie = setCookie.split(";")[0];
    const json = await res.json().catch(() => ({}));
    if (json?.data?.accessToken) token = json.data.accessToken;
    return { status: res.status, body: json, data: json.data };
  }
  return {
    get: (u, h) => request("GET", u, null, h),
    post: (u, b, h) => request("POST", u, b || {}, h),
    put: (u, b) => request("PUT", u, b),
    patch: (u, b) => request("PATCH", u, b),
    del: (u) => request("DELETE", u),
    setToken: (t) => (token = t),
    get token() {
      return token;
    },
    get cookie() {
      return cookie;
    },
  };
}
