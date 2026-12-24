import Input, { Select, Switch, Textarea } from "../common/Input.jsx";

/** Renders one catalog-described parameter input. */
export default function ParamField({ param, value, onChange }) {
  const current = value ?? param.default ?? (param.type === "boolean" ? false : "");
  if (param.type === "boolean") return <Switch label={param.label} checked={Boolean(current)} onChange={onChange} />;
  if (param.type === "select") return <Select label={param.label} value={current} onChange={(e) => onChange(e.target.value)} options={param.options} />;
  if (param.type === "textarea") return <Textarea label={param.label} rows={3} value={current} onChange={(e) => onChange(e.target.value)} />;
  return (
    <Input
      label={`${param.label}${param.required ? " *" : ""}`}
      type={param.type === "number" ? "number" : "text"}
      value={current}
      onChange={(e) => onChange(param.type === "number" ? (e.target.value === "" ? "" : Number(e.target.value)) : e.target.value)}
    />
  );
}
