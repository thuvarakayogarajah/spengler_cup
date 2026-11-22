import type { ReactNode } from "react";
import { Link } from "react-router";

/** Slim bar for the landing page and the onboarding steps: wordmark, plus an optional action on the right. */
export default function TopBar({ aside }: { aside?: ReactNode; showBack?: boolean }) {
  return <div className="rd-header-space"><header className="rd-header rd-header--slim">
    <Link to="/home" className="rd-wordmark" aria-label="Hitsch Fan Quest, home">
      <span className="rd-wordmark-full">Hitsch<span className="rd-dot">.</span>Fan Quest</span>
    </Link>
    {aside && <div className="rd-actions">{aside}</div>}
  </header></div>;
}
