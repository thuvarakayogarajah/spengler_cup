import { useEffect, useRef } from "react";
import { useChristmas } from "../lib/seasonThemes";

// Light snowfall over the Fan Quest pages while the Christmas theme is on. Few, small and faint flakes
// so text stays readable; taps go straight through. Off for fans who prefer reduced motion.

const DENSITY = 1 / 16000; // flakes per square pixel
const MAX_FLAKES = 90;

type Flake = { x: number; y: number; radius: number; speed: number; drift: number; phase: number; alpha: number };

export default function ChristmasSnow() {
  const christmas = useChristmas();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!christmas || !canvas || !context) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let flakes: Flake[] = [];
    let frame = 0;
    let last = 0;
    let width = 0;
    let height = 0;

    function resize() {
      if (!canvas || !context) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const count = Math.min(MAX_FLAKES, Math.round(width * height * DENSITY));
      flakes = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: 1 + Math.random() * 2.2,
        speed: 18 + Math.random() * 34, // px per second
        drift: 6 + Math.random() * 14,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.25 + Math.random() * 0.45,
      }));
    }

    function loop(time: number) {
      frame = requestAnimationFrame(loop);
      if (!context) return;
      const seconds = Math.min(0.1, (time - (last || time)) / 1000);
      last = time;
      context.clearRect(0, 0, width, height);
      for (const flake of flakes) {
        flake.y += flake.speed * seconds;
        if (flake.y > height + 4) { flake.y = -4; flake.x = Math.random() * width; }
        const x = flake.x + Math.sin(time / 1600 + flake.phase) * flake.drift;
        context.beginPath();
        context.arc(x, flake.y, flake.radius, 0, Math.PI * 2);
        context.fillStyle = `rgba(236, 235, 230, ${flake.alpha})`;
        context.fill();
      }
    }

    resize();
    frame = requestAnimationFrame(loop);
    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      context.clearRect(0, 0, width, height);
    };
  }, [christmas]);

  if (!christmas) return null;
  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[60] h-full w-full motion-reduce:hidden" />;
}
