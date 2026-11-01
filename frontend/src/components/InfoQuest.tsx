import { useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { fanThemeStyle, getFanTheme, readFanProfile } from "../lib/fanProfile";
import { infoQuestContent, type InfoQuestId } from "../lib/infoQuests";
import "./InfoQuest.css";

type Props = { topic: InfoQuestId; label?: string };

export default function InfoQuest({ topic, label = "Learn more" }: Props) {
  const [open, setOpen] = useState(false);
  const [profile, setProfile] = useState(readFanProfile);
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const dialogId = useId();
  const titleId = useId();
  const contentId = useId();
  const content = infoQuestContent(topic, profile.level);

  useLayoutEffect(() => {
    if (!open || !dialog.current) return;
    const panel = dialog.current;
    panel.showModal(); // Native Escape, focus containment and inert background.
    function position() {
      if (!trigger.current) return;
      if (window.matchMedia("(max-width: 600px)").matches) {
        panel.style.removeProperty("left");
        panel.style.removeProperty("top");
        return;
      }
      const anchor = trigger.current.getBoundingClientRect();
      const bounds = panel.getBoundingClientRect();
      const padding = 12;
      const left = Math.max(padding, Math.min(anchor.left - bounds.width / 2 + anchor.width / 2, window.innerWidth - bounds.width - padding));
      const below = anchor.bottom + 10;
      const top = below + bounds.height <= window.innerHeight - padding ? below : Math.max(padding, anchor.top - bounds.height - 10);
      panel.style.left = `${left}px`;
      panel.style.top = `${top}px`;
    }
    position();
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
      panel.close();
      trigger.current?.focus({ preventScroll: true });
    };
  }, [open]);

  return <span className="info-quest">
    <button ref={trigger} type="button" className="info-quest-trigger" aria-label={label} title={label} aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? dialogId : undefined} onClick={() => {
      // Read the existing profile's level and theme; never introduce another mode.
      setProfile(readFanProfile());
      setOpen(true);
    }}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v6m0-10v.1" /></svg>
    </button>
    {open && createPortal(<dialog ref={dialog} id={dialogId} data-team-theme={profile.team ?? undefined} className="info-quest-dialog" style={fanThemeStyle(getFanTheme(profile.team))} aria-labelledby={titleId} aria-describedby={contentId} onCancel={(event) => { event.preventDefault(); setOpen(false); }} onClose={() => setOpen(false)} onClick={(event) => {
      if (event.target !== event.currentTarget) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) setOpen(false);
    }}>
      <div className="info-quest-heading">
        <span className="info-quest-caption">Info quest</span>
        <button type="button" aria-label="Close explanation" className="info-quest-close" autoFocus onClick={() => setOpen(false)}>×</button>
      </div>
      <h2 id={titleId}>{content.title}</h2>
      <div id={contentId} className="info-quest-content">
        {content.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        {content.note && <p className="info-quest-note">{content.note}</p>}
      </div>
    </dialog>, document.body)}
  </span>;
}
