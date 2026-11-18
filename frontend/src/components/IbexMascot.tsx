import "./IbexMascot.css";

// Layer order from the Figma file (node 72:1859): back to front.
const LAYERS = ["jersey", "head", "eyes", "muzzle", "headset"] as const;

/** Hitsch the ibex with headset: idles and blinks. Decorative, so hidden from screen readers. */
export default function IbexMascot({ className = "" }: { className?: string }) {
  return <span className={`ibex ${className}`} aria-hidden="true">
    <span className="ibex-mascot">
      {LAYERS.map((layer) => <img key={layer} className={`ibex-layer ibex-${layer}`} src={`/images/mascots/ibex/${layer}.svg`} alt="" draggable={false} />)}
    </span>
  </span>;
}
