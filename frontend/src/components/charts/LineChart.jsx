import { useRef, useState } from "react";
import { niceTicks } from "./chartUtils.js";
import { useChartWidth } from "./useChartWidth.js";

const H = 240;
const PAD = { top: 12, right: 12, bottom: 26, left: 34 };

/** Multi-series time series: 2px lines, crosshair + tooltip on hover. */
export default function LineChart({ data, series, xLabel, ariaLabel }) {
  const [hover, setHover] = useState(null);
  const [boxRef, W] = useChartWidth();
  const svgRef = useRef(null);
  const max = Math.max(1, ...data.flatMap((d) => series.map((s) => d[s.key] || 0)));
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1];
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const x = (i) => PAD.left + (data.length <= 1 ? innerW / 2 : (i / (data.length - 1)) * innerW);
  const y = (v) => PAD.top + innerH - (v / top) * innerH;
  const every = Math.max(1, Math.ceil(data.length / 7));

  const onMove = (e) => {
    const rect = svgRef.current.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const i = Math.round(((px - PAD.left) / innerW) * (data.length - 1));
    setHover(Math.max(0, Math.min(data.length - 1, i)));
  };

  return (
    <div className="chart" ref={boxRef} onMouseLeave={() => setHover(null)}>
      <svg ref={svgRef} width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel} onMouseMove={onMove}>
        <g className="grid">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} />
              <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end">{t}</text>
            </g>
          ))}
        </g>
        {data.map((d, i) => (i % every === 0 || i === data.length - 1 ? <text key={i} x={x(i)} y={H - 8} textAnchor="middle">{xLabel(d)}</text> : null))}
        {series.map((s) => (
          <polyline key={s.key} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" points={data.map((d, i) => `${x(i)},${y(d[s.key] || 0)}`).join(" ")} />
        ))}
        {hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + innerH} stroke="var(--chart-axis)" strokeDasharray="3 3" />
            {series.map((s) => (
              <circle key={s.key} cx={x(hover)} cy={y(data[hover][s.key] || 0)} r={4.5} fill={s.color} stroke="var(--chart-surface)" strokeWidth={2} />
            ))}
          </g>
        )}
        <line x1={PAD.left} x2={W - PAD.right} y1={PAD.top + innerH} y2={PAD.top + innerH} stroke="var(--chart-axis)" />
      </svg>
      {hover !== null && (
        <div className="chart-tooltip" style={{ left: `${(x(hover) / W) * 100}%`, top: `${(PAD.top / H) * 100}%` }}>
          <div className="tt-title">{xLabel(data[hover], true)}</div>
          {series.map((s) => (
            <div className="tt-row" key={s.key}>
              <span className="legend-swatch" style={{ background: s.color }} />
              {s.label}
              <b>{data[hover][s.key] || 0}</b>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
