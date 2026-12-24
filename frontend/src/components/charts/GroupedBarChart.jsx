import { useState } from "react";
import { barPath, niceTicks } from "./chartUtils.js";
import { useChartWidth } from "./useChartWidth.js";

const H = 220;
const PAD = { top: 10, right: 8, bottom: 26, left: 34 };
const GAP = 2; // surface gap between adjacent bars

/** Vertical grouped bars, one group per category (e.g. day), with a per-group hover tooltip. */
export default function GroupedBarChart({ data, series, labelFor, ariaLabel }) {
  const [hover, setHover] = useState(null);
  const [boxRef, W] = useChartWidth();
  const max = Math.max(1, ...data.flatMap((d) => series.map((s) => d[s.key] || 0)));
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1];
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const groupW = innerW / data.length;
  const barW = Math.max(4, Math.min(22, (groupW * 0.62 - GAP * (series.length - 1)) / series.length));
  const y = (v) => PAD.top + innerH - (v / top) * innerH;
  const hovered = hover !== null ? data[hover] : null;

  return (
    <div className="chart" ref={boxRef} onMouseLeave={() => setHover(null)}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel}>
        <g className="grid">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} strokeWidth={1} />
              <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end">{t}</text>
            </g>
          ))}
        </g>
        {data.map((d, i) => {
          const gx = PAD.left + i * groupW;
          const clusterW = series.length * barW + (series.length - 1) * GAP;
          const startX = gx + (groupW - clusterW) / 2;
          return (
            <g key={i}>
              {hover === i && <rect x={gx + 2} y={PAD.top} width={groupW - 4} height={innerH} fill="var(--surface-hover)" rx={4} />}
              {series.map((s, si) => {
                const v = d[s.key] || 0;
                const h = (v / top) * innerH;
                return <path key={s.key} d={barPath(startX + si * (barW + GAP), y(v), barW, h)} fill={s.color} />;
              })}
              <text x={gx + groupW / 2} y={H - 8} textAnchor="middle">{labelFor(d, i)}</text>
              {/* hit target larger than the marks */}
              <rect x={gx} y={PAD.top} width={groupW} height={innerH} fill="transparent" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={0} aria-label={`${labelFor(d, i)}: ${series.map((s) => `${s.label} ${d[s.key] || 0}`).join(", ")}`} />
            </g>
          );
        })}
        <line className="axis" x1={PAD.left} x2={W - PAD.right} y1={PAD.top + innerH} y2={PAD.top + innerH} stroke="var(--chart-axis)" />
      </svg>
      {hovered && (
        <div className="chart-tooltip" style={{ left: `${((PAD.left + (hover + 0.5) * groupW) / W) * 100}%`, top: `${(PAD.top / H) * 100}%` }}>
          <div className="tt-title">{labelFor(hovered, hover, true)}</div>
          {series.map((s) => (
            <div className="tt-row" key={s.key}>
              <span className="legend-swatch" style={{ background: s.color }} />
              {s.label}
              <b>{hovered[s.key] || 0}</b>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
