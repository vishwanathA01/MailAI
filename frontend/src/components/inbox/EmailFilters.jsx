import { Select } from "../common/Input.jsx";
import { CATEGORIES } from "../../constants/navigation.js";
import { useLabels } from "../../hooks/useEmails.js";
import { titleCase } from "../../utils/format.js";

const QUICK = [
  { key: "all", label: "All" },
  { key: "unread", label: "Unread" },
  { key: "urgent", label: "Urgent" },
  { key: "high", label: "High" },
];

export default function EmailFilters({ filters, onChange }) {
  const { data: labels = [] } = useLabels();
  const quick = filters.unread === "true" ? "unread" : filters.priority || "all";
  const setQuick = (key) =>
    onChange({ ...filters, unread: key === "unread" ? "true" : undefined, priority: ["urgent", "high"].includes(key) ? key : undefined });
  return (
    <div className="row-wrap">
      <div className="segmented" role="group" aria-label="Quick filters">
        {QUICK.map((q) => (
          <button key={q.key} className={quick === q.key ? "active" : ""} onClick={() => setQuick(q.key)}>{q.label}</button>
        ))}
      </div>
      <div style={{ width: 130 }}>
        <Select value={filters.category || ""} onChange={(e) => onChange({ ...filters, category: e.target.value || undefined })} placeholder="Any category" options={CATEGORIES.map((c) => ({ value: c, label: titleCase(c) }))} aria-label="Category" />
      </div>
      {labels.length > 0 && (
        <div style={{ width: 120 }}>
          <Select value={filters.label || ""} onChange={(e) => onChange({ ...filters, label: e.target.value || undefined })} placeholder="Any label" options={labels} aria-label="Label" />
        </div>
      )}
    </div>
  );
}
