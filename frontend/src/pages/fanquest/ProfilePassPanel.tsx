import { useRef, useState, type KeyboardEvent, type TouchEvent } from "react";
import type { TeamId } from "../../lib/fanProfile";
import { BADGE_OUTLINES } from "../../lib/badgeOutlines";
import "./ProfilePassPanel.css";

// Pass tab of the profile: a tournament booklet that opens to the stamps a fan collects. Display only
// for now: which stamps are collected is example data, nothing is read from or saved to the server.

type Stamp = { id: string; top: string; main: string; bottom: string; collected: boolean; image?: string };

const STAMPS: Stamp[] = [
  { id: "d1", top: "Game day", main: "26", bottom: "Dec", collected: true },
  { id: "d2", top: "Game day", main: "27", bottom: "Dec", collected: true },
  { id: "d3", top: "Game day", main: "28", bottom: "Dec", collected: false },
  { id: "d4", top: "Game day", main: "29", bottom: "Dec", collected: false },
  { id: "d5", top: "Semi-final", main: "30", bottom: "Dec", collected: false },
  { id: "d6", top: "Final", main: "31", bottom: "Dec", collected: false },
  { id: "predict", top: "First", main: "3:2", bottom: "Prediction", collected: true },
  { id: "break", top: "First", main: "+10", bottom: "Break game", collected: true },
  { id: "streak", top: "Check-in", main: "7", bottom: "Day streak", collected: false },
  { id: "quiz", top: "Perfect", main: "10/10", bottom: "Period Quiz", collected: false },
  { id: "duel", top: "Won", main: "VS", bottom: "Fan Duel", collected: false },
  { id: "superfan", top: "Level", main: "03", bottom: "Superfan", collected: false },
];

// Second page: badges for what a fan achieves. Artwork from the Figma file (public/images/badges);
// the two team badges count for fans of that team, the rest are example data like the stamps.
const art = (id: string) => `/images/badges/${id}.png`;
function badgesFor(team: TeamId | null): Stamp[] {
  return [
    { id: "rookie", top: "Rookie", main: "", bottom: "Graduate", collected: true, image: art("rookie-graduate") },
    { id: "matchday", top: "", main: "", bottom: "Matchday", collected: true, image: art("matchday") },
    { id: "first-pick", top: "First", main: "", bottom: "Pick", collected: true, image: art("first-pick") },
    { id: "hattrick", top: "Hat", main: "", bottom: "Trick", collected: false, image: art("hattrick") },
    { id: "sharp-shooter", top: "Sharp", main: "", bottom: "Shooter", collected: false, image: art("sharp-shooter") },
    { id: "final-call", top: "Final", main: "", bottom: "Call", collected: false, image: art("final-call") },
    { id: "card-collector", top: "Card", main: "", bottom: "Collector", collected: false, image: art("card-collector") },
    { id: "full-roster", top: "Full", main: "", bottom: "Roster", collected: false, image: art("full-roster") },
    { id: "hcd-supporter", top: "HCD", main: "", bottom: "Supporter", collected: team === "hcd", image: art("hcd-supporter") },
    { id: "usc-college-crew", top: "USC", main: "", bottom: "College Crew", collected: team === "usc", image: art("usc-college-crew") },
    { id: "duels", top: "Won", main: "3×", bottom: "Fan Duels", collected: false },
    { id: "top10", top: "Top", main: "10", bottom: "Leaderboard", collected: false },
  ];
}

// The booklet has two pages: the tournament stamps, then the badges.

// A slightly different tilt per stamp, so the page looks stamped by hand.
const TILT = [-8, 5, -3, 7, -6, 4, 6, -7, 3, -4, 8, -5];

