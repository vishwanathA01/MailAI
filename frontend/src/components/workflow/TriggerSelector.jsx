import { Zap } from "lucide-react";
import WorkflowNode from "./WorkflowNode.jsx";
import { Select } from "../common/Input.jsx";
import ParamField from "./ParamField.jsx";

export default function TriggerSelector({ catalog, trigger, onChange }) {
  const spec = catalog.triggers.find((t) => t.type === trigger.type);
  const config = trigger.config || {};
  const visibleConfig = (spec?.config || []).filter((c) => {
    if (c.key === "interval_minutes") return (config.schedule_type || "interval") === "interval";
    if (c.key === "time") return config.schedule_type === "daily";
    return true;
  });
  return (
    <WorkflowNode kind="trigger" icon={Zap} title={spec?.label || "Choose a trigger"} subtitle={spec?.description}>
      <Select
        label="When"
        value={trigger.type}
        onChange={(e) => {
          const next = catalog.triggers.find((t) => t.type === e.target.value);
          onChange({ type: e.target.value, config: Object.fromEntries((next?.config || []).map((c) => [c.key, c.default])) });
        }}
        options={catalog.triggers.map((t) => ({ value: t.type, label: t.label }))}
      />
      {visibleConfig.length > 0 && (
        <div className="grid-2">
          {visibleConfig.map((c) => (
            <ParamField key={c.key} param={c} value={config[c.key]} onChange={(v) => onChange({ ...trigger, config: { ...config, [c.key]: v } })} />
          ))}
        </div>
      )}
    </WorkflowNode>
  );
}
