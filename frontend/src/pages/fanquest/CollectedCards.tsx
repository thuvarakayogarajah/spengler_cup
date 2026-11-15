import { useState } from "react";
import PlayerCard, { type CardTheme, type PlayerStats } from "../../components/PlayerCard";
import { DESIGNED_CARDS, designedCardImage, markCardImageMissing, readCollected, samePlayerName, useMissingCardImages } from "../../lib/collectedCards";

// The designed HC Davos cards are all on display. Cards a fan collected by playing (kept on this
// device, see collectedCards.ts) are marked, and collected players without a designed card show
// their stats card.

export default function CollectedCards({ players, themeFor }: { players: PlayerStats[]; themeFor: (team: string) => CardTheme }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [collected] = useState(readCollected);
  const isMissing = useMissingCardImages();
  const shownCards = DESIGNED_CARDS.filter((card) => !isMissing(`/images/cards/hcd/${card.id}.png`));
  const hasArt = (team: string, name: string) => { const src = designedCardImage(team, name); return src != null && !isMissing(src); };
  const isCollected = (name: string) => collected.some((card) => card.team === "HC Davos" && samePlayerName(card.name, name));
  // Collected players without drawn art, once their stats are loaded.
  const fromGames = players.length ? collected.filter((card) => !hasArt(card.team, card.name)).map((card) => ({
    card,
    stats: players.find((player) => player.team_name === card.team && samePlayerName(player.full_name, card.name))
      // No stats row means no shot and no assist in the match.
      ?? { player_id: `${card.team}|${card.name}`, full_name: card.name, jersey_number: card.jersey, team_name: card.team, shot_attempts: 0, shots_on_goal: 0, goals: 0, assists: 0, points: 0, xg_total: 0 },
  })) : [];

  // A copy of the app without the card artwork and nothing collected yet: no empty section.
  if (!shownCards.length && !fromGames.length) return null;

  return <section className="collected-cards" aria-labelledby="collected-cards-title">
    <div className="collected-cards-head">
      <h2 id="collected-cards-title" className="display">Collected cards</h2>
      <span>{shownCards.length > 0 && `HC Davos · ${shownCards.length} cards`}{shownCards.length > 0 && collected.length > 0 && " · "}{collected.length > 0 && `${collected.length} from your games`}</span>
    </div>
    {shownCards.length > 0 && <ul className="collected-cards-grid">
      {shownCards.map((card) => {
        const isSelected = selected === card.id;
        const mine = isCollected(card.name);
        return <li key={card.id}>
          <button
            type="button"
            className="collected-card"
            data-selected={isSelected || undefined}
            data-collected={mine || undefined}
            aria-pressed={isSelected}
            aria-label={`${card.name}, HC Davos card${mine ? ", collected in a game" : ""}`}
            onClick={() => setSelected((current) => current === card.id ? null : card.id)}
          >
            <img src={`/images/cards/hcd/${card.id}.png`} alt="" width="1064" height="1478" loading="lazy" decoding="async" draggable={false} onError={() => markCardImageMissing(`/images/cards/hcd/${card.id}.png`)} />
            {mine && <span className="collected-card-mark" aria-hidden="true">Collected</span>}
          </button>
        </li>;
      })}
    </ul>}
    {fromGames.length > 0 && <>
      <div className="collected-cards-head">
        <h3 className="display">From your games</h3>
        <span>{fromGames.length} {fromGames.length === 1 ? "card" : "cards"}</span>
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
        {fromGames.map(({ card, stats }) => <li key={`${card.team}|${card.name}`} className="min-w-0">
          <PlayerCard player={stats} theme={themeFor(card.team)} badge="Collected" />
        </li>)}
      </ul>
    </>}
  </section>;
}
