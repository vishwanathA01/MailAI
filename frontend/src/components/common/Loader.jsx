import { Loader2 } from "lucide-react";

export default function Loader({ label = "Loading…", size = 20 }) {
  return (
    <div className="loader-center" role="status">
      <div className="row">
        <Loader2 size={size} className="spin" />
        <span>{label}</span>
      </div>
    </div>
  );
}

export function PageLoader() {
  return (
    <div style={{ height: "100vh", display: "grid", placeItems: "center" }}>
      <Loader label="Loading MailPilot…" />
    </div>
  );
}

export function EmptyState({ icon: Icon, title, message, action }) {
  return (
    <div className="empty">
      {Icon && (
        <div className="empty-icon">
          <Icon size={22} />
        </div>
      )}
      <h3>{title}</h3>
      {message && <p style={{ maxWidth: 420 }}>{message}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="card card-body">
      <div className="alert alert-error">
        <span>
          {error?.response?.data?.error?.message || error?.message || "Failed to load"}
          {onRetry && (
            <button className="btn btn-sm" style={{ marginLeft: 10 }} onClick={onRetry}>
              Retry
            </button>
          )}
        </span>
      </div>
    </div>
  );
}
