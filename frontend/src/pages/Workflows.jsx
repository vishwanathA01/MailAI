import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FlaskConical, Pencil, Plus, Trash2, Workflow as WorkflowIcon } from "lucide-react";
import Button from "../components/common/Button.jsx";
import Modal, { ConfirmModal } from "../components/common/Modal.jsx";
import Loader, { EmptyState } from "../components/common/Loader.jsx";
import WorkflowCanvas from "../components/workflow/WorkflowCanvas.jsx";
import WorkflowExecutionLog, { ExecutionDetails } from "../components/workflow/WorkflowExecutionLog.jsx";
import { useWorkflows, useWorkflowAction } from "../hooks/useWorkflows.js";
import { workflowService } from "../services/workflowService.js";
import { useAuthStore, hasRole } from "../store/authStore.js";
import { timeAgo, titleCase } from "../utils/format.js";
import { toast } from "../store/notificationStore.js";
import { getErrorMessage } from "../services/api.js";

function summary(wf) {
  const cond = wf.conditions?.length ? `${wf.conditions.length} condition${wf.conditions.length > 1 ? "s" : ""}` : "no conditions";
  return [titleCase(wf.trigger?.type || ""), cond, wf.actions.map((a) => titleCase(a.type)).join(" → ")];
}

export default function Workflows() {
  const { data: workflows, isLoading } = useWorkflows();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState("workflows");
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [testResult, setTestResult] = useState(null);
  const [testing, setTesting] = useState(null);
  const canEdit = hasRole(useAuthStore((s) => s.role), "member");
  const toggle = useWorkflowAction((id) => workflowService.toggle(id));
  const remove = useWorkflowAction((id) => workflowService.remove(id), "Workflow deleted");
  const highlight = params.get("id");

  const test = async (wf) => {
    setTesting(wf._id);
    try {
      setTestResult({ workflow: wf, execution: await workflowService.run(wf._id, { dryRun: true }) });
    } catch (err) {
      toast.error("Test failed", getErrorMessage(err));
    } finally {
      setTesting(null);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Workflows</h1>
          <p>Trigger → conditions → actions. Workflows run after AI triage on every inbound email.</p>
        </div>
        {canEdit && <Button variant="primary" icon={Plus} onClick={() => setEditing({})}>New workflow</Button>}
      </div>
      <div className="tabs">
        <button className={`tab ${tab === "workflows" ? "active" : ""}`} onClick={() => setTab("workflows")}>Workflows</button>
        <button className={`tab ${tab === "runs" ? "active" : ""}`} onClick={() => setTab("runs")}>Run history</button>
      </div>

      {tab === "runs" ? (
        <div className="card table-wrap"><WorkflowExecutionLog /></div>
      ) : isLoading ? (
        <Loader />
      ) : !workflows?.length ? (
        <div className="card">
          <EmptyState icon={WorkflowIcon} title="No workflows yet" message="Automate labeling, AI drafts, lead capture and follow-ups. Describe what you want and AI builds it for you." action={canEdit && <Button variant="primary" icon={Plus} onClick={() => setEditing({})}>Create workflow</Button>} />
        </div>
      ) : (
        <div className="card">
          {workflows.map((wf) => {
            const [trigger, cond, actions] = summary(wf);
            return (
              <div key={wf._id} className="wf-card" style={highlight === wf._id ? { background: "var(--accent-soft)" } : undefined}>
                <button className={`switch ${wf.isActive ? "on" : ""}`} role="switch" aria-checked={wf.isActive} aria-label={`${wf.isActive ? "Pause" : "Activate"} ${wf.name}`} disabled={!canEdit} onClick={() => toggle.mutate(wf._id)} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="row" style={{ gap: 8 }}>
                    <strong>{wf.name}</strong>
                    <span className={`badge ${wf.isActive ? "badge-green" : ""}`}>{wf.isActive ? "Active" : "Paused"}</span>
                  </div>
                  {wf.description && <div className="muted small">{wf.description}</div>}
                  <div className="wf-flow" style={{ marginTop: 4 }}>
                    <span className="badge badge-outline">{trigger}</span>›<span>{cond}</span>›<span>{actions}</span>
                  </div>
                </div>
                <div className="muted small" style={{ textAlign: "right", minWidth: 120 }}>
                  <div>{wf.stats?.runs || 0} runs · {wf.stats?.failures || 0} failed</div>
                  <div>{wf.stats?.lastRunAt ? `last ${timeAgo(wf.stats.lastRunAt)}` : "never run"}</div>
                </div>
                {canEdit && (
                  <div className="row" style={{ gap: 4 }}>
                    <Button size="sm" icon={FlaskConical} loading={testing === wf._id} onClick={() => test(wf)}>Test</Button>
                    <Button size="sm" icon={Pencil} onClick={() => setEditing(wf)} aria-label="Edit" />
                    <Button size="sm" variant="danger" icon={Trash2} onClick={() => setDeleting(wf)} aria-label="Delete" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?._id ? `Edit: ${editing.name}` : "New workflow"} size="lg">
        {editing && (
          <WorkflowCanvas
            initial={editing}
            onSaved={() => {
              setEditing(null);
              setParams({});
            }}
            onTest={test}
          />
        )}
      </Modal>

      <Modal open={Boolean(testResult)} onClose={() => setTestResult(null)} title={`Test run: ${testResult?.workflow.name}`} size="lg">
        {testResult && (
          <div className="stack">
            <div className={`alert ${testResult.execution.status === "skipped" ? "alert-info" : testResult.execution.status === "failed" ? "alert-error" : "alert-success"}`}>
              {testResult.execution.status === "skipped"
                ? "The latest inbox email does not match this workflow's trigger or conditions, so nothing would run."
                : testResult.execution.status === "failed"
                  ? "The test could not be planned."
                  : "Dry run: these actions would run. Nothing was changed."}
            </div>
            <ExecutionDetails execution={testResult.execution} />
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        danger
        title="Delete workflow?"
        message={`"${deleting?.name}" and its run history will be removed.`}
        confirmLabel="Delete"
        loading={remove.isPending}
        onConfirm={() => remove.mutate(deleting._id, { onSuccess: () => setDeleting(null) })}
      />
    </div>
  );
}