export default function ProfilePassPanel({ nickname, team, teamName }: { nickname: string; team: TeamId | null; teamName: string }) {
  const [open, setOpen] = useState(false);
  const BADGES = badgesFor(team);
  const PAGES = [
    { id: "stamps", title: "Stamps", items: STAMPS },
    { id: "badges", title: "Badges", items: BADGES },
  ];
  const [page, setPage] = useState(0);
  const [direction, setDirection] = useState<"next" | "prev">("next");
  const touchStart = useRef<number | null>(null);
  const current = PAGES[page];

  function turnTo(next: number) {
    if (next < 0 || next >= PAGES.length || next === page) return;
    setDirection(next > page ? "next" : "prev");
    setPage(next);
  }
  function handleKeys(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "ArrowRight") turnTo(page + 1);
    if (event.key === "ArrowLeft") turnTo(page - 1);
  }
  function handleTouchEnd(event: TouchEvent<HTMLElement>) {
    if (touchStart.current === null) return;
    const delta = event.changedTouches[0].clientX - touchStart.current;
    touchStart.current = null;
    if (Math.abs(delta) > 40) turnTo(delta < 0 ? page + 1 : page - 1);
  }
  const all = [...STAMPS, ...BADGES];
  const collected = all.filter((stamp) => stamp.collected).length;
  return <div className="ps">
    <div className="ps-copy">
      <p className="ps-label">Spengler Cup Davos · 26–31 Dec 2026</p>
      <h2 className="display ps-title">Your tournament <span>pass.</span></h2>
      <p className="ps-text">Yours to fill and yours to keep. Collect a stamp for every game day you follow, every challenge milestone and every level you reach, and earn badges on the second page. Long after the final, it still shows the Spengler Cup you played along.</p>
      <p className="ps-count"><b>{collected}</b> of {all.length} stamps & badges collected</p>
      <div className="ps-count-bar" aria-hidden="true"><span style={{ width: `${(collected / all.length) * 100}%` }} /></div>
      <button type="button" className="ps-toggle" aria-expanded={open} aria-controls="ps-stamps" onClick={() => setOpen((value) => !value)}>
        {open ? "Close pass" : "Open pass"} <span aria-hidden="true">→</span>
      </button>
      <p className="ps-note">Example stamps & badges · Collecting starts with the tournament</p>
    </div>

    <div className="ps-book" data-open={open || undefined}>
      <div className="ps-book-inner">
        <button type="button" className="ps-face ps-cover" onClick={() => setOpen(true)} aria-label="Open your tournament pass" tabIndex={open ? -1 : 0}>
          <span className="ps-cover-edge" aria-hidden="true" />
          <span className="ps-cover-tab" aria-hidden="true">Stamps</span>
          <img src="/images/background/mountain_white.png" alt="" className="ps-cover-mountain" />
          <span className="ps-cover-brand">Hitsch.Fan Quest<i>.</i></span>
          <img src="/images/background/spengler_cup_white.png" alt="" className="ps-cover-cup" />
          <span className="ps-cover-kind">Tournament pass</span>
          <span className="ps-cover-year">2026</span>
          <span className="ps-cover-owner">
            {team && <img src={`/images/logos/${team}_logo.png`} alt="" />}
            <span><small>Holder</small>{nickname}<small>{teamName}</small></span>
          </span>
        </button>
        <section id="ps-stamps" className="ps-face ps-pages" aria-label="Your stamps and badges" aria-hidden={!open} onKeyDown={handleKeys} onTouchStart={(event) => { touchStart.current = event.touches[0].clientX; }} onTouchEnd={handleTouchEnd}>
          <header className="ps-pages-head">
            <span>{current.title}</span>
            <button type="button" onClick={() => setOpen(false)} tabIndex={open ? 0 : -1}>Close <span aria-hidden="true">×</span></button>
          </header>
          <ol key={current.id} className="ps-stamps" data-page={current.id} data-direction={direction} aria-label={`Page ${page + 1} of ${PAGES.length}: ${current.title}`}>
            {current.items.map((stamp, index) => stamp.image ? <li key={stamp.id} className="ps-stamp ps-badge-art" data-collected={stamp.collected || undefined} style={{ rotate: `${TILT[index]}deg` }}>
              {/* Artwork badge: the light band is clipped to the badge's own shape through a mask. */}
              <img src={stamp.image} alt="" draggable={false} />
              {/* Outline that follows the badge's own contour: solid once collected, dashed while still to collect. */}
              <svg className="ps-badge-outline" viewBox="0 0 512 512" aria-hidden="true"><path d={BADGE_OUTLINES[stamp.image.split("/").pop()!.replace(".png", "")]} /></svg>
              <span className="ps-badge-shine" aria-hidden="true" style={{ maskImage: `url(${stamp.image})`, WebkitMaskImage: `url(${stamp.image})` }} />
              <span className="sr-only">{stamp.top} {stamp.bottom} badge · {stamp.collected ? "Collected" : "Not collected yet"}</span>
            </li> : <li key={stamp.id} className="ps-stamp" data-collected={stamp.collected || undefined} style={{ rotate: `${TILT[index]}deg` }}>
              <span className="ps-stamp-top">{stamp.top}</span>
              <span className="ps-stamp-main">{stamp.collected ? stamp.main : "?"}</span>
              <span className="ps-stamp-bottom">{stamp.bottom}</span>
              <span className="sr-only">{stamp.collected ? "Collected" : "Not collected yet"}</span>
            </li>)}
          </ol>
          <footer className="ps-pages-foot">
            <button type="button" onClick={() => turnTo(page - 1)} disabled={page === 0} tabIndex={open ? 0 : -1} aria-label="Previous page"><span aria-hidden="true">←</span></button>
            <span className="ps-page-dots" aria-live="polite">
              {PAGES.map((item, index) => <span key={item.id} data-active={index === page || undefined} aria-hidden="true" />)}
              <span className="ps-page-number">{page + 1} / {PAGES.length}</span>
            </span>
            <button type="button" onClick={() => turnTo(page + 1)} disabled={page === PAGES.length - 1} tabIndex={open ? 0 : -1} aria-label="Next page"><span aria-hidden="true">→</span></button>
          </footer>
        </section>
      </div>
    </div>
  </div>;
}
