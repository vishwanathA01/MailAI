import { useState } from "react";
import { Table2, ChartColumn } from "lucide-react";

/** Card chrome for a chart: title, legend (for 2+ series) and a table view toggle. */
export default function ChartFrame({ title, subtitle, series = [], rows = [], columns = [], children, actions }) {
  const [table, setTable] = useState(false);
  return (
    <div className="card">
      <div className="card-header">
        <div style={{ flex: 1 }}>
          <h3>{title}</h3>
          {subtitle && <div className="muted small">{subtitle}</div>}
        </div>
        {actions}
        <button className="btn btn-ghost btn-sm" onClick={() => setTable((t) => !t)} aria-pressed={table} title={table ? "Show chart" : "Show as table"}>
          {table ? <ChartColumn size={14} /> : <Table2 size={14} />} {table ? "Chart" : "Table"}
        </button>
      </div>
      <div className="card-body">
        {series.length > 1 && !table && (
          <div className="chart-legend" style={{ marginBottom: 10 }}>
            {series.map((s) => (
              <span key={s.key}>
                <span className="legend-swatch" style={{ background: s.color }} />
                {s.label}
              </span>
            ))}
          </div>
        )}
        {table ? (
          <div className="table-wrap" style={{ maxHeight: 320, overflowY: "auto" }}>
            <table className="table">
              <thead>
                <tr>{columns.map((c) => <th key={c.key} className={c.numeric ? "num" : ""}>{c.label}</th>)}</tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}>{columns.map((c) => <td key={c.key} className={c.numeric ? "num" : ""}>{c.format ? c.format(r[c.key]) : r[c.key]}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}
