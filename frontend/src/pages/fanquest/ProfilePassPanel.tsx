import { useEffect, useRef, useState, type AnimationEvent, type KeyboardEvent, type TouchEvent } from "react";
import { flushSync } from "react-dom";
import { Link, useSearchParams } from "react-router";
import StampArt from "../../components/StampArt";
import type { TeamId } from "../../lib/fanProfile";
import { EARNED_STAMPS, markStampsSeen, readUnlocks, unlockDate } from "../../lib/fanStamps";
import { CHRISTMAS_STAMP, STAMPS, badgesFor, toneOf, type Stamp, type Tone } from "../../lib/passStamps";
import { BADGE_OUTLINES } from "../../lib/badgeOutlines";
import "./ProfilePassPanel.css";

// Pass tab of the profile: a tournament booklet that opens to the stamps a fan collects. Display only
// for now: stamps earned by playing are kept on this device (fanStamps.ts), the others are example data;
// nothing is read from or saved to the server.

// Three collectible cards fanned out as a preview of the collection on the player cards page.
const CARD_PREVIEW = ["calle-andersson", "enzo-corvi", "filip-zadina"] as const;

// The booklet has two pages: the tournament stamps, then the badges.

// A slightly different tilt per stamp, so the page looks stamped by hand.
const TILTS = [-8, 5, -3, 7, -6, 4, 6, -7, 3, -4, 8, -5];
const tilt = (index: number) => TILTS[index % TILTS.length];

/** A passport-style machine-readable zone for the cover: two lines of 30 characters, "<" as filler. */
function passCode(nickname: string, team: TeamId | null): [string, string] {
  const clean = (text: string) => text.normalize("NFD").replace(/[^A-Za-z0-9]+/g, "<").toUpperCase();
  const line = (text: string) => text.slice(0, 30).padEnd(30, "<");
  return [line("P<DAVOS<SPENGLER<CUP<2026<<"), line(`${clean(nickname)}<<${(team ?? "cup").toUpperCase()}<<FANQUEST`)];
}

