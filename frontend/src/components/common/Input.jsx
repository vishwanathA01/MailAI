import { forwardRef, useId } from "react";

export function Field({ label, hint, error, children, htmlFor }) {
  return (
    <div className="field">
      {label && <label className="field-label" htmlFor={htmlFor}>{label}</label>}
      {children}
      {error ? <span className="field-error">{error}</span> : hint ? <span className="field-hint">{hint}</span> : null}
    </div>
  );
}

const Input = forwardRef(function Input({ label, hint, error, className = "", id, ...props }, ref) {
  const autoId = useId();
  const inputId = id || autoId;
  const input = <input ref={ref} id={inputId} className={`input ${error ? "invalid" : ""} ${className}`} {...props} />;
  return label || hint || error ? <Field label={label} hint={hint} error={error} htmlFor={inputId}>{input}</Field> : input;
});

export const Textarea = forwardRef(function Textarea({ label, hint, error, className = "", id, ...props }, ref) {
  const autoId = useId();
  const inputId = id || autoId;
  const el = <textarea ref={ref} id={inputId} className={`textarea ${className}`} {...props} />;
  return label || hint || error ? <Field label={label} hint={hint} error={error} htmlFor={inputId}>{el}</Field> : el;
});

export function Select({ label, hint, options = [], className = "", id, placeholder, ...props }) {
  const autoId = useId();
  const inputId = id || autoId;
  const el = (
    <select id={inputId} className={`select ${className}`} {...props}>
      {placeholder && <option value="">{placeholder}</option>}
      {options.map((o) => {
        const opt = typeof o === "string" ? { value: o, label: o } : o;
        return <option key={opt.value} value={opt.value}>{opt.label}</option>;
      })}
    </select>
  );
  return label || hint ? <Field label={label} hint={hint} htmlFor={inputId}>{el}</Field> : el;
}

export function Switch({ checked, onChange, label, disabled, description }) {
  return (
    <div className="row" style={{ justifyContent: "space-between", gap: 16 }}>
      {(label || description) && (
        <div>
          {label && <div style={{ fontWeight: 550 }}>{label}</div>}
          {description && <div className="muted small">{description}</div>}
        </div>
      )}
      <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} className={`switch ${checked ? "on" : ""}`} onClick={() => onChange(!checked)} />
    </div>
  );
}

export default Input;
