import { useId } from "react";

// Two broad silhouettes keep the alpine identity without busy, repeated peaks.
const DISTANT_RIDGE = "M200 290 368 226 448 238 560 170 616 186 736 126 766 140 846 58 880 104 912 94 980 166 1030 152 1100 195 1198 130 1240 160 1266 154 1340 224 1440 185";
const FRONT_RIDGE = "M240 350 420 280 492 288 590 248 640 260 770 198 818 212 904 132 940 166 964 156 1048 216 1106 202 1218 260 1292 240 1360 294 1440 270";

/** Decorative SVG terrain; all light and surface colours come from the current theme. */
export default function AlpineBackdrop() {
  const id = useId();
  return <div className="fanquest-alpine" aria-hidden="true">
    <svg className="fanquest-alpine-mountains" viewBox="0 0 1440 460" fill="none" preserveAspectRatio="xMaxYMin slice">
      <defs>
        <linearGradient id={`${id}-distant`} x1="900" y1="58" x2="900" y2="350" gradientUnits="userSpaceOnUse"><stop stopColor="var(--accent-soft)" stopOpacity=".44" /><stop offset="1" stopColor="var(--glow)" stopOpacity="0" /></linearGradient>
        <linearGradient id={`${id}-front`} x1="900" y1="132" x2="900" y2="440" gradientUnits="userSpaceOnUse"><stop stopColor="var(--glow)" stopOpacity=".52" /><stop offset="1" stopColor="var(--page)" stopOpacity="0" /></linearGradient>
        {/* Concentrate visibility in the open centre-right area, fading behind text on the left. */}
        <linearGradient id={`${id}-fade`} x1="200" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse"><stop stopColor="white" stopOpacity="0" /><stop offset=".28" stopColor="white" stopOpacity=".18" /><stop offset=".52" stopColor="white" /><stop offset=".78" stopColor="white" stopOpacity=".9" /><stop offset="1" stopColor="white" stopOpacity=".5" /></linearGradient>
        <mask id={`${id}-mask`}><rect width="1440" height="460" fill={`url(#${id}-fade)`} /></mask>
      </defs>
      <g mask={`url(#${id}-mask)`} strokeLinejoin="round">
        <path d={`${DISTANT_RIDGE}V460H200Z`} fill={`url(#${id}-distant)`} />
        <path d={DISTANT_RIDGE} stroke="var(--accent-soft)" strokeOpacity=".52" strokeWidth="1.25" />
        <path d="m846 58-8 32-17 12-12 23" stroke="var(--accent-soft)" strokeOpacity=".24" strokeWidth="1" />
        <path d={`${FRONT_RIDGE}V460H240Z`} fill={`url(#${id}-front)`} />
        <path d={FRONT_RIDGE} stroke="var(--accent-soft)" strokeOpacity=".44" strokeWidth="1.1" />
      </g>
    </svg>
    <svg className="fanquest-alpine-ribbons" viewBox="0 0 1440 180" fill="none" preserveAspectRatio="none">
      <defs><linearGradient id={`${id}-ribbon`} x1="0" y1="170" x2="1440" y2="20" gradientUnits="userSpaceOnUse"><stop stopColor="var(--accent)" /><stop offset=".43" stopColor="var(--accent-soft)" stopOpacity=".35" /><stop offset="1" stopColor="var(--accent-soft)" /></linearGradient></defs>
      <path d="M-30 155Q400 0 1010 112L1470 0" stroke={`url(#${id}-ribbon)`} strokeWidth="1.5" />
      <path d="M-30 180Q450 48 1005 140L1470 16l-330 125Q490 85-30 180Z" fill={`url(#${id}-ribbon)`} fillOpacity=".14" />
      <path d="m845 180 595-120v10Z" fill="var(--accent-soft)" fillOpacity=".26" />
    </svg>
  </div>;
}
