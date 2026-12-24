/** One step card in the workflow canvas. kind: trigger | condition | action */
export default function WorkflowNode({ kind, icon: Icon, title, subtitle, actions, children }) {
  return (
    <div className={`wf-node ${kind}`}>
      <div className="wf-node-head">
        <span className="wf-node-icon">{Icon && <Icon size={16} />}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="muted small" style={{ textTransform: "uppercase", letterSpacing: "0.05em", fontSize: 10.5 }}>{kind}</div>
          <strong>{title}</strong>
          {subtitle && <div className="muted small">{subtitle}</div>}
        </div>
        {actions}
      </div>
      {children && <div className="wf-node-body">{children}</div>}
    </div>
  );
}

export const Connector = () => <div className="wf-connector" aria-hidden="true" />;
