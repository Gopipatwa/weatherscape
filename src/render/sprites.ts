/** Tiny pre-rendered sprites, built once. Drawing a sprite is far cheaper than a fresh gradient. */
function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function glow(r: number, g: number, b: number, size = 128, hard = 0.0): HTMLCanvasElement {
  const [c, x] = makeCanvas(size, size);
  const gr = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, `rgba(${r},${g},${b},1)`);
  gr.addColorStop(hard, `rgba(${r},${g},${b},${0.7 - hard * 0.4})`);
  gr.addColorStop(0.4, `rgba(${r},${g},${b},0.22)`);
  gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = gr;
  x.fillRect(0, 0, size, size);
  return c;
}

let cache: { warm: HTMLCanvasElement; sun: HTMLCanvasElement; moon: HTMLCanvasElement; white: HTMLCanvasElement; red: HTMLCanvasElement } | null = null;

export function glows() {
  if (!cache) {
    cache = {
      warm: glow(255, 200, 110),
      sun: glow(255, 226, 150, 256, 0.08),
      moon: glow(190, 210, 255, 256, 0.05),
      white: glow(255, 255, 255),
      red: glow(255, 70, 60, 64),
    };
  }
  return cache;
}

/** Draw a glow sprite centred on x,y with radius r. */
export function drawGlow(g: CanvasRenderingContext2D, s: HTMLCanvasElement, x: number, y: number, r: number, alpha: number): void {
  if (alpha <= 0.003) return;
  g.globalAlpha = alpha > 1 ? 1 : alpha;
  g.drawImage(s, x - r, y - r, r * 2, r * 2);
  g.globalAlpha = 1;
}

export { makeCanvas };
