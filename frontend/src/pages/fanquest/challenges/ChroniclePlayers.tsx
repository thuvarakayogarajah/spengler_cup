import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router";
import PlayerCard, { type CardTheme, type PlayerStats } from "../../../components/PlayerCard";
import { collectCards, designedCardImage, markCardImageMissing, samePlayerName, useMissingCardImages } from "../../../lib/collectedCards";
import { CUP_LOGO } from "../../../lib/fanProfile";
import type { Card } from "./ChronicleParts";
import { teamLook } from "./playerCardLook";

// The cards of everyone named on the chronicle's event cards: the designed card where one is
// drawn, otherwise the stats card of the Players page. A finished round adds them to the
// fan's collection.

let allPlayers: Promise<PlayerStats[]> | undefined;
/** GET /api/v1/players once per visit; an empty list when the stats are not available. */
function loadPlayers(): Promise<PlayerStats[]> {
  allPlayers ??= fetch("/api/v1/players")
    .then((response) => response.ok ? response.json() as Promise<PlayerStats[]> : [])
    .catch(() => []);
  return allPlayers;
}

// Neutral card colours: on this page the team shows in its logo, not in a coloured frame.
function cardTheme(team: string): CardTheme {
  const look = teamLook(team);
  return { short: look.short, logo: look.logo ?? CUP_LOGO, page: "#141518", surfaceRaised: "#2b2d32", accent: "#ecebe6", accentSoft: "#ecebe666" };
}

/** The stats of one named player: the same team and name, and the same number when both sides give one. */
function statsFor(players: PlayerStats[], team: string, name: string, jersey: number | null): PlayerStats {
  return players.find((player) => player.team_name === team && samePlayerName(player.full_name, name)
    && (jersey == null || player.jersey_number == null || player.jersey_number === jersey))
    // The API has a row for everyone with a shot or an assist; no row means none of either.
    ?? { player_id: `${team}|${name}`, full_name: name, jersey_number: jersey, team_name: team, shot_attempts: 0, shots_on_goal: 0, goals: 0, assists: 0, points: 0, xg_total: 0 };
}

function usePlayers(): PlayerStats[] {
  const [players, setPlayers] = useState<PlayerStats[]>([]);
  useEffect(() => {
    let active = true;
    void loadPlayers().then((list) => { if (active) setPlayers(list); });
    return () => { active = false; };
  }, []);
  return players;
}

/**
 * The player on an event card, so a fan sees who is who: the face from the designed card where one
 * is drawn, otherwise the team logo. A tap opens the whole player card.
 */
export function CardPeek({ card }: { card: Card }) {
  const players = usePlayers();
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
  const image = isMissing(drawn) ? null : drawn;
  // Without the stats there is no true card to open for a player without drawn art.
  if (!image && !players.length) return logo;

  return <>
    <button type="button" className="gc-thumb" data-photo={image ? true : undefined} aria-haspopup="dialog" aria-label={`Show the player card of ${card.player}`} title="Show player card" onClick={() => setOpen(true)}>
      {image ? <img src={image} alt="" className="gc-thumb-photo" draggable={false} onError={() => markCardImageMissing(image)} /> : logo}
    </button>
    {open && createPortal(<dialog ref={dialog} className="gc-peek" aria-label={`Player card of ${card.player}`} onClose={() => setOpen(false)} onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <div className="gc-peek-body">
        {image
          ? <img src={image} alt={`${card.player}, ${card.team}`} width="1064" height="1478" className="gc-peek-art" draggable={false} />
          : <PlayerCard player={statsFor(players, card.team, card.player, card.jersey_number)} theme={cardTheme(card.team)} />}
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
  const players = usePlayers();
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

  const shown = named.flatMap((item): (Named & { image: string | null; stats: PlayerStats | null })[] => {
    const drawn = designedCardImage(item.team, item.name);
    const image = isMissing(drawn) ? null : drawn;
    if (image) return [{ ...item, image, stats: null }];
    // Without the API there is nothing true to print on a stats card.
    if (!players.length) return [];
    const stats = statsFor(players, item.team, item.name, item.jersey);
    return [{ ...item, image: null, stats }];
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
        {item.image
          ? <figure className="gc-designed-card">
            <img src={item.image} alt={`${item.name}, ${item.team} card`} width="1064" height="1478" loading="lazy" decoding="async" draggable={false} onError={() => markCardImageMissing(item.image!)} />
            <figcaption>{item.events.join(" + ")}</figcaption>
          </figure>
          : <PlayerCard player={item.stats!} theme={cardTheme(item.team)} badge={item.events.join(" + ")} />}
      </li>)}
    </ul>
  </section>;
}
