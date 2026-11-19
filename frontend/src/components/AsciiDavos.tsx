import { useEffect, useRef } from "react";
import { useChristmas, useNewYear } from "../lib/seasonThemes";

// Davos in ASCII behind the onboarding and login cards: two Alpine ridges with snowy peaks (as in
// the Fan Quest logo), snow falling, and the ice rink of the Spengler Cup with a puck gliding
// across it. The landscape is built once per size; only the snow and the puck move. In the Christmas
// theme it snows harder and a string of lights twinkles along the near ridge; on New Year's Eve
// fireworks go off over the mountains. Easter egg: tapping the puck sounds the goal light.

const FONT_SIZE = 12;
const LINE_HEIGHT = 14;
const FPS = 20;

const PAPER = "236, 235, 230";
const VOLT = "250, 203, 14";
// Layer colours, by index. 0 is empty.
const LAYERS = [
  "",
  `rgba(${PAPER}, 0.10)`, // 1 far ridge
  `rgba(${PAPER}, 0.24)`, // 2 far snow
  `rgba(${PAPER}, 0.17)`, // 3 near ridge
  `rgba(${PAPER}, 0.40)`, // 4 near snow
  `rgba(${PAPER}, 0.20)`, // 5 rink
  `rgba(${VOLT}, 0.40)`, // 6 centre line
  `rgba(${PAPER}, 0.45)`, // 7 falling snow
  `rgba(${PAPER}, 0.85)`, // 8 puck
  "rgba(255, 92, 92, 0.85)", // 9 red light
  "rgba(96, 214, 128, 0.8)", // 10 green light
  `rgba(${VOLT}, 0.9)`, // 11 gold light
  "rgba(120, 160, 255, 0.9)", // 12 blue spark
  "rgba(255, 59, 48, 0.95)", // 13 goal light
] as const;
const SPARKS = [9, 10, 11, 12];

// Goal easter egg: how long the light flashes, and how close to the puck a tap has to land (px).
const GOAL_SECONDS = 2.4;
const GOAL_HIT_X = 30;
const GOAL_HIT_Y = 24;
// "GOAL!" in a five-row block font, drawn on the ice.
const GOAL_FONT = [
  [" ####", "#    ", "#  ##", "#   #", " ####"],
  [" ### ", "#   #", "#   #", "#   #", " ### "],
  [" ### ", "#   #", "#####", "#   #", "#   #"],
  ["#    ", "#    ", "#    ", "#    ", "#####"],
  ["#", "#", "#", " ", "#"],
];

