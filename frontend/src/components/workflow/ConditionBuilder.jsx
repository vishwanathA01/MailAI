import { Filter, Plus, X } from "lucide-react";
import WorkflowNode from "./WorkflowNode.jsx";
import Button from "../common/Button.jsx";
import { Select } from "../common/Input.jsx";
import { titleCase } from "../../utils/format.js";

export default function ConditionBuilder({ catalog, conditions, logic, onChange, onLogicChange, disabled }) {
  const fields = catalog.conditions;
  const add = () => {
    const f = fields[0];
    onChange([...conditions, { field: f.field, operator: f.operators[0], value: f.options?.[0] ?? "" }]);
  };
  const update = (i, patch) => onChange(conditions.map((c, j) => (j === i ? { ...c, ...patch } : c)));

  if (disabled) {
    return <WorkflowNode kind="condition" icon={Filter} title="No conditions" subtitle="This trigger runs without email conditions." />;
  }
  return (
    <WorkflowNode
      kind="condition"
      icon={Filter}
      title={conditions.length ? `Only if ${logic === "all" ? "all" : "any"} of these match` : "No conditions (runs for every event)"}
      actions={
        conditions.length > 1 && (
          <div className="segmented">
            <button className={logic === "all" ? "active" : ""} onClick={() => onLogicChange("all")}>All</button>
            <button className={logic === "any" ? "active" : ""} onClick={() => onLogicChange("any")}>Any</button>
          </div>
        )
      }
    >
      {conditions.map((c, i) => {
        const spec = fields.find((f) => f.field === c.field) || fields[0];
        return (
          <div className="wf-condition-row" key={i}>
            <Select
              value={c.field}
              aria-label="Field"
              onChange={(e) => {
                const next = fields.find((f) => f.field === e.target.value);
                update(i, { field: next.field, operator: next.operators[0], value: next.options?.[0] ?? "" });
              }}
              options={fields.map((f) => ({ value: f.field, label: f.label }))}
            />
            <Select value={c.operator} aria-label="Operator" onChange={(e) => update(i, { operator: e.target.value })} options={spec.operators.map((o) => ({ value: o, label: titleCase(o) }))} />
            {spec.valueType === "select" ? (
              <Select value={String(c.value)} aria-label="Value" onChange={(e) => update(i, { value: e.target.value })} options={spec.options.map((o) => ({ value: o, label: titleCase(String(o)) }))} />
            ) : (
              <input className="input" aria-label="Value" placeholder={c.operator === "domain" ? "acme.com" : "value"} value={c.value} onChange={(e) => update(i, { value: e.target.value })} />
            )}
            <Button size="sm" variant="ghost" icon={X} onClick={() => onChange(conditions.filter((_, j) => j !== i))} aria-label="Remove condition" />
          </div>
        );
      })}
      <div><Button size="sm" icon={Plus} onClick={add}>Add condition</Button></div>
    </WorkflowNode>
  );
}
