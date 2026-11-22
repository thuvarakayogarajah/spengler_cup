import { useEffect, useRef, useState, type AnimationEvent } from "react";
import { flushSync } from "react-dom";
import { useSearchParams } from "react-router";
import StampArt from "../../components/StampArt";
import type { TeamId } from "../../lib/fanProfile";
import { EARNED_STAMPS, markStampsSeen, readUnlocks, unlockDate } from "../../lib/fanStamps";
import { CHRISTMAS_STAMP, STAMPS, badgesFor, toneOf, type Stamp, type Tone } from "../../lib/passStamps";
import "./ProfilePassPanel.css";

// Pass on the profile: one stamp per tournament day, then the milestone stamps and badges. Stamps
// earned by playing are kept on this device (fanStamps.ts), the others are example data; nothing is
// read from or saved to the server. Tapping a stamp turns it over to show how to unlock it.

/** The six tournament days (26–31 Dec 2026): weekday under each stamp, the last one is the final. */
const DAY_IDS = ["d1", "d2", "d3", "d4", "d5", "d6"];
function dayLabel(stamp: Stamp, index: number) {
  if (index === DAY_IDS.length - 1) return "Final";
  return new Date(2026, 11, Number(stamp.main)).toLocaleDateString("en-GB", { weekday: "short" });
}
/** Short label under a milestone stamp or badge. */
const shortLabel = (stamp: Stamp) => stamp.title.replace(/^(First (?=[a-z])|Level \d+ · )/, "").replace(/^./, (letter) => letter.toUpperCase());

const check = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>;

