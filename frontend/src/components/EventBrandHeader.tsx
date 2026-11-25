import type { ReactNode } from "react";
import { Link } from "react-router";
import { motion, useReducedMotion, type Transition } from "motion/react";
import EventCountdown from "./EventCountdown";
import { HEADER_EASE, PHONE_HEADER } from "../lib/useCompactHeader";
import "./EventBrandHeader.css";

const MotionLink = motion.create(Link);

type Props = {
  aside?: ReactNode;
  /** Shows the compact bar of the fixed page header. */
  compact?: boolean;
  /** Animates the compact bar with Motion (phones); otherwise CSS and a view transition do it. */
  animate?: boolean;
};

export default function EventBrandHeader({ aside, compact = false, animate = false }: Props) {
  const reduce = useReducedMotion();
  const transition: Transition = { duration: reduce ? 0 : 0.28, ease: [...HEADER_EASE] };
  const step = compact ? 1 : 0;
  const to = <T,>(values: T) => (animate ? values : undefined);
  return <motion.div className="event-brand-header" initial={false} transition={transition} animate={to({ height: PHONE_HEADER.brandRow[step] })}>
    <MotionLink to="/" className="event-brand-lockup" aria-label="Hitsch Fan Quest · Landing page" initial={false} transition={transition} animate={to({ gap: compact ? 0 : 4 })}>
      <motion.img src="/images/background/mountain_white.png" alt="" className="event-brand-mountain" initial={false} transition={transition} animate={to({ height: PHONE_HEADER.mountain[step], opacity: compact ? 0 : 1 })} />
      <motion.span className="display event-brand-wordmark" style={animate ? { originX: 0 } : undefined} initial={false} transition={transition} animate={to({ scale: compact ? 0.86 : 1 })}>Hitsch.Fan Quest<span>.</span></motion.span>
    </MotionLink>
    {aside ?? <EventCountdown />}
    <motion.img src="/images/background/spengler_cup_white.png" alt="Spengler Cup Davos" className="event-brand-cup" style={animate ? { originX: 1 } : undefined} initial={false} transition={transition} animate={to({ scale: compact ? 0.72 : 1 })} />
  </motion.div>;
}
