import type { ReactNode } from "react";
import { Link } from "react-router";
import BackToStart from "./BackToStart";

/** `aside` replaces the event tag next to the cup logo (the welcome page puts its countdown there);
 * the welcome page is the start itself, so it hides the back link. */
export default function TopBar({ aside, showBack = true }: { aside?: ReactNode; showBack?: boolean }) {
  return (
    <header className="flex shrink-0 items-center justify-between gap-4 border-b border-white/10 px-4 py-3 sm:px-10 lg:px-14">
      <Link to="/" className="flex items-center gap-3">
        <img
          src="/images/background/mountain_white.png"
          alt=""
          className="h-7 w-14 object-contain object-[left_bottom] sm:h-8 sm:w-16"
        />
        <span className="display text-base text-paper sm:text-lg">
          Hitsch<span className="text-volt">.</span>Fan Quest
        </span>
      </Link>
      <div className="flex items-center gap-4">
        {showBack && <BackToStart />}
        {aside ?? <span className="tag hidden text-muted sm:inline">● Spengler Cup Davos 2026</span>}
        <img
          src="/images/background/spengler_cup_white.png"
          alt="Spengler Cup Davos"
          width="400"
          height="400"
          className="h-11 w-11 shrink-0 object-contain sm:h-12 sm:w-12"
        />
      </div>
    </header>
  );
}
