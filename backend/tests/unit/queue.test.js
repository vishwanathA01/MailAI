import "../helpers/setup.js";
import { test } from "node:test";
import assert from "node:assert/strict";

const { createQueue, registerProcessor, configureQueues, waitForIdle } = await import("../../src/queues/queueFactory.js");

test("inline queue retries failed jobs with backoff, then succeeds", async () => {
  configureQueues(null);
  let calls = 0;
  registerProcessor("unit-test", async () => {
    calls += 1;
    if (calls < 3) throw new Error("transient");
  });
  const queue = createQueue("unit-test");
  await queue.add("job", { x: 1 }, { attempts: 3, backoff: { type: "fixed", delay: 10 } });
  await waitForIdle(2000);
  assert.equal(calls, 3);
});

test("inline queue gives up after max attempts", async () => {
  let calls = 0;
  registerProcessor("unit-fail", async () => {
    calls += 1;
    throw new Error("always");
  });
  await createQueue("unit-fail").add("job", {}, { attempts: 2, backoff: { type: "fixed", delay: 5 } });
  await waitForIdle(2000);
  assert.equal(calls, 2);
});
