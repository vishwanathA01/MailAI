import { X, CircleCheck, CircleX, Info, TriangleAlert } from "lucide-react";
import { useNotificationStore } from "../../store/notificationStore.js";

const icons = { success: CircleCheck, error: CircleX, info: Info, warning: TriangleAlert };

export default function Toasts() {
  const { toasts, dismiss } = useNotificationStore();
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => {
        const Icon = icons[t.tone] || Info;
        return (
          <div key={t.id} className={`toast toast-${t.tone}`} role="status">
            <Icon size={18} style={{ flexShrink: 0, marginTop: 1 }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="toast-title">{t.title}</div>
              {t.message && <div className="toast-message">{t.message}</div>}
            </div>
            <button className="btn btn-ghost btn-sm btn-icon" onClick={() => dismiss(t.id)} aria-label="Dismiss">
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
