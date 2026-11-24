import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router";
import { collectCards, designedCardImage, markCardImageMissing, samePlayerName, useMissingCardImages } from "../../../lib/collectedCards";
import type { Card } from "./ChronicleParts";
import { teamLook } from "./playerCardLook";

// The drawn cards of the players named on the chronicle's event cards; a finished round adds
// them to the fan's collection. Players without a drawn card show only their team logo.

/**
 * The player on an event card, so a fan sees who is who: the face from the drawn card, which a tap
 * opens whole. Without a drawn card only the team logo shows.
 */
export function CardPeek({ card }: { card: Card }) {
  const isMissing = useMissingCardImages();
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [open]);

  const look = teamLook(card.team);
  const logo = look.logo ? <img src={look.logo} alt="" className="pk-card-logo" /> : null;
  if (!card.player) return logo;
  const drawn = designedCardImage(card.team, card.player);
  const image = drawn && !isMissing(drawn) ? drawn : null;
  if (!image) return logo;

  return <>
    <button type="button" className="gc-thumb" data-photo aria-haspopup="dialog" aria-label={`Show the player card of ${card.player}`} title="Show player card" onClick={() => setOpen(true)}>
      <img src={image} alt="" className="gc-thumb-photo" draggable={false} onError={() => markCardImageMissing(image)} />
    </button>
    {open && createPortal(<dialog ref={dialog} className="gc-peek" aria-label={`Player card of ${card.player}`} onClose={() => setOpen(false)} onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <div className="gc-peek-body">
        <img src={image} alt={`${card.player}, ${card.team}`} width="1064" height="1478" className="gc-peek-art" draggable={false} />
        <button type="button" className="gc-peek-close" onClick={() => dialog.current?.close()}>Close</button>
      </div>
    </dialog>, document.body)}
  </>;
}

type Named = { team: string; name: string; jersey: number | null; events: string[] };

/** One entry per player on the cards, with what they did there. */
function namedPlayers(cards: Card[]): Named[] {
  const named: Named[] = [];
  for (const card of cards) {
    if (!card.player) continue;
    const event = card.event === "goal" ? "Goal" : "Penalty";
    const known = named.find((item) => item.team === card.team && samePlayerName(item.name, card.player!));
    if (!known) named.push({ team: card.team, name: card.player, jersey: card.jersey_number, events: [event] });
    else if (!known.events.includes(event)) known.events.push(event);
  }
  return named;
}

/** collect: the round is finished and counts, so its players go into the collection. */
export default function ChroniclePlayers({ cards, collect }: { cards: Card[]; collect: boolean }) {
  const isMissing = useMissingCardImages();
  const [added, setAdded] = useState(0);
  const named = namedPlayers(cards);
  const roundKey = named.map((item) => `${item.team}|${item.name}`).join(",");

  useEffect(() => {
    if (!collect || !roundKey) return;
    const timer = window.setTimeout(() => setAdded(collectCards(namedPlayers(cards).map(({ team, name, jersey }) => ({ team, name, jersey })))), 0);
    return () => window.clearTimeout(timer);
    // roundKey stands for the cards of this round.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collect, roundKey]);

  // Only players with a drawn card: they are the ones the collection shows.
  const shown = named.flatMap((item): (Named & { image: string })[] => {
    const image = designedCardImage(item.team, item.name);
    return image && !isMissing(image) ? [{ ...item, image }] : [];
  });
  if (!shown.length) return null;

  return <section className="gc-players" aria-labelledby="gc-players-title">
    <div className="gc-players-head">
      <div>
        <h4 id="gc-players-title">Players in this chronicle</h4>
        <p>{collect ? "These cards are in your collection now." : "Finish the round to add their cards to your collection."}</p>
      </div>
      {collect && <Link to="/players" className="gc-players-link">{added > 0 ? `${added} new ${added === 1 ? "card" : "cards"} · ` : ""}View collection <span aria-hidden="true">→</span></Link>}
    </div>
    <ul>
      {shown.map((item) => <li key={`${item.team}|${item.name}`}>
        <figure className="gc-designed-card">
          <img src={item.image} alt={`${item.name}, ${item.team} card`} width="1064" height="1478" loading="lazy" decoding="async" draggable={false} onError={() => markCardImageMissing(item.image)} />
          <figcaption>{item.events.join(" + ")}</figcaption>
        </figure>
      </li>)}
    </ul>
  </section>;
}
