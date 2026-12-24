import { useEffect, useState } from "react";
import { Search, X } from "lucide-react";

/** Debounced search box. */
export default function EmailSearch({ value, onChange, placeholder = "Search this folder…" }) {
  const [text, setText] = useState(value || "");
  useEffect(() => {
    setText(value || "");
  }, [value]);
  useEffect(() => {
    const t = setTimeout(() => text !== (value || "") && onChange(text), 300);
    return () => clearTimeout(t);
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div style={{ position: "relative" }}>
      <Search size={14} style={{ position: "absolute", left: 10, top: 11, color: "var(--text-3)" }} />
      <input className="input" style={{ paddingLeft: 30, paddingRight: 30 }} value={text} placeholder={placeholder} onChange={(e) => setText(e.target.value)} aria-label="Search emails" />
      {text && (
        <button className="btn btn-ghost btn-sm btn-icon" style={{ position: "absolute", right: 4, top: 4 }} onClick={() => { setText(""); onChange(""); }} aria-label="Clear search">
          <X size={13} />
        </button>
      )}
    </div>
  );
}
