import { useEffect, useRef, useState } from "react";
import RadarChart from "../../components/RadarChart";
import type { PlayerStats } from "../../components/PlayerCard";
import { DUEL_STATS, formatStat, statMaxima } from "../../lib/fanDuel";
import { cardImagePath, DESIGNED_CARDS, DESIGNED_TEAMS, designedTeamOf, markCardImageMissing, readCollected, samePlayerName, useMissingCardImages, type DesignedTeamId } from "../../lib/collectedCards";

// The designed cards (HC Davos and U.S. Collegiate Selects) are all on display. Cards a fan
// collected by playing (kept on this device, see collectedCards.ts) are marked. Selecting a card
// shows that player's stats from the 2025 game as a radar (GET /api/v1/players).

/** The radar axes: every card stat except points, which is goals plus assists. */
const RADAR_STATS = DUEL_STATS.filter((stat) => stat.key !== "points");

/** The players' stats of the 2025 game, loaded once for the whole page; null when they are not available. */
function usePlayerStats() {
  const [players, setPlayers] = useState<PlayerStats[] | null>(null);
  useEffect(() => {
    let active = true;
    fetch("/api/v1/players")
      .then((response) => response.ok ? response.json() as Promise<PlayerStats[]> : null)
      .then((list) => { if (active) setPlayers(Array.isArray(list) ? list : null); })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);
  return players;
}

/** The selected card's player: a radar against the best value of any player, and the exact numbers. */
function CardStats({ name, teamId, players }: { name: string; teamId: DesignedTeamId; players: PlayerStats[] | null }) {
  // The panel sits under the team's cards; on phones that can be far below the tapped card.
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    ref.current?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, []);
  const player = players?.find((item) => designedTeamOf(item.team_name) === teamId && samePlayerName(item.full_name, name));
  if (!player) return <p ref={ref as React.RefObject<HTMLParagraphElement>} className="card-stats card-stats-empty" role="status">{players ? `${name} has no recorded shot or assist in the 2025 game.` : "Player stats are not available right now."}</p>;
  const best = statMaxima(players!);
  const axes = RADAR_STATS.map((stat) => ({ id: stat.key, name: stat.axis, value: best[stat.key] > 0 ? player[stat.key] / best[stat.key] : 0 }));
  const strongest = axes.reduce((high, axis, index) => axis.value > axes[high].value ? index : high, 0);
  return <section ref={ref} className="card-stats" aria-label={`${name}, stats from the 2025 game`}>
    <div className="card-stats-chart">
      <RadarChart axes={axes} highlight={strongest}
        label={`${name} compared with the best player of the game: ${axes.map((axis) => `${axis.name} ${Math.round(axis.value * 100)}%`).join(", ")}`} />
    </div>
    <div className="card-stats-copy">
      <h4 className="display">{name}</h4>
      <p className="card-stats-note">Each axis compares {name.split(" ")[0]} with the best player of the 2025 game. {RADAR_STATS[strongest].label} is the strongest stat.</p>
      <dl className="card-stats-numbers">
        {DUEL_STATS.map((stat) => <div key={stat.key}><dt>{stat.label}</dt><dd>{formatStat(stat.key, player[stat.key])}</dd></div>)}
      </dl>
    </div>
  </section>;
}

export default function CollectedCards() {
  const [selected, setSelected] = useState<string | null>(null);
  const [collected] = useState(readCollected);
  const players = usePlayerStats();
  const isMissing = useMissingCardImages();
  const shownCards = DESIGNED_CARDS.filter((card) => !isMissing(cardImagePath(card)));
  const teams = DESIGNED_TEAMS.map((team) => ({ ...team, cards: shownCards.filter((card) => card.team === team.id) })).filter((team) => team.cards.length > 0);
  const owned = (team: DesignedTeamId, name: string) => collected.find((card) => designedTeamOf(card.team) === team && samePlayerName(card.name, name));
  const ownedCount = shownCards.filter((card) => owned(card.team, card.name)).length;

  // A copy of the app without the card artwork: no empty section.
  if (!shownCards.length) return null;

  return <section className="collected-cards" aria-labelledby="collected-cards-title">
    <div className="collected-cards-head">
      <h2 id="collected-cards-title" className="display">Collected cards</h2>
      <span>{shownCards.length} cards{ownedCount > 0 && ` · ${ownedCount} collected`}</span>
    </div>
    {teams.map((team) => <div key={team.id} className="collected-cards-team">
      {teams.length > 1 && <div className="collected-cards-head">
        <h3 className="display">{team.name}</h3>
        <span>{team.cards.length} cards</span>
      </div>}
      <ul className="collected-cards-grid" aria-label={`${team.name} cards`}>
        {team.cards.map((card) => {
          const key = `${card.team}/${card.id}`;
          const src = cardImagePath(card);
          const isSelected = selected === key;
          const mine = owned(card.team, card.name);
          const gold = mine?.gold === true;
          return <li key={key}>
            <button
              type="button"
              className="collected-card"
              data-selected={isSelected || undefined}
              data-collected={mine ? true : undefined}
              data-gold={gold || undefined}
              aria-pressed={isSelected}
              aria-label={`${card.name}, ${team.name} card${gold ? ", gold card" : mine ? ", collected in a game" : ""}`}
              onClick={() => setSelected((current) => current === key ? null : key)}
            >
              <img src={src} alt="" width={card.team === "usc" ? 689 : 1064} height={card.team === "usc" ? 951 : 1478} loading="lazy" decoding="async" draggable={false} onError={() => markCardImageMissing(src)} />
              {mine && <span className="collected-card-mark" aria-hidden="true">{gold ? "Gold" : "Collected"}</span>}
            </button>
          </li>;
        })}
      </ul>
      {selected?.startsWith(`${team.id}/`) && (() => {
        const card = team.cards.find((item) => `${item.team}/${item.id}` === selected);
        return card ? <CardStats key={selected} name={card.name} teamId={team.id} players={players} /> : null;
      })()}
    </div>)}
  </section>;
}
