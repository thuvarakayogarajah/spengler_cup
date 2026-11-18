import { useEffect, useRef } from "react";

// Davos in ASCII behind the onboarding and login cards: two Alpine ridges with snowy peaks (as in
// the Fan Quest logo), snow falling, and the ice rink of the Spengler Cup with a puck gliding
// across it. The landscape is built once per size; only the snow and the puck move.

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
] as const;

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

type Scene = { cols: number; rows: number; chars: string[]; layers: Uint8Array; rinkTop: number };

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

  return { cols, rows, chars, layers, rinkTop };
}

export default function AsciiDavos() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let scene: Scene | null = null;
    let flakes: { x: number; y: number; speed: number; char: string }[] = [];
    let frame = 0;
    let last = 0;

    function resize() {
      if (!canvas || !context) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * ratio);
      canvas.height = Math.round(canvas.clientHeight * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.font = `${FONT_SIZE}px "JetBrains Mono", ui-monospace, monospace`;
      context.textBaseline = "top";
      const cellWidth = context.measureText("M").width;
      const cols = Math.ceil(canvas.clientWidth / cellWidth);
      const rows = Math.ceil(canvas.clientHeight / LINE_HEIGHT);
      scene = buildScene(cols, rows);
      flakes = Array.from({ length: Math.round((cols * scene.rinkTop) / 70) }, (_, index) => ({
        x: Math.random() * cols,
        y: Math.random() * scene!.rinkTop,
        speed: 1.2 + Math.random() * 2.4, // rows per second
        char: index % 5 === 0 ? "*" : ".",
      }));
    }

    function draw(time: number) {
      if (!canvas || !context || !scene) return;
      const { cols, rows, rinkTop } = scene;
      const chars = scene.chars.slice();
      const layers = scene.layers.slice();
      const seconds = time / 1000;

      for (const flake of flakes) {
        const y = (flake.y + seconds * flake.speed) % rinkTop;
        const x = Math.round(flake.x + Math.sin(seconds * 0.6 + flake.x) * 1.5 + cols) % cols;
        const index = Math.floor(y) * cols + x;
        if (layers[index] === 0 || layers[index] === 1) { chars[index] = flake.char; layers[index] = 7; }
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
        }
      }

      context.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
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

    // The mono font may arrive after the first paint; measure the cells again once it has.
    void document.fonts?.ready.then(start);
    start();
    window.addEventListener("resize", start);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", start);
    };
  }, []);

  return <div className="auth-backdrop" aria-hidden="true"><canvas ref={canvasRef} className="ascii-scene" /></div>;
}
