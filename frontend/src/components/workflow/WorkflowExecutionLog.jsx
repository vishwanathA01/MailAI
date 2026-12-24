import { Fragment, useState } from "react";
import { ChevronDown, ChevronRight, History } from "lucide-react";
import { useExecutions } from "../../hooks/useWorkflows.js";
import Loader, { EmptyState } from "../common/Loader.jsx";
import Pagination from "../common/Pagination.jsx";
import { fullDate, titleCase } from "../../utils/format.js";

const statusClass = { success: "badge-green", partial: "badge-amber", failed: "badge-red", skipped: "", running: "badge-blue" };

export function ExecutionDetails({ execution }) {
  return (
    <div className="stack-sm" style={{ padding: "4px 0" }}>
      {execution.error && <div className="alert alert-error">{execution.error}</div>}
      {execution.actionResults?.length > 0 && (
        <table className="table">
          <thead><tr><th>Action</th><th>Status</th><th>Details</th></tr></thead>
          <tbody>
            {execution.actionResults.map((a, i) => (
              <tr key={i}>
                <td>{titleCase(a.type)}</td>
                <td><span className={`badge ${statusClass[a.status] || ""}`}>{a.status}</span></td>
                <td className="small">{a.error || (a.output && <span className="mono">{JSON.stringify(a.output.planned || a.output)}</span>)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div>{(execution.log || []).map((l, i) => <div key={i} className="log-line">› {l}</div>)}</div>
    </div>
  );
}

export default function WorkflowExecutionLog({ workflowId }) {
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const { data, isLoading } = useExecutions({ workflowId, page, limit: 15 });
  if (isLoading) return <Loader />;
  if (!data?.items?.length) return <EmptyState icon={History} title="No runs yet" message="Executions appear here when the workflow runs or is tested." />;
  return (
    <div>
      <table className="table">
        <thead><tr><th /><th>Workflow</th><th>Trigger</th><th>Email</th><th>Status</th><th>When</th><th className="num">Duration</th></tr></thead>
        <tbody>
          {data.items.map((e) => (
            <Fragment key={e._id}>
              <tr onClick={() => setOpen(open === e._id ? null : e._id)} style={{ cursor: "pointer" }}>
                <td>{open === e._id ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</td>
                <td>{e.workflowId?.name || "—"}</td>
                <td>{titleCase(e.triggerType || "")}{e.dryRun && <span className="badge" style={{ marginLeft: 6 }}>Test</span>}</td>
                <td className="truncate" style={{ maxWidth: 220 }}>{e.emailId?.subject || "—"}</td>
                <td><span className={`badge ${statusClass[e.status] || ""}`}>{e.status}</span></td>
                <td className="small">{fullDate(e.createdAt)}</td>
                <td className="num small">{e.durationMs ?? "—"} ms</td>
              </tr>
              {open === e._id && (
                <tr><td /><td colSpan={6}><ExecutionDetails execution={e} /></td></tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
      <Pagination pagination={data.pagination} onChange={setPage} />
    </div>
  );
}