export default function ProfilePassPanel({ team, teamName }: { team: TeamId | null; teamName: string }) {
  // Stamps earned by playing take their status, date and story from this device.
  const [unlocks] = useState(readUnlocks);
  const earned = (stamp: Stamp): Stamp => {
    const unlock = unlocks[stamp.id];
    if (unlock) return { ...stamp, collected: true, earned: unlock.earned, on: unlockDate(unlock) };
    // Without a record, stamps earned by playing are still locked; the others keep their example status.
    return EARNED_STAMPS.includes(stamp.id) ? { ...stamp, collected: false } : stamp;
  };
  const days = STAMPS.filter((stamp) => DAY_IDS.includes(stamp.id)).map(earned);
  // The secret Christmas badge joins only once the easter egg has unlocked it.
  const extras = [
    ...STAMPS.filter((stamp) => !DAY_IDS.includes(stamp.id)),
    ...badgesFor(team, teamName),
    ...(unlocks[CHRISTMAS_STAMP.id] ? [CHRISTMAS_STAMP] : []),
  ].map(earned);
  const collectedExtras = extras.filter((stamp) => stamp.collected).length;
  // Collected ones first; the full list (open ones too) on request or when a link names an open one.
  const [params] = useSearchParams();
  const linked = params.get("stamp");
  const [showAll, setShowAll] = useState(() => extras.some((stamp) => stamp.id === linked && !stamp.collected));
  const shownExtras = showAll ? extras : extras.filter((stamp) => stamp.collected);

  // A stamp earned since the last visit is pressed in with an animation, then marked as seen.
  const [fresh, setFresh] = useState(() => new Set(Object.keys(unlocks).filter((id) => !unlocks[id].seen)));
  function stampLanded(event: AnimationEvent<HTMLElement>, id: string) {
    if (event.target !== event.currentTarget || !event.animationName.startsWith("ps-press")) return;
    markStampsSeen([id]);
    setFresh((current) => { const next = new Set(current); next.delete(id); return next; });
  }

  const detailRef = useRef<HTMLDialogElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const frontArtRef = useRef<HTMLDivElement>(null);
  const sourceRef = useRef<HTMLElement | null>(null);
  const flipRef = useRef<Animation | null>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const [detail, setDetail] = useState<{ stamp: Stamp; tone: Tone } | null>(null);

  // Tapping a stamp lifts it: it flies to the middle, grows and turns over; its back carries the details.
  // Closing plays the same animation in reverse.
  function showStamp(stamp: Stamp, source: HTMLElement | null) {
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
      flipRef.current = card.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: "ease", fill: "both" });
      return;
    }
    const from = source.getBoundingClientRect();
    const to = art.getBoundingClientRect();
    const box = card.getBoundingClientRect();
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    card.style.transformOrigin = `${to.left + to.width / 2 - box.left}px ${to.top + to.height / 2 - box.top}px`;
    source.dataset.lifted = "";
    const scale = source.offsetWidth / to.width;
    flipRef.current = card.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(${scale}) rotateY(0deg)` },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5}px) scale(${scale + (1 - scale) * 0.5}) rotateY(18deg)`, offset: 0.5 },
      { transform: "translate(0px, 0px) scale(1) rotateY(180deg)" },
    ], { duration: 640, easing: "cubic-bezier(.32, .72, 0, 1)", fill: "both" });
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

  // A link that names a stamp (?stamp=, from the thank-you and welcome windows) opens that stamp.
  useEffect(() => {
    if (!linked) return;
    const timer = window.setTimeout(() => {
      const button = buttons.current.get(linked);
      const stamp = [...days, ...extras].find((item) => item.id === linked);
      if (!button || !stamp || !button.offsetParent) return;
      button.scrollIntoView({ block: "center", behavior: "smooth" });
      window.setTimeout(() => showStamp(stamp, button), 450);
    }, 600);
    return () => window.clearTimeout(timer);
    // Runs once per linked stamp; the stamp lists are derived from device data read at mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linked]);

  const stampButton = (stamp: Stamp, label: string) => <li key={stamp.id} className="ps-item">
    <button type="button" className="ps-stamp" data-collected={stamp.collected || undefined} data-fresh={fresh.has(stamp.id) || undefined}
      ref={(node) => { if (node) buttons.current.set(stamp.id, node); else buttons.current.delete(stamp.id); }}
      aria-label={`${stamp.title}, ${stamp.collected ? "collected" : "not collected yet"}. Show details`} aria-haspopup="dialog"
      onAnimationEnd={(event) => stampLanded(event, stamp.id)} onClick={(event) => showStamp(stamp, event.currentTarget)}>
      {stamp.image ? <img src={stamp.image} alt="" draggable={false} /> : stamp.collected ? (DAY_IDS.includes(stamp.id) ? check : <b>{stamp.main}</b>) : null}
    </button>
    <span className="ps-label" data-collected={stamp.collected || undefined} aria-hidden="true">{label}</span>
  </li>;

  return <div className="ps">
    <section aria-labelledby="ps-days-title">
      <h2 id="ps-days-title" className="rd-section-title">Tournament pass</h2>
      <ol className="ps-row ps-days">{days.map((stamp, index) => stampButton(stamp, dayLabel(stamp, index)))}</ol>
      <p className="ps-text">One stamp per tournament day. Open Fan Quest on each game day to get it.</p>
    </section>
    <section className="ps-more" aria-labelledby="ps-more-title">
      <div className="ps-more-head">
        <h2 id="ps-more-title" className="rd-section-title">Stamps and badges</h2>
        <span className="rd-row-meta">{collectedExtras} of {extras.length} collected</span>
      </div>
      {shownExtras.length > 0 && <ol id="ps-extras" className="ps-row ps-extras">{shownExtras.map((stamp) => stampButton(stamp, shortLabel(stamp)))}</ol>}
      <button type="button" className="ps-show-all" aria-expanded={showAll} aria-controls="ps-extras" onClick={() => setShowAll((value) => !value)}>{showAll ? "Show collected only" : `Show all ${extras.length}`}</button>
      <p className="ps-note">Some stamps are example data until the tournament starts.</p>
    </section>

    <dialog ref={detailRef} className="ps-detail" aria-labelledby="ps-detail-title" onClose={handleClosed}
      onCancel={(event) => { event.preventDefault(); void closeStamp(); }} onClick={(event) => { if (event.target === event.currentTarget) void closeStamp(); }}>
      {detail && <div ref={cardRef} className="ps-flip">
        {/* Front: the stamp as it sits on the page. */}
        <div className="ps-flip-face ps-flip-front" aria-hidden="true">
          <StampArt ref={frontArtRef} stamp={detail.stamp} tone={detail.tone} collected={detail.stamp.collected} />
        </div>
        {/* Back: how to unlock it and, once collected, how it was unlocked. */}
        <div className="ps-flip-face ps-flip-back">
          <p className="ps-detail-status" data-collected={detail.stamp.collected || undefined}>{detail.stamp.collected ? `Collected${detail.stamp.on ? ` · ${detail.stamp.on}` : ""}` : "Not collected yet"}</p>
          <h3 id="ps-detail-title" className="ps-detail-title">{detail.stamp.title}</h3>
          <div className="ps-detail-block">
            <h4>How to unlock</h4>
            <p>{detail.stamp.how}</p>
          </div>
          {detail.stamp.collected && detail.stamp.earned && <div className="ps-detail-block">
            <h4>How you unlocked it</h4>
            <p>{detail.stamp.earned}</p>
          </div>}
          <button type="button" className="rd-btn ps-detail-done" onClick={() => void closeStamp()}>Done</button>
          <p className="ps-detail-note">{EARNED_STAMPS.includes(detail.stamp.id) || unlocks[detail.stamp.id] ? "Earned by you · Saved on this device" : "Example data · Saved progress coming soon"}</p>
        </div>
      </div>}
    </dialog>
  </div>;
}
