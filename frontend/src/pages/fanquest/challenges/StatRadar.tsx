import type { PlayerStats } from "../../../components/PlayerCard";
import { formatStat, radarPoint, statLeader, type Battle, type StatInfo, type StatKey } from "../../../lib/fanDuel";

// Both players of a Fan Duel battle on one radar: one axis per stat, the outer ring is the best
// value of any player in the game. The axis labels are buttons; the chosen stat shows both values.

const SIZE = 300;
const RADIUS = 100;
const LABEL_RADIUS = 1.3;
const RINGS = [0.25, 0.5, 0.75, 1];
const SIDES = ["left", "right"] as const;

function shape(player: PlayerStats, stats: StatInfo[], maxima: Record<StatKey, number>) {
  return stats.map((stat, index) => radarPoint(index, stats.length, maxima[stat.key] ? player[stat.key] / maxima[stat.key] : 0, SIZE, RADIUS));
}

const points = (corners: [number, number][]) => corners.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

export default function StatRadar({ battle, stats, maxima, focus, tags, selected, onSelect }: {
  battle: Battle;
  stats: StatInfo[];
  maxima: Record<StatKey, number>;
  // The player drawn on top and strongest: the pick while comparing, the stats winner afterwards.
  focus: "left" | "right";
  // Short tags in the legend, e.g. "Your pick" or "Stats winner".
  tags?: Partial<Record<"left" | "right", string[]>>;
  selected: StatKey;
  onSelect: (key: StatKey) => void;
}) {
  const count = stats.length;
  const chosen = stats.find((stat) => stat.key === selected) ?? stats[0];
  const leader = statLeader(battle, chosen.key);
  // The focused player is drawn last, so it sits on top.
  const order = focus === "left" ? (["right", "left"] as const) : (["left", "right"] as const);

  return <div className="fd-radar">
    <div className="fd-radar-chart">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={`Radar of ${battle.left.full_name} and ${battle.right.full_name} across ${count} stats`}>
        {RINGS.map((ring) => <polygon key={ring} className="fd-radar-ring" points={points(stats.map((_, index) => radarPoint(index, count, ring, SIZE, RADIUS)))} />)}
        {stats.map((stat, index) => {
          const [x, y] = radarPoint(index, count, 1, SIZE, RADIUS);
          return <line key={stat.key} className="fd-radar-axis" data-active={stat.key === chosen.key || undefined} x1={SIZE / 2} y1={SIZE / 2} x2={x} y2={y} />;
        })}
        {order.map((side) => {
          const corners = shape(battle[side], stats, maxima);
          return <g key={side} className={`fd-radar-player fd-side-${side}`} data-picked={focus === side || undefined}>
            <polygon points={points(corners)} />
            {corners.map(([x, y], index) => <circle key={stats[index].key} cx={x} cy={y} r={stats[index].key === chosen.key ? 5.5 : 4} />)}
          </g>;
        })}
      </svg>
      {stats.map((stat, index) => {
        const [x, y] = radarPoint(index, count, LABEL_RADIUS, SIZE, RADIUS);
        return <button
          key={stat.key}
          type="button"
          className="fd-radar-label"
          style={{ left: `${(x / SIZE) * 100}%`, top: `${(y / SIZE) * 100}%` }}
          data-active={stat.key === chosen.key || undefined}
          aria-pressed={stat.key === chosen.key}
          onClick={() => onSelect(stat.key)}
        >{stat.axis}{stat.key === battle.stat && <span className="sr-only"> (deciding stat)</span>}</button>;
      })}
    </div>

    <div className="fd-radar-legend">
      {SIDES.map((side) => <span key={side} className={`fd-side-${side}`}><i aria-hidden="true" />{battle[side].full_name}{tags?.[side]?.map((tag) => <em key={tag} className="fd-legend-tag">{tag}</em>)}</span>)}
    </div>

    <div className="fd-radar-detail" aria-live="polite">
      <p className="fd-radar-detail-title">{chosen.label}{chosen.key === battle.stat && <span className="fd-deciding">Deciding stat</span>}</p>
      <div className="fd-radar-values">
        {SIDES.map((side) => <div key={side} className={`fd-stat-side fd-side-${side}`} data-lead={leader === side || undefined}>
          <p className="fd-stat-name">{battle[side].full_name}</p>
          <p className="fd-stat-num">{leader === side && <svg className="fd-crown" viewBox="0 0 24 24" width="18" height="18" aria-label="Ahead"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5L3 8z" fill="currentColor" /></svg>}{formatStat(chosen.key, battle[side][chosen.key])}</p>
        </div>)}
      </div>
    </div>

    <table className="sr-only">
      <caption>All stats</caption>
      <thead><tr><th scope="col">Stat</th><th scope="col">{battle.left.full_name}</th><th scope="col">{battle.right.full_name}</th></tr></thead>
      <tbody>{stats.map((stat) => <tr key={stat.key}><th scope="row">{stat.label}</th><td>{formatStat(stat.key, battle.left[stat.key])}</td><td>{formatStat(stat.key, battle.right[stat.key])}</td></tr>)}</tbody>
    </table>
  </div>;
}
