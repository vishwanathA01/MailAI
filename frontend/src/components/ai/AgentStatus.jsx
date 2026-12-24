import { Activity } from "lucide-react";
import { useAIStatus, useAgentRuns } from "../../hooks/useAI.js";
import { timeAgo, titleCase } from "../../utils/format.js";

const statusClass = { success: "badge-green", failed: "badge-red", running: "badge-blue", queued: "" };

export default function AgentStatus() {
  const { data: status } = useAIStatus();
  const { data: runs } = useAgentRuns({ limit: 12 });
  return (
    <div className="card">
      <div className="card-header">
        <Activity size={16} />
        <h3 style={{ flex: 1 }}>AI service</h3>
        {status && <span className={`badge ${status.online ? "badge-green" : "badge-red"}`}>{status.online ? "Online" : "Offline"}</span>}
      </div>
      <div className="card-body stack">
        {status?.online ? (
          <dl className="kv">
            <dt>Provider</dt><dd>{status.provider}</dd>
            <dt>LLM</dt><dd>{status.llm_enabled ? "Enabled" : "Not configured: built-in heuristics are used (set OPENAI_API_KEY in ai-service/.env)"}</dd>
            <dt>Automation engine</dt><dd>{status.automation_engine ? "Loaded" : "Unavailable"}</dd>
          </dl>
        ) : (
          <div className="alert alert-error">{status?.error || "Checking…"}</div>
        )}
        <div>
          <strong className="small">Recent agent runs</strong>
          <table className="table" style={{ marginTop: 6 }}>
            <tbody>
              {(runs?.items || []).length === 0 && <tr><td className="muted">No runs yet.</td></tr>}
              {(runs?.items || []).map((r) => (
                <tr key={r._id}>
                  <td>{titleCase(r.task || r.agent)}</td>
                  <td><span className={`badge ${statusClass[r.status]}`}>{r.status}</span></td>
                  <td className="num small">{r.durationMs ?? "—"} ms</td>
                  <td className="small muted">{timeAgo(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
