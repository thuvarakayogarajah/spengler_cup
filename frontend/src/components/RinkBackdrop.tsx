const ACCENT = "var(--accent, #facb0e)";
const GLOW = "var(--glow, #015cff)";

/**
 * Soft colour glow. The box keeps the glow's core size; a radial gradient that reaches 16rem past it
 * stands in for a 140px blur filter, which is far too costly to repaint while scrolling.
 */
function Glow({ className, colour }: { className: string; colour: string }) {
  return (
    <div className={`absolute ${className}`}>
      <div
        className="absolute -inset-64"
        style={{ background: `radial-gradient(closest-side, ${colour}, ${colour} 30%, color-mix(in srgb, ${colour} 45%, transparent) 55%, transparent)` }}
      />
    </div>
  );
}

function RinkLines({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 600 600" fill="none" aria-hidden="true" className={`absolute ${className}`}>
      <g stroke="white" strokeOpacity="0.045" strokeWidth="2">
        <circle cx="300" cy="300" r="260" />
        <circle cx="300" cy="300" r="8" fill="white" fillOpacity="0.12" />
        <path d="M270 40V14M330 40V14M270 560v26M330 560v26" />
        <path d="M270 280h-30v-26M330 280h30v-26M270 320h-30v26M330 320h30v26" />
      </g>
    </svg>
  );
}

/**
 * Page-wide backdrop: soft colour glows, faint rink markings and a dot grid. Glow colours follow the
 * fan theme (--accent, --glow) and fall back to volt and blue where no theme is set.
 */
export default function RinkBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden [contain:strict]">
      {/* Slight cool shift towards the bottom of the page. */}
      <div className="absolute inset-0 bg-linear-to-b from-transparent from-40% to-[#07090e]/90" />

      {/* Glows spread down the page, starting at the very top so the glass header has something to show. */}
      <Glow className="-top-20 -left-60 h-[40rem] w-[40rem] opacity-[0.05]" colour={ACCENT} />
      <Glow className="top-[8%] -right-40 h-[36rem] w-[36rem] opacity-[0.08]" colour={GLOW} />
      <Glow className="top-[58%] left-[40%] h-80 w-[34rem] -rotate-12 opacity-[0.04]" colour="#ff4d1a" />
      <Glow className="top-[68%] -right-20 h-[40rem] w-[48rem] opacity-[0.1]" colour={GLOW} />
      <Glow className="-bottom-40 -left-20 h-[32rem] w-[44rem] opacity-[0.05]" colour={ACCENT} />

      <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.035)_1px,transparent_1px)] [mask-image:linear-gradient(to_bottom,black,black_85%,transparent)] bg-[size:24px_24px]" />

      {/* Rink markings: blue line, dashed centre line, face-off circles and a goal crease. */}
      <div className="absolute top-0 bottom-0 left-[38%] w-2.5 opacity-[0.08] [mask-image:linear-gradient(to_bottom,black,black_85%,transparent)]" style={{ background: GLOW }} />
      <div className="absolute top-0 bottom-0 left-[63%] w-1 bg-[repeating-linear-gradient(to_bottom,rgba(255,77,26,0.08)_0_22px,transparent_22px_36px)] [mask-image:linear-gradient(to_bottom,black,black_85%,transparent)]" />
      <RinkLines className="top-[3%] -right-40 w-[38rem]" />
      <RinkLines className="top-[52%] -left-48 w-[30rem]" />
      <RinkLines className="-bottom-60 left-[55%] w-[34rem]" />
      <svg viewBox="0 0 100 200" fill="none" className="absolute top-[78%] right-0 h-56">
        <path d="M100 10a90 90 0 0 0 0 180" stroke="var(--color-ice)" strokeOpacity="0.16" strokeWidth="1.5" />
      </svg>

      {/* A veil in the header's colour (ink, like its glass) over everything above, so the page
          and the header read as one surface and glass cards stand out. */}
      <div className="absolute inset-0 bg-[var(--color-ink)]/75" />
    </div>
  );
}
