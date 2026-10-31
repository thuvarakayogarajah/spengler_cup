import type { ReactNode } from "react";
import "./OnboardingCard.css";

export default function OnboardingCard({ children }: { children: ReactNode }) {
  return (
    <section className="onboarding-content">
      <div className="onboarding-card stagger">{children}</div>
    </section>
  );
}
