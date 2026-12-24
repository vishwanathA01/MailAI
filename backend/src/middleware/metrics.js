const counters = new Map();
const durations = { count: 0, sum: 0 };
const startedAt = Date.now();

export function metricsMiddleware(req, res, next) {
  const start = process.hrtime.bigint();
  res.on("finish", () => {
    const key = `${req.method}|${Math.floor(res.statusCode / 100)}xx`;
    counters.set(key, (counters.get(key) || 0) + 1);
    durations.count += 1;
    durations.sum += Number(process.hrtime.bigint() - start) / 1e9;
  });
  next();
}

/** Prometheus text exposition format. */
export function renderMetrics() {
  const mem = process.memoryUsage();
  const lines = [
    "# HELP mailpilot_http_requests_total HTTP requests by method and status class",
    "# TYPE mailpilot_http_requests_total counter",
    ...[...counters].map(([key, v]) => {
      const [method, status] = key.split("|");
      return `mailpilot_http_requests_total{method="${method}",status="${status}"} ${v}`;
    }),
    "# HELP mailpilot_http_request_duration_seconds Total request duration",
    "# TYPE mailpilot_http_request_duration_seconds summary",
    `mailpilot_http_request_duration_seconds_count ${durations.count}`,
    `mailpilot_http_request_duration_seconds_sum ${durations.sum.toFixed(6)}`,
    "# TYPE mailpilot_process_uptime_seconds gauge",
    `mailpilot_process_uptime_seconds ${((Date.now() - startedAt) / 1000).toFixed(0)}`,
    "# TYPE mailpilot_process_resident_memory_bytes gauge",
    `mailpilot_process_resident_memory_bytes ${mem.rss}`,
    "# TYPE mailpilot_process_heap_used_bytes gauge",
    `mailpilot_process_heap_used_bytes ${mem.heapUsed}`,
  ];
  return `${lines.join("\n")}\n`;
}