// Fireworks: a new rocket every FIREWORK_EVERY seconds; each rises, then bursts and fades.
const FIREWORK_EVERY = 0.7;
const RISE = 0.9;
const BURST = 1.6;
/** Repeatable pseudo-random number in [0, 1) for rocket k, so every frame agrees on the same rocket. */
function seeded(k: number, salt: number) {
  const x = Math.sin(k * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}
const LIGHTS = [9, 10, 11];
const LIGHT_SPACING = 3; // columns between two lights

type Peak = { x: number; height: number; slope: number };

// Peaks as fractions of the width and of the screen height. The near pair echoes the logo.
// Slopes are in rows per column; a cell is about twice as tall as wide, so 0.3 looks like ~30°.
const FAR_PEAKS: Peak[] = [
  { x: 0.02, height: 0.17, slope: 0.3 }, { x: 0.19, height: 0.23, slope: 0.32 },
  { x: 0.4, height: 0.19, slope: 0.3 }, { x: 0.61, height: 0.25, slope: 0.34 },
  { x: 0.83, height: 0.2, slope: 0.3 }, { x: 0.99, height: 0.24, slope: 0.32 },
];
const NEAR_PEAKS: Peak[] = [
  { x: 0.08, height: 0.2, slope: 0.4 }, { x: 0.25, height: 0.29, slope: 0.46 },
  { x: 0.33, height: 0.23, slope: 0.42 }, { x: 0.71, height: 0.27, slope: 0.46 },
  { x: 0.8, height: 0.32, slope: 0.5 }, { x: 0.95, height: 0.21, slope: 0.4 },
];

type Scene = { cols: number; rows: number; chars: string[]; layers: Uint8Array; rinkTop: number; lights: number[] };

function ridge(peaks: Peak[], cols: number, rows: number, col: number, seed: number): number {
  let height = 0;
  for (const peak of peaks) {
    height = Math.max(height, peak.height * rows - Math.abs(col - peak.x * cols) * peak.slope);
  }
  // A little roughness, so the slopes are not ruler-straight.
  return Math.max(0, height + Math.sin(col * 0.9 + seed) * 0.5 + Math.sin(col * 0.21 + seed) * 1.1);
}

function buildScene(cols: number, rows: number): Scene {
  const chars = new Array<string>(cols * rows).fill(" ");
  const layers = new Uint8Array(cols * rows);
  const put = (col: number, row: number, char: string, layer: number) => {
    if (col < 0 || col >= cols || row < 0 || row >= rows) return;
    chars[row * cols + col] = char;
    layers[row * cols + col] = layer;
  };

  const rinkTop = Math.round(rows * 0.76);
  const lights: number[] = [];

  // Two ridges, far first so the near one covers it.
  const ridges = [
    { peaks: FAR_PEAKS, base: Math.round(rows * 0.66), rock: 1, snow: 2, seed: 1.7, fill: (c: number, r: number) => (c + r * 2) % 5 === 0 ? "." : " " },
    { peaks: NEAR_PEAKS, base: rinkTop, rock: 3, snow: 4, seed: 4.1, fill: (c: number, r: number, lit: boolean) => lit ? ((c + r) % 4 === 0 ? "." : " ") : ((c + r) % 2 === 0 ? ":" : " ") },
  ];
  for (const { peaks, base, rock, snow, seed, fill } of ridges) {
    const tallest = Math.max(...peaks.map((peak) => peak.height)) * rows;
    const snowLine = base - tallest * 0.7;
    for (let col = 0; col < cols; col += 1) {
      const height = ridge(peaks, cols, rows, col, seed);
      if (height < 0.5) continue;
      const top = Math.round(base - height);
      const rise = ridge(peaks, cols, rows, col + 1, seed) - ridge(peaks, cols, rows, col - 1, seed);
      const peak = height >= ridge(peaks, cols, rows, col - 1, seed) && height >= ridge(peaks, cols, rows, col + 1, seed);
      const edge = peak && height > 3 ? "^" : rise > 0.4 ? "/" : rise < -0.4 ? "\\" : "_";
      put(col, top, edge, top < snowLine ? snow : rock);
      if (rock === 3 && col % LIGHT_SPACING === 0 && top >= 0 && top < rows) lights.push(top * cols + col);
      for (let row = top + 1; row < base; row += 1) {
        if (row < snowLine) put(col, row, (col + row) % 2 === 0 ? ":" : " ", snow);
        else put(col, row, fill(col, row, rise >= 0), rock);
      }
    }
  }

  // The rink in perspective: boards, ice, centre line, blue lines and the centre circle.
  const span = rows - rinkTop;
  const halfWidth = (row: number) => cols * (0.26 + 0.3 * ((row - rinkTop) / Math.max(1, span)));
  const center = cols / 2;
  for (let row = rinkTop; row < rows; row += 1) {
    const half = halfWidth(row);
    const left = Math.round(center - half);
    const right = Math.round(center + half);
    for (let col = left; col <= right; col += 1) {
      if (row === rinkTop) put(col, row, "_", 5);
      else if (col === left) put(col, row, "/", 5);
      else if (col === right) put(col, row, "\\", 5);
      else put(col, row, (col * 3 + row * 7) % 11 === 0 ? "." : " ", 5);
    }
    if (row > rinkTop) {
      put(Math.round(center), row, "|", 6);
      put(Math.round(center - half * 0.36), row, "!", 5);
      put(Math.round(center + half * 0.36), row, "!", 5);
    }
  }
  // Centre faceoff circle as a thin outline, flattened by the perspective.
  const circleRow = rinkTop + span * 0.5;
  const radiusX = halfWidth(circleRow) * 0.16;
  const radiusY = Math.max(1.5, span * 0.2);
  for (let angle = 0; angle < Math.PI * 2; angle += 0.02) {
    const sin = Math.sin(angle);
    const col = Math.round(center + Math.cos(angle) * radiusX);
    const row = Math.round(circleRow + sin * radiusY);
    put(col, row, Math.abs(sin) > 0.75 ? "-" : ".", 6);
  }
  put(Math.round(center), Math.round(circleRow), "o", 6);

  return { cols, rows, chars, layers, rinkTop, lights };
}

export default function AsciiDavos() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const christmas = useChristmas();
  const newYear = useNewYear();

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let scene: Scene | null = null;
    let flakes: { x: number; y: number; speed: number; char: string }[] = [];
    let frame = 0;
    let last = 0;
    let cellWidth = 7;
    // Where the puck was last drawn (px), and when it was last scored.
    const puck = { x: -1000, y: -1000 };
    let goalAt = 0;

    function resize() {
      if (!canvas || !context) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * ratio);
      canvas.height = Math.round(canvas.clientHeight * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.font = `${FONT_SIZE}px "JetBrains Mono", ui-monospace, monospace`;
      context.textBaseline = "top";
      cellWidth = context.measureText("M").width;
      const cols = Math.ceil(canvas.clientWidth / cellWidth);
      const rows = Math.ceil(canvas.clientHeight / LINE_HEIGHT);
      scene = buildScene(cols, rows);
      flakes = Array.from({ length: Math.round((cols * scene.rinkTop) / (christmas ? 32 : 70)) }, (_, index) => ({
        x: Math.random() * cols,
        y: Math.random() * scene!.rinkTop,
        speed: 1.2 + Math.random() * 2.4, // rows per second
        char: index % (christmas ? 3 : 5) === 0 ? "*" : ".",
      }));
    }

    function draw(time: number) {
      if (!canvas || !context || !scene) return;
      const { cols, rows, rinkTop } = scene;
      const chars = scene.chars.slice();
      const layers = scene.layers.slice();
      const seconds = time / 1000;
      const paint = (col: number, row: number, char: string, layer: number) => {
        if (col < 0 || col >= cols || row < 0 || row >= rows) return;
        const index = row * cols + col;
        // Only into the sky and over the far ridge, so the near mountains stay in front.
        if (layers[index] === 3 || layers[index] === 4) return;
        chars[index] = char;
        layers[index] = layer;
      };

      for (const flake of flakes) {
        const y = (flake.y + seconds * flake.speed) % rinkTop;
        const x = Math.round(flake.x + Math.sin(seconds * 0.6 + flake.x) * 1.5 + cols) % cols;
        const index = Math.floor(y) * cols + x;
        if (layers[index] === 0 || layers[index] === 1) { chars[index] = flake.char; layers[index] = 7; }
      }

      // Christmas lights: each one steps through red, green, gold and dark, out of step with its neighbours.
      if (christmas) {
        const step = Math.floor(seconds * 1.5);
        scene.lights.forEach((index, light) => {
          const phase = (light + step + (light % 3) * 2) % 4;
          if (phase === 3) return;
          chars[index] = "•";
          layers[index] = LIGHTS[phase];
        });
      }

      // Fireworks over Davos: each rocket rises from behind the near ridge, bursts into a ring that
      // droops a little as it falls, and fades from * to + to .
      if (newYear) {
        const launched = Math.floor(seconds / FIREWORK_EVERY);
        for (let k = launched; k >= launched - Math.ceil((RISE + BURST) / FIREWORK_EVERY); k -= 1) {
          const age = seconds - k * FIREWORK_EVERY;
          if (age < 0 || age > RISE + BURST) continue;
          const col = Math.round(cols * (0.1 + 0.8 * seeded(k, 1)));
          const peak = rows * (0.26 + 0.2 * seeded(k, 2));
          const layer = SPARKS[Math.floor(seeded(k, 3) * SPARKS.length)];
          if (age < RISE) {
            const base = rows * 0.62;
            const row = Math.round(base - (base - peak) * (1 - (1 - age / RISE) ** 2));
            paint(col, row, "|", layer);
            paint(col, row + 1, "'", 7);
            continue;
          }
          const t = (age - RISE) / BURST;
          const radius = (3 + 4 * seeded(k, 4)) * (1 - (1 - t) ** 2);
          const char = t < 0.35 ? "*" : t < 0.7 ? "+" : ".";
          // Cells are about twice as tall as wide, so the ring is stretched sideways to look round.
          for (let spark = 0; spark < 14; spark += 1) {
            const angle = (spark / 14) * Math.PI * 2;
            paint(Math.round(col + Math.cos(angle) * radius * 2), Math.round(peak + Math.sin(angle) * radius + t * t * 2), char, layer);
          }
        }
      }

      // The puck glides over the ice, leaving a short trail.
      const span = rows - rinkTop;
      for (let step = 6; step >= 0; step -= 1) {
        const t = seconds - step * 0.09;
        const u = Math.sin(t * 0.55) * 0.7;
        const v = 0.5 + Math.sin(t * 0.83 + 1) * 0.32;
        const row = Math.round(rinkTop + 1 + v * (span - 2));
        const half = cols * (0.26 + 0.3 * ((row - rinkTop) / Math.max(1, span)));
        const col = Math.round(cols / 2 + u * half);
        const index = row * cols + col;
        if (row < rows && col >= 0 && col < cols) {
          chars[index] = step === 0 ? "@" : step < 3 ? "o" : ".";
          layers[index] = step === 0 ? 8 : 7;
          if (step === 0) { puck.x = (col + 0.5) * cellWidth; puck.y = (row + 0.5) * LINE_HEIGHT; }
        }
      }

      // Goal: "GOAL!" in red on the ice while the goal light flashes (steady for reduced motion).
      const goalAge = goalAt ? (performance.now() - goalAt) / 1000 : Infinity;
      const scored = goalAge < GOAL_SECONDS;
      const lit = scored && (still || Math.floor(goalAge / 0.18) % 2 === 0);
      if (scored) {
        const wide = cols >= 70;
        const lines = GOAL_FONT[0].map((_, line) => GOAL_FONT.map((letter) => letter[line]).join(" "))
          .map((line) => (wide ? [...line].map((char) => char + char).join("") : line));
        const top = Math.min(rows - lines.length, rinkTop + Math.max(1, Math.round((span - lines.length) / 2)));
        const left = Math.round((cols - lines[0].length) / 2);
        lines.forEach((line, row) => [...line].forEach((char, col) => {
          if (char !== "#") return;
          const index = (top + row) * cols + left + col;
          if (left + col < 0 || left + col >= cols || top + row < 0) return;
          chars[index] = "#";
          layers[index] = lit ? 13 : 9;
        }));
      }

      context.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
      if (scored) {
        context.fillStyle = `rgba(255, 40, 40, ${(lit ? 0.14 : 0.05) * Math.min(1, (GOAL_SECONDS - goalAge) / 0.5)})`;
        context.fillRect(0, 0, canvas.clientWidth, canvas.clientHeight);
      }
      for (let layer = 1; layer < LAYERS.length; layer += 1) {
        context.fillStyle = LAYERS[layer];
        for (let row = 0; row < rows; row += 1) {
          let line = "";
          let used = false;
          for (let col = 0; col < cols; col += 1) {
            const index = row * cols + col;
            if (layers[index] === layer) { line += chars[index]; used = true; } else line += " ";
          }
          if (used) context.fillText(line, 0, row * LINE_HEIGHT);
        }
      }
    }

    function loop(time: number) {
      frame = requestAnimationFrame(loop);
      if (time - last < 1000 / FPS) return;
      last = time;
      draw(time);
    }

    function start() {
      resize();
      cancelAnimationFrame(frame);
      if (still) draw(8000);
      else frame = requestAnimationFrame(loop);
    }

    // The backdrop takes no pointer events (the page sits on top), so taps are checked against the
    // puck's last position on the window. Taps on the card or on any control never count.
    function shoot(event: PointerEvent) {
      if (!canvas || performance.now() - goalAt < GOAL_SECONDS * 1000) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("a, button, input, textarea, select, label, dialog, .onboarding-card")) return;
      const rect = canvas.getBoundingClientRect();
      if (Math.abs(event.clientX - rect.left - puck.x) > GOAL_HIT_X || Math.abs(event.clientY - rect.top - puck.y) > GOAL_HIT_Y) return;
      goalAt = performance.now();
      if (still) { draw(8000); window.setTimeout(() => draw(8000), GOAL_SECONDS * 1000); }
    }

    // The mono font may arrive after the first paint; measure the cells again once it has.
    void document.fonts?.ready.then(start);
    start();
    window.addEventListener("resize", start);
    window.addEventListener("pointerdown", shoot);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", start);
      window.removeEventListener("pointerdown", shoot);
    };
  }, [christmas, newYear]);

  return <div className="auth-backdrop" aria-hidden="true"><canvas ref={canvasRef} className="ascii-scene" /></div>;
}
