import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { analyticsApi } from "../services/resourceService.js";
import Loader, { ErrorState } from "../components/common/Loader.jsx";
import ChartFrame from "../components/charts/ChartFrame.jsx";
import LineChart from "../components/charts/LineChart.jsx";
import BarList from "../components/charts/BarList.jsx";
import { shortDate } from "../components/charts/chartUtils.js";
import { formatNumber, titleCase } from "../utils/format.js";

const SERIES = [
  { key: "received", label: "Received", color: "var(--series-1)" },
  { key: "sent", label: "Sent", color: "var(--series-2)" },
];
const PRIORITY_ORDER = ["urgent", "high", "medium", "low"];
const SENTIMENT_ORDER = ["positive", "neutral", "negative"];
const order = (items, keys) => keys.map((k) => items.find((i) => i.key === k) || { key: k, count: 0 });

function Breakdown({ title, items }) {
  return (
    <ChartFrame title={title} rows={items} columns={[{ key: "key", label: "Value", format: titleCase }, { key: "count", label: "Emails", numeric: true }]}>
      <BarList items={items} formatLabel={titleCase} />
    </ChartFrame>
  );
}

export default function Analytics() {
  const [days, setDays] = useState(30);
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["analytics", "overview", days], queryFn: () => analyticsApi.overview(days) });

  const exec = data?.workflowExecutions || {};
  // Skipped = trigger/conditions did not match; only executed runs count toward success.
  const executed = (exec.success || 0) + (exec.partial || 0) + (exec.failed || 0);
  const successRate = executed ? Math.round(((exec.success || 0) / executed) * 100) : null;
  const response = data?.totals.avgResponseMinutes;

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Analytics</h1>
          <p>Email volume, AI classification and automation performance.</p>
        </div>
        <div className="segmented" role="group" aria-label="Date range">
          {[7, 30, 90].map((d) => (
            <button key={d} className={days === d ? "active" : ""} onClick={() => setDays(d)}>{d} days</button>
          ))}
        </div>
      </div>
      {isLoading ? (
        <Loader />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : (
        <div className="stack" style={{ gap: 16 }}>
          <div className="grid-4">
            <div className="card stat-tile"><span className="stat-label">Emails received</span><span className="stat-value">{formatNumber(data.totals.received)}</span><span className="stat-sub">last {days} days</span></div>
            <div className="card stat-tile"><span className="stat-label">Emails sent</span><span className="stat-value">{formatNumber(data.totals.sent)}</span><span className="stat-sub">last {days} days</span></div>
            <div className="card stat-tile">
              <span className="stat-label">Avg. response time</span>
              <span className="stat-value">{response == null ? "—" : response < 120 ? `${response}m` : `${Math.round(response / 60)}h`}</span>
              <span className="stat-sub">first reply in a thread</span>
            </div>
            <div className="card stat-tile">
              <span className="stat-label">Workflow success</span>
              <span className="stat-value">{successRate == null ? "—" : `${successRate}%`}</span>
              <span className="stat-sub">{executed} runs · {exec.skipped || 0} emails not matched</span>
            </div>
          </div>

          <ChartFrame
            title="Email volume"
            subtitle={`Daily, last ${days} days`}
            series={SERIES}
            rows={data.series}
            columns={[{ key: "date", label: "Date", format: shortDate }, { key: "received", label: "Received", numeric: true }, { key: "sent", label: "Sent", numeric: true }]}
          >
            <LineChart data={data.series} series={SERIES} xLabel={(d) => shortDate(d.date)} ariaLabel={`Emails received and sent per day for the last ${days} days`} />
          </ChartFrame>

          <div className="grid-3">
            <Breakdown title="By category" items={data.categories} />
            <Breakdown title="By priority" items={order(data.priority, PRIORITY_ORDER)} />
            <Breakdown title="By sentiment" items={order(data.sentiment, SENTIMENT_ORDER)} />
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-header"><h3>Top senders</h3></div>
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>Sender</th><th className="num">Emails</th></tr></thead>
                  <tbody>
                    {data.topSenders.length === 0 && <tr><td colSpan={2} className="muted">No inbound email in this period.</td></tr>}
                    {data.topSenders.map((s) => (
                      <tr key={s.email}><td><div>{s.name || s.email}</div><div className="muted small">{s.email}</div></td><td className="num">{s.count}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="stack" style={{ gap: 16 }}>
              <Breakdown title="Lead pipeline" items={data.leadStages.map((l) => ({ key: l.stage, count: l.count }))} />
              <div className="card">
                <div className="card-header"><h3>AI usage</h3></div>
                <div className="table-wrap">
                  <table className="table">
                    <thead><tr><th>Agent</th><th className="num">Runs</th><th className="num">Avg latency</th></tr></thead>
                    <tbody>
                      {data.aiUsage.length === 0 && <tr><td colSpan={3} className="muted">No AI runs in this period.</td></tr>}
                      {data.aiUsage.map((a) => (
                        <tr key={a.agent}><td>{titleCase(a.agent)}</td><td className="num">{a.count}</td><td className="num">{a.avgMs} ms</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
