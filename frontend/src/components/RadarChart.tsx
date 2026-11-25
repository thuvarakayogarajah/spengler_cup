import "./RadarChart.css";

// One shape on a polygon grid: one axis per value, each a share from 0 (centre) to 1 (outer ring).
// Used for the fan's hockey knowledge on the profile and for a player's stats on the cards page.
// Fan Duel has its own radar (challenges/StatRadar.tsx) because it draws two players and clickable axes.

export type RadarAxis = { id: string; name: string; value: number };

const SIZE = { w: 360, h: 300, cx: 180, cy: 156, r: 112 };

export default function RadarChart({ axes, highlight, label }: { axes: readonly RadarAxis[]; highlight?: number; label: string }) {
  const corner = (index: number, scale: number) => {
    const angle = -Math.PI / 2 + index * (2 * Math.PI / axes.length);
    return [SIZE.cx + Math.cos(angle) * SIZE.r * scale, SIZE.cy + Math.sin(angle) * SIZE.r * scale] as const;
  };
  const polygon = (scales: number[]) => scales.map((scale, index) => corner(index, scale).join(",")).join(" ");
  // A small floor keeps an empty axis visible as a point instead of collapsing into the middle.
  const shape = axes.map((axis) => Math.min(1, Math.max(Number.isFinite(axis.value) ? axis.value : 0, 0.06)));
  return <svg className="radar-chart" viewBox={`0 0 ${SIZE.w} ${SIZE.h}`} role="img" aria-label={label}>
    {[1, 2 / 3, 1 / 3].map((scale) => <polygon key={scale} className="radar-chart-grid" points={polygon(axes.map(() => scale))} />)}
    {axes.map((axis, index) => { const [x, y] = corner(index, 1); return <line key={axis.id} className="radar-chart-axis" x1={SIZE.cx} y1={SIZE.cy} x2={x} y2={y} />; })}
    <polygon className="radar-chart-shape" points={polygon(shape)} />
    {shape.map((scale, index) => { const [x, y] = corner(index, scale); return <circle key={axes[index].id} className="radar-chart-dot" cx={x} cy={y} r="4" />; })}
    {axes.map((axis, index) => {
      const [x, y] = corner(index, 1.17);
      const anchor = Math.abs(x - SIZE.cx) < 4 ? "middle" : x < SIZE.cx ? "end" : "start";
      return <text key={axis.id} className="radar-chart-label" data-highlight={index === highlight || undefined} x={x} y={y + (index === 0 ? -2 : 5)} textAnchor={anchor}>{axis.name}</text>;
    })}
  </svg>;
}
