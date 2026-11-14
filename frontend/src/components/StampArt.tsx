import type { Ref } from "react";
import type { Stamp, Tone } from "../lib/passStamps";
import "./StampArt.css";

/** One stamp or badge drawn large: its artwork, or the inked circle as in the booklet. Size comes from --stamp-size. */
export default function StampArt({ stamp, tone, collected, ref }: { stamp: Stamp; tone: Tone; collected: boolean; ref?: Ref<HTMLDivElement> }) {
  return <div ref={ref} className="stamp-art" data-tone={tone} data-collected={collected || undefined} aria-hidden="true">
    {stamp.image ? <img src={stamp.image} alt="" draggable={false} /> : <span className="stamp-art-ink">
      <small>{stamp.top}</small><b>{collected ? stamp.main : "?"}</b><small>{stamp.bottom}</small>
    </span>}
  </div>;
}
