import { ArrowDown, ArrowUp, Play, Trash2 } from "lucide-react";
import WorkflowNode, { Connector } from "./WorkflowNode.jsx";
import Button from "../common/Button.jsx";
import { Select } from "../common/Input.jsx";
import ParamField from "./ParamField.jsx";

const EMAIL_ONLY = ["assign_label", "create_lead"];

export default function ActionSelector({ catalog, actions, onChange, triggerType }) {
  const emailTrigger = ["email_received", "email_replied"].includes(triggerType);
  const available = catalog.actions.filter((a) => emailTrigger || !EMAIL_ONLY.includes(a.type));
  const update = (i, patch) => onChange(actions.map((a, j) => (j === i ? { ...a, ...patch } : a)));
  const move = (i, dir) => {
    const next = [...actions];
    [next[i], next[i + dir]] = [next[i + dir], next[i]];
    onChange(next);
  };
  const add = (type) => {
    const spec = catalog.actions.find((a) => a.type === type);
    onChange([...actions, { type, params: Object.fromEntries(spec.params.filter((p) => p.default !== undefined).map((p) => [p.key, p.default])) }]);
  };

  return (
    <>
      {actions.map((action, i) => {
        const spec = catalog.actions.find((a) => a.type === action.type);
        return (
          <div key={i}>
            <WorkflowNode
              kind="action"
              icon={Play}
              title={`${i + 1}. ${spec?.label || action.type}`}
              subtitle={["send_email", "schedule_email"].includes(action.type) ? "Held for human approval unless approvals are disabled" : undefined}
              actions={
                <div className="row" style={{ gap: 2 }}>
                  <Button size="sm" variant="ghost" icon={ArrowUp} disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up" />
                  <Button size="sm" variant="ghost" icon={ArrowDown} disabled={i === actions.length - 1} onClick={() => move(i, 1)} aria-label="Move down" />
                  <Button size="sm" variant="ghost" icon={Trash2} onClick={() => onChange(actions.filter((_, j) => j !== i))} aria-label="Remove action" />
                </div>
              }
            >
              <div className="grid-2">
                {(spec?.params || [])
                  .filter((p) => !(p.key === "body" && action.params?.use_ai && action.type !== "schedule_email"))
                  .filter((p) => !(p.key === "instructions" && !action.params?.use_ai))
                  .map((p) => (
                    <div key={p.key} style={p.type === "textarea" ? { gridColumn: "1 / -1" } : undefined}>
                      <ParamField param={p} value={action.params?.[p.key]} onChange={(v) => update(i, { params: { ...action.params, [p.key]: v } })} />
                    </div>
                  ))}
              </div>
            </WorkflowNode>
            <Connector />
          </div>
        );
      })}
      <div className="wf-node action" style={{ borderStyle: "dashed" }}>
        <div className="wf-node-head">
          <span className="wf-node-icon"><Play size={16} /></span>
          <div style={{ flex: 1 }}>
            <Select value="" onChange={(e) => e.target.value && add(e.target.value)} placeholder="+ Add an action…" options={available.map((a) => ({ value: a.type, label: a.label }))} aria-label="Add action" />
          </div>
        </div>
      </div>
    </>
  );
}
