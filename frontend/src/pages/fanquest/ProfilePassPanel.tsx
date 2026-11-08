import { useState } from "react";
import type { TeamId } from "../../lib/fanProfile";
import "./ProfilePassPanel.css";

// Pass tab of the profile: a tournament booklet that opens to the stamps a fan collects. Display only
// for now: which stamps are collected is example data, nothing is read from or saved to the server.

type Stamp = { id: string; top: string; main: string; bottom: string; collected: boolean };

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

// A slightly different tilt per stamp, so the page looks stamped by hand.
const TILT = [-8, 5, -3, 7, -6, 4, 6, -7, 3, -4, 8, -5];

export default function ProfilePassPanel({ nickname, team, teamName }: { nickname: string; team: TeamId | null; teamName: string }) {
  const [open, setOpen] = useState(false);
  const collected = STAMPS.filter((stamp) => stamp.collected).length;
  return <div className="ps">
    <div className="ps-copy">
      <p className="ps-label">Spengler Cup Davos · 26–31 Dec 2026</p>
      <h2 className="display ps-title">Your tournament <span>pass.</span></h2>
      <p className="ps-text">Yours to fill and yours to keep. Collect a stamp for every game day you follow, every challenge milestone and every level you reach. Long after the final, it still shows the Spengler Cup you played along.</p>
      <p className="ps-count"><b>{collected}</b> of {STAMPS.length} stamps collected</p>
      <div className="ps-count-bar" aria-hidden="true"><span style={{ width: `${(collected / STAMPS.length) * 100}%` }} /></div>
      <button type="button" className="ps-toggle" aria-expanded={open} aria-controls="ps-stamps" onClick={() => setOpen((value) => !value)}>
        {open ? "Close pass" : "Open pass"} <span aria-hidden="true">→</span>
      </button>
      <p className="ps-note">Example stamps · Collecting starts with the tournament</p>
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
        <section id="ps-stamps" className="ps-face ps-pages" aria-label="Your stamps" aria-hidden={!open}>
          <header className="ps-pages-head">
            <span>Stamps</span>
            <button type="button" onClick={() => setOpen(false)} tabIndex={open ? 0 : -1}>Close <span aria-hidden="true">×</span></button>
          </header>
          <ol className="ps-stamps">
            {STAMPS.map((stamp, index) => <li key={stamp.id} className="ps-stamp" data-collected={stamp.collected || undefined} style={{ rotate: `${TILT[index]}deg` }}>
              <span className="ps-stamp-top">{stamp.top}</span>
              <span className="ps-stamp-main">{stamp.collected ? stamp.main : "?"}</span>
              <span className="ps-stamp-bottom">{stamp.bottom}</span>
              <span className="sr-only">{stamp.collected ? "Collected" : "Not collected yet"}</span>
            </li>)}
          </ol>
        </section>
      </div>
    </div>
  </div>;
}