/** compact: in the Profile & Team column, the booklet with its count and actions, without the intro. */
export default function ProfilePassPanel({ nickname, team, teamName, compact = false }: { nickname: string; team: TeamId | null; teamName: string; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  // Stamps earned by playing take their status, date and story from this device.
  const [unlocks] = useState(readUnlocks);
  const earned = (stamp: Stamp): Stamp => {
    const unlock = unlocks[stamp.id];
    if (unlock) return { ...stamp, collected: true, earned: unlock.earned, on: unlockDate(unlock) };
    // Without a record, stamps earned by playing are still locked; the others keep their example status.
    return EARNED_STAMPS.includes(stamp.id) ? { ...stamp, collected: false } : stamp;
  };
  // The secret Christmas badge joins the page only once the easter egg has unlocked it.
  const BADGES = [...badgesFor(team, teamName), ...(unlocks[CHRISTMAS_STAMP.id] ? [CHRISTMAS_STAMP] : [])].map(earned);
  const PASS_STAMPS = STAMPS.map(earned);
  const detailRef = useRef<HTMLDialogElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const frontArtRef = useRef<HTMLDivElement>(null);
  const sourceRef = useRef<HTMLElement | null>(null);
  const flipRef = useRef<Animation | null>(null);
  const [detail, setDetail] = useState<{ stamp: Stamp; tone: Tone } | null>(null);
  const PAGES = [
    { id: "stamps", title: "Stamps", items: PASS_STAMPS },
    { id: "badges", title: "Badges", items: BADGES },
  ];
  // A stamp earned since the last visit is pressed onto its page when the booklet opens. The link from
  // the thank-you window names it (?stamp=), so the booklet opens by itself on the right page.
  const [fresh, setFresh] = useState(() => new Set(Object.keys(unlocks).filter((id) => !unlocks[id].seen)));
  const [params] = useSearchParams();
  const linked = params.get("stamp");
  const linkedPage = linked ? PAGES.findIndex((item) => item.items.some((stamp) => stamp.id === linked)) : -1;
  const [page, setPage] = useState(Math.max(linkedPage, 0));
  useEffect(() => {
    if (linkedPage < 0) return;
    const timer = window.setTimeout(() => setOpen(true), 500);
    return () => window.clearTimeout(timer);
  }, [linkedPage]);
  function stampLanded(event: AnimationEvent<HTMLLIElement>, id: string) {
    if (event.target !== event.currentTarget || event.pseudoElement || !event.animationName.startsWith("ps-stamp-")) return;
    markStampsSeen([id]);
    setFresh((current) => { const next = new Set(current); next.delete(id); return next; });
  }
  const [direction, setDirection] = useState<"next" | "prev">("next");
  const touchStart = useRef<number | null>(null);
  const current = PAGES[page];

  function turnTo(next: number) {
    if (next < 0 || next >= PAGES.length || next === page) return;
    setDirection(next > page ? "next" : "prev");
    setPage(next);
  }
  // Tapping a stamp lifts it off the page: it flies to the middle, grows and turns over, and its back
  // carries the details. One animation serves both ways; closing plays it in reverse, so a tap during
  // the flight turns the stamp around from wherever it is.
  function showStamp(stamp: Stamp, index: number, source: HTMLElement | null) {
    const dialog = detailRef.current;
    if (!dialog || dialog.open) return;
    flushSync(() => setDetail({ stamp, tone: toneOf(stamp.id) }));
    dialog.showModal();
    const card = cardRef.current;
    const art = frontArtRef.current;
    if (!card || !art || !source) return;
    flipRef.current?.cancel();
    sourceRef.current = source;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // Without motion the details simply fade in. The fade runs on the dialog, not on the card:
      // opacity on the card would flatten its 3D, so the front would show through, mirrored.
      flipRef.current = dialog.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: "ease", fill: "both" });
      return;
    }
    // Scale and move the card so that its front stamp sits exactly on the stamp in the booklet.
    const from = source.getBoundingClientRect();
    const to = art.getBoundingClientRect();
    const box = card.getBoundingClientRect();
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    card.style.transformOrigin = `${to.left + to.width / 2 - box.left}px ${to.top + to.height / 2 - box.top}px`;
    source.dataset.lifted = "";
    const scale = source.offsetWidth / to.width;
    // The middle keyframe holds the turn back, so the stamp is seen lifting and growing before it flips.
    flipRef.current = card.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(${scale}) rotate(${tilt(index)}deg) rotateY(0deg)` },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5}px) scale(${scale + (1 - scale) * 0.5}) rotate(${tilt(index) * 0.5}deg) rotateY(18deg)`, offset: 0.5 },
      { transform: "translate(0px, 0px) scale(1) rotate(0deg) rotateY(180deg)" },
    ], { duration: 720, easing: "cubic-bezier(.32, .72, 0, 1)", fill: "both" });
  }
  async function closeStamp() {
    const dialog = detailRef.current;
    if (!dialog?.open || dialog.dataset.closing !== undefined) return;
    dialog.dataset.closing = "";
    const flip = flipRef.current;
    if (flip) { flip.reverse(); await flip.finished.catch(() => undefined); }
    dialog.close();
  }
  function handleClosed() {
    delete detailRef.current?.dataset.closing;
    delete sourceRef.current?.dataset.lifted;
    sourceRef.current = null;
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
  // The whole stamp is the tap target; its label carries the name and status for screen readers.
  const stampButton = (stamp: Stamp, index: number) => <button type="button" className="ps-stamp-hit" tabIndex={open ? 0 : -1}
    aria-label={`${stamp.title}, ${stamp.collected ? "collected" : "not collected yet"}. Show details`} aria-haspopup="dialog" onClick={(event) => showStamp(stamp, index, event.currentTarget.parentElement)} />;
  const all = [...PASS_STAMPS, ...BADGES];
  const collected = all.filter((stamp) => stamp.collected).length;
  return <div className="ps" data-compact={compact || undefined}>
    <div className="ps-copy">
      {compact ? <h2 className="sr-only">Your tournament pass</h2> : <>
      <p className="ps-label">Spengler Cup Davos · 26–31 Dec 2026</p>
      <h2 className="display ps-title">Your tournament <span>pass.</span></h2>
      <p className="ps-text">Yours to fill and yours to keep. Collect a stamp for every game day you follow, every challenge milestone and every level you reach, and earn badges on the second page. Long after the final, it still shows the Spengler Cup you played along.</p>
      </>}
      <p className="ps-count"><b>{collected}</b> of {all.length} stamps & badges collected</p>
      <div className="ps-count-bar" aria-hidden="true"><span style={{ width: `${(collected / all.length) * 100}%` }} /></div>
      <button type="button" className="ps-toggle" aria-expanded={open} aria-controls="ps-stamps" onClick={() => setOpen((value) => !value)}>
        {open ? "Close pass" : "Open pass"} <span aria-hidden="true">→</span>
      </button>
      <p className="ps-note">Example stamps & badges · Collecting starts with the tournament</p>
      <Link to="/players" className="ps-cards-link">
        <span className="ps-cards-fan" aria-hidden="true">
          {CARD_PREVIEW.map((id) => <img key={id} src={`/images/cards/hcd/${id}.png`} alt="" loading="lazy" decoding="async" draggable={false} />)}
        </span>
        <span className="ps-cards-copy"><small>Your card collection</small><strong>View player cards</strong></span>
        <span className="ps-cards-arrow" aria-hidden="true">→</span>
      </Link>
    </div>

    <div className="ps-book" data-open={open || undefined}>
      <div className="ps-book-inner">
        <button type="button" className="ps-face ps-cover" onClick={() => setOpen(true)} aria-label="Open your tournament pass" tabIndex={open ? -1 : 0}>
          <span className="ps-cover-edge" aria-hidden="true" />
          <span className="ps-cover-frame" aria-hidden="true" />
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
          <span className="ps-cover-code" aria-hidden="true">{passCode(nickname, team).map((code) => <span key={code}>{code}</span>)}</span>
        </button>
        <section id="ps-stamps" className="ps-face ps-pages" aria-label="Your stamps and badges" aria-hidden={!open} onKeyDown={handleKeys} onTouchStart={(event) => { touchStart.current = event.touches[0].clientX; }} onTouchEnd={handleTouchEnd}>
          <span className="ps-pages-mark" aria-hidden="true" />
          <header className="ps-pages-head">
            <div className="ps-pages-heading">
              <small>Spengler Cup · 2026</small>
              <span className="ps-pages-title">{current.title}</span>
            </div>
            <span className="ps-pages-count"><b>{current.items.filter((stamp) => stamp.collected).length}</b> of {current.items.length} collected</span>
            <button type="button" className="ps-pages-close" onClick={() => setOpen(false)} tabIndex={open ? 0 : -1} aria-label="Close pass"><span aria-hidden="true">×</span></button>
          </header>
          <ol key={current.id} className="ps-stamps" data-page={current.id} data-direction={direction} aria-label={`Page ${page + 1} of ${PAGES.length}: ${current.title}`}>
            {current.items.map((stamp, index) => stamp.image ? <li key={stamp.id} className="ps-stamp ps-badge-art" data-collected={stamp.collected || undefined} data-fresh={fresh.has(stamp.id) || undefined} onAnimationEnd={(event) => stampLanded(event, stamp.id)} style={{ rotate: `${tilt(index)}deg` }}>
              {stampButton(stamp, index)}
              {/* Artwork badge: the light band is clipped to the badge's own shape through a mask. */}
              <img src={stamp.image} alt="" draggable={false} />
              {/* Outline that follows the badge's own contour: solid once collected, dashed while still to collect. */}
              <svg className="ps-badge-outline" viewBox="0 0 512 512" aria-hidden="true"><path d={BADGE_OUTLINES[stamp.image.split("/").pop()!.replace(/\.(png|svg)$/, "")]} /></svg>
              <span className="ps-badge-shine" aria-hidden="true" style={{ maskImage: `url(${stamp.image})`, WebkitMaskImage: `url(${stamp.image})` }} />
            </li> : <li key={stamp.id} className="ps-stamp" data-collected={stamp.collected || undefined} data-fresh={fresh.has(stamp.id) || undefined} onAnimationEnd={(event) => stampLanded(event, stamp.id)} style={{ rotate: `${tilt(index)}deg` }}>
              {stampButton(stamp, index)}
              <span className="ps-stamp-top" aria-hidden="true">{stamp.top}</span>
              <span className="ps-stamp-main" aria-hidden="true">{stamp.collected ? stamp.main : "?"}</span>
              <span className="ps-stamp-bottom" aria-hidden="true">{stamp.bottom}</span>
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

    <dialog ref={detailRef} className="ps-detail" aria-labelledby="ps-detail-title" onClose={handleClosed}
      onCancel={(event) => { event.preventDefault(); void closeStamp(); }} onClick={(event) => { if (event.target === event.currentTarget) void closeStamp(); }}>
      {detail && <div ref={cardRef} className="ps-flip">
        {/* Front: the stamp as it sits in the booklet. */}
        <div className="ps-flip-face ps-flip-front" aria-hidden="true">
          <StampArt ref={frontArtRef} stamp={detail.stamp} tone={detail.tone} collected={detail.stamp.collected} />
        </div>
        {/* Back: how to unlock it and, once collected, how it was unlocked. */}
        <div className="ps-flip-face ps-flip-back">
          <p className="ps-detail-status" data-collected={detail.stamp.collected || undefined}>{detail.stamp.collected ? `Collected${detail.stamp.on ? ` · ${detail.stamp.on}` : ""}` : "Not collected yet"}</p>
          <h3 id="ps-detail-title" className="ps-detail-title">{detail.stamp.title}</h3>
          <section className="ps-detail-block">
            <h4>How to unlock</h4>
            <p>{detail.stamp.how}</p>
          </section>
          {detail.stamp.collected && detail.stamp.earned && <section className="ps-detail-block ps-detail-earned">
            <h4>How you unlocked it</h4>
            <p>{detail.stamp.earned}</p>
          </section>}
          <button type="button" className="ps-detail-done" onClick={() => void closeStamp()}>Turn back</button>
          <p className="ps-detail-note">{EARNED_STAMPS.includes(detail.stamp.id) || unlocks[detail.stamp.id] ? "Earned by you · Saved on this device" : "Example data · Saved progress coming soon"}</p>
        </div>
      </div>}
    </dialog>
  </div>;
}
