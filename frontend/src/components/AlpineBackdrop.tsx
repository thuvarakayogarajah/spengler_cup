import { useId } from "react";

// Hand-drawn ridges and triangular faces give the SVG terrain depth.
const DISTANT_RIDGE = "M200 290 368 226 448 238 560 170 616 186 736 126 766 140 846 58 880 104 912 94 980 166 1030 152 1100 195 1198 130 1240 160 1266 154 1340 224 1440 185";
const FRONT_RIDGE = "M240 350 420 280 492 288 590 248 640 260 770 198 818 212 904 132 940 166 964 156 1048 216 1106 202 1218 260 1292 240 1360 294 1440 270";

/** Decorative SVG terrain; all light and surface colours come from the current theme. */
export default function AlpineBackdrop() {
  const id = useId();
  return <div className="fanquest-alpine" aria-hidden="true">
    <svg className="fanquest-alpine-mountains" viewBox="0 0 1440 460" fill="none" preserveAspectRatio="xMaxYMin slice">
      <defs>
        <linearGradient id={`${id}-lit-face`} x1="0" y1="0" x2=".3" y2="1"><stop stopColor="#d9f4ff" stopOpacity=".62" /><stop offset=".32" stopColor="var(--accent-soft)" stopOpacity=".3" /><stop offset="1" stopColor="var(--glow)" stopOpacity="0" /></linearGradient>
        <linearGradient id={`${id}-shade-face`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="var(--page)" stopOpacity=".92" /><stop offset="1" stopColor="var(--glow)" stopOpacity=".15" /></linearGradient>
        <filter id={`${id}-ridge-glow`} x="-10%" y="-20%" width="120%" height="140%"><feGaussianBlur stdDeviation="2" /></filter>
        <linearGradient id={`${id}-distant`} x1="900" y1="58" x2="900" y2="350" gradientUnits="userSpaceOnUse"><stop stopColor="var(--accent-soft)" stopOpacity=".44" /><stop offset="1" stopColor="var(--glow)" stopOpacity="0" /></linearGradient>
        <linearGradient id={`${id}-front`} x1="900" y1="132" x2="900" y2="440" gradientUnits="userSpaceOnUse"><stop stopColor="var(--glow)" stopOpacity=".52" /><stop offset="1" stopColor="var(--page)" stopOpacity="0" /></linearGradient>
        {/* Concentrate visibility in the open centre-right area, fading behind text on the left. */}
        <linearGradient id={`${id}-fade`} x1="200" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse"><stop stopColor="white" stopOpacity="0" /><stop offset=".28" stopColor="white" stopOpacity=".18" /><stop offset=".52" stopColor="white" /><stop offset=".78" stopColor="white" stopOpacity=".9" /><stop offset="1" stopColor="white" stopOpacity=".5" /></linearGradient>
        <mask id={`${id}-mask`}><rect width="1440" height="460" fill={`url(#${id}-fade)`} /></mask>
      </defs>
      <g mask={`url(#${id}-mask)`} strokeLinejoin="round">
        <path d={`${DISTANT_RIDGE}V460H200Z`} fill={`url(#${id}-distant)`} />
        {[
          "M560 170 448 238 520 304Z",
          "M736 126 616 186 681 286Z",
          "M846 58 766 140 798 244Z",
          "M846 58 838 116 980 166Z",
          "M1198 130 1100 195 1150 292Z",
          "M1266 154 1240 160 1290 272Z",
        ].map((d) => <path key={d} d={d} fill={`url(#${id}-lit-face)`} />)}
        {[
          "M560 170 520 304 616 186Z",
          "M736 126 681 286 798 244 766 140Z",
          "M846 58 798 244 980 166 838 116Z",
          "M1198 130 1150 292 1240 160Z",
          "M1266 154 1290 272 1340 224Z",
        ].map((d) => <path key={d} d={d} fill={`url(#${id}-shade-face)`} />)}
        <path d={DISTANT_RIDGE} stroke="var(--accent-soft)" strokeOpacity=".72" strokeWidth="3" filter={`url(#${id}-ridge-glow)`} />
        <path d={DISTANT_RIDGE} stroke="var(--accent-soft)" strokeOpacity=".85" strokeWidth="1.4" />
        <path d="m846 58-8 32-17 12-12 23m37-67 34 46 32-10M736 126l-22 40-24 13m508-49-24 39-23 12" stroke="#d9f4ff" strokeOpacity=".72" strokeWidth="1.25" />
        <path d="m846 58-48 186m48-186-8 58 142 50m218-36-48 162M736 126l-55 160" stroke="var(--accent-soft)" strokeOpacity=".3" strokeWidth=".9" />
        <path d={`${FRONT_RIDGE}V460H240Z`} fill={`url(#${id}-front)`} />
        <path d="M904 132 818 212 865 315Z" fill={`url(#${id}-lit-face)`} />
        <path d="M904 132 865 315 1048 216 934 203Z" fill={`url(#${id}-shade-face)`} />
        <path d="M964 156 940 166 1005 320Z" fill={`url(#${id}-lit-face)`} />
        <path d="M1292 240 1218 260 1270 370Z" fill={`url(#${id}-lit-face)`} />
        <path d={FRONT_RIDGE} stroke="var(--accent-soft)" strokeOpacity=".65" strokeWidth="3" filter={`url(#${id}-ridge-glow)`} />
        <path d={FRONT_RIDGE} stroke="var(--accent-soft)" strokeOpacity=".8" strokeWidth="1.3" />
        <path d="m904 132-16 33-14 9m30-42 36 34 24-10m-60-24 30 71 114 13" stroke="#d9f4ff" strokeOpacity=".58" strokeWidth="1.2" />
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
