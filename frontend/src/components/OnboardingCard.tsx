import type { ReactNode } from "react";
import "./OnboardingCard.css";
import "./AuthCard.css";

/**
 * The card of the onboarding flow. "auth" is the compact login and sign-up card
 * (see AuthCard.css); "steps" widens it a little for the progress bar.
 */
export default function OnboardingCard({
  children,
  variant = "default",
  steps = false,
}: {
  children: ReactNode;
  variant?: "default" | "auth";
  steps?: boolean;
}) {
  const classes = ["onboarding-card", "stagger"];
  if (variant === "auth") classes.push("auth-card");
  if (variant === "auth" && steps) classes.push("auth-card--steps");
  return (
    <section className="onboarding-content">
      <div className={classes.join(" ")}>{children}</div>
    </section>
  );
}
