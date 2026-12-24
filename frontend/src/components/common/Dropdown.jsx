import { useEffect, useRef, useState } from "react";

/** Click-to-open menu. `items`: [{ label, icon, onClick, danger, divider, heading }] */
export default function Dropdown({ trigger, items = [], align = "right", children }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="dropdown" ref={ref}>
      <span onClick={() => setOpen((o) => !o)}>{trigger}</span>
      {open && (
        <div className={`dropdown-menu ${align === "left" ? "left" : ""}`} role="menu">
          {children}
          {items.map((item, i) => {
            if (item.divider) return <hr key={i} className="divider" />;
            if (item.heading) return <div key={i} className="dropdown-label">{item.heading}</div>;
            const Icon = item.icon;
            return (
              <button
                key={i}
                type="button"
                role="menuitem"
                className={`dropdown-item ${item.danger ? "danger" : ""}`}
                onClick={() => {
                  setOpen(false);
                  item.onClick?.();
                }}
              >
                {Icon && <Icon size={15} />}
                {item.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
