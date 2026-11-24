import { useState } from "react";
import { cardImagePath, DESIGNED_CARDS, DESIGNED_TEAMS, designedTeamOf, markCardImageMissing, readCollected, samePlayerName, useMissingCardImages, type DesignedTeamId } from "../../lib/collectedCards";

// The designed cards (HC Davos and U.S. Collegiate Selects) are all on display. Cards a fan
// collected by playing (kept on this device, see collectedCards.ts) are marked.

export default function CollectedCards() {
  const [selected, setSelected] = useState<string | null>(null);
  const [collected] = useState(readCollected);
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
    </div>)}
  </section>;
}
