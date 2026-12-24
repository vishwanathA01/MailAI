/** Horizontal single-series bars with direct value labels (magnitude in one hue). */
export default function BarList({ items, emptyLabel = "No data yet", formatLabel = (k) => k }) {
  if (!items?.length) return <p className="muted small">{emptyLabel}</p>;
  const max = Math.max(...items.map((i) => i.count), 1);
  return (
    <div className="barlist">
      {items.map((item) => (
        <div className="barlist-row" key={item.key} title={`${formatLabel(item.key)}: ${item.count}`}>
          <span className="barlist-label truncate">{formatLabel(item.key)}</span>
          <div className="barlist-track">
            <div className="barlist-fill" style={{ width: `${(item.count / max) * 100}%` }} />
          </div>
          <span className="barlist-value">{item.count}</span>
        </div>
      ))}
    </div>
  );
}
