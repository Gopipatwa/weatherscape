import { clamp, hex, mix, rgb, smooth, type RGB } from '../core/util';
import type { Frame } from '../render/types';
import { drawGlow, glows } from '../render/sprites';

export const TAU = Math.PI * 2;
export const SNOW: RGB = [240, 246, 253];

export interface Win { x: number; y: number; w: number; h: number; th: number; tv: boolean }
export interface Bld {
  x: number; y: number; w: number; h: number; // y = ground line
  wall: string | RGB; roof: string | RGB; kind: 'house' | 'flat' | 'barn' | 'tower';
  wins: Win[]; chimney?: { x: number; y: number };
}

/** Rolling hill silhouette filled down to the bottom of the canvas. */
export function hills(g: CanvasRenderingContext2D, f: Frame, y0: number, amp: number, cycles: number, ph: number, col: string | RGB): void {
  const fr = (cycles * TAU) / f.w;
  g.fillStyle = f.shade(col);
  g.beginPath();
  g.moveTo(0, f.h);
  for (let x = 0; x <= f.w + 14; x += 14) {
    g.lineTo(x, y0 + Math.sin(x * fr + ph) * amp + Math.sin(x * fr * 2.3 + ph * 1.7) * amp * 0.42);
  }
  g.lineTo(f.w, f.h);
  g.closePath();
  g.fill();
}

export function hillY(f: Frame, x: number, y0: number, amp: number, cycles: number, ph: number): number {
  const fr = (cycles * TAU) / f.w;
  return y0 + Math.sin(x * fr + ph) * amp + Math.sin(x * fr * 2.3 + ph * 1.7) * amp * 0.42;
}

export function rect(g: CanvasRenderingContext2D, f: Frame, col: string | RGB, x: number, y: number, w: number, h: number): void {
  g.fillStyle = f.shade(col);
  g.fillRect(x, y, w, h);
}

export function circle(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
}

// ---- trees ----------------------------------------------------------------
export function pine(g: CanvasRenderingContext2D, f: Frame, x: number, y: number, h: number, ph: number): void {
  const wd = f.world;
  const s = f.ex.wind ? f.sway(ph) : 0;
  g.fillStyle = f.shade('#4b3426');
  g.fillRect(x - h * 0.03, y - h * 0.16, h * 0.06, h * 0.16);
  const tiers = [[0.12, 0.52, 0.42], [0.36, 0.76, 0.34], [0.6, 1, 0.25]];
  for (let i = 0; i < 3; i++) {
    const [b, t, wid] = tiers[i];
    const tip = x + s * h * t * 0.9;
    g.fillStyle = f.shade(wd.col.pine);
    g.beginPath();
    g.moveTo(tip, y - h * t);
    g.lineTo(x - h * wid * 0.5 + s * h * b * 0.4, y - h * b);
    g.lineTo(x + h * wid * 0.5 + s * h * b * 0.4, y - h * b);
    g.fill();
    if (wd.snow > 0.15) {
      g.fillStyle = f.shade(SNOW);
      g.globalAlpha = Math.min(1, wd.snow);
      g.beginPath();
      g.moveTo(tip, y - h * t);
      g.lineTo(tip - h * wid * 0.2, y - h * (t - (t - b) * 0.42));
      g.lineTo(tip + h * wid * 0.2, y - h * (t - (t - b) * 0.42));
      g.fill();
      g.globalAlpha = 1;
    }
  }
}

export function roundTree(g: CanvasRenderingContext2D, f: Frame, x: number, y: number, h: number, ph: number): void {
  const wd = f.world;
  const pal = wd.pal;
  const s = f.ex.wind ? f.sway(ph) : 0;
  const v = ((x * 0.0137 + ph) % 1 + 1) % 1;
  const trunkW = h * 0.09;
  g.fillStyle = f.shade(wd.col.trunk);
  g.beginPath();
  g.moveTo(x - trunkW, y);
  g.lineTo(x - trunkW * 0.55, y - h * 0.55);
  g.lineTo(x + trunkW * 0.55, y - h * 0.55);
  g.lineTo(x + trunkW, y);
  g.fill();
  const cx = x + s * h * 0.9;
  const cy = y - h * 0.68;
  const r = h * 0.3;
  if (pal.leafAmt < 0.35) {
    // bare winter branches
    g.strokeStyle = f.shade(wd.snow > 0.3 ? mix(wd.col.trunk, SNOW, 0.35) : wd.col.trunk);
    g.lineWidth = Math.max(1, h * 0.03);
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i - 2.5) * 0.45;
      g.moveTo(x, y - h * 0.5);
      g.lineTo(cx + Math.cos(a) * r * 1.2, cy + Math.sin(a) * r * 1.15);
    }
    g.stroke();
    return;
  }
  const base = pal.blossom > 0.1 ? wd.col.leaf : mix(wd.col.leaf, wd.col.leaf2, v * 0.85);
  g.globalAlpha = Math.min(1, (pal.leafAmt - 0.3) * 1.6);
  g.fillStyle = f.shade(mix(base, [0, 0, 0], 0.18));
  circle(g, cx - r * 0.55, cy + r * 0.2, r * 0.78);
  circle(g, cx + r * 0.55, cy + r * 0.2, r * 0.78);
  g.fillStyle = f.shade(base);
  circle(g, cx, cy - r * 0.12, r);
  g.fillStyle = f.shade(mix(base, [255, 255, 255], 0.12));
  circle(g, cx - r * 0.25, cy - r * 0.4, r * 0.55);
  if (pal.blossom > 0.1 && v > 0.3) {
    g.globalAlpha = Math.min(1, pal.blossom * 0.9);
    g.fillStyle = f.shade(wd.col.leaf2);
    for (let i = 0; i < 6; i++) {
      circle(g, cx + Math.cos(i * 1.9 + v * 9) * r * 0.7, cy + Math.sin(i * 2.3 + v * 5) * r * 0.55, r * 0.22);
    }
  }
  g.globalAlpha = 1;
}

export function palm(g: CanvasRenderingContext2D, f: Frame, x: number, y: number, h: number, ph: number): void {
  const s = f.ex.wind ? f.sway(ph, 0.04) * 2.2 : 0;
  const lean = h * 0.12 + s * h;
  g.strokeStyle = f.shade('#7a5a3c');
  g.lineWidth = h * 0.07;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x, y);
  g.quadraticCurveTo(x + lean * 0.2, y - h * 0.5, x + lean, y - h);
  g.stroke();
  const tx = x + lean, ty = y - h;
  g.strokeStyle = f.shade('#2f8f4a');
  g.lineWidth = h * 0.05;
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI * 0.95 + (i / 6) * Math.PI * 0.9 + s * 2;
    const len = h * 0.5;
    g.beginPath();
    g.moveTo(tx, ty);
    g.quadraticCurveTo(tx + Math.cos(a) * len * 0.6, ty + Math.sin(a) * len * 0.6 - h * 0.15, tx + Math.cos(a) * len, ty + Math.sin(a) * len * 0.7 + h * 0.12);
    g.stroke();
  }
  g.fillStyle = f.shade('#5b3b22');
  circle(g, tx - 2, ty + h * 0.04, h * 0.035);
  circle(g, tx + 3, ty + h * 0.05, h * 0.035);
}

export function cactus(g: CanvasRenderingContext2D, f: Frame, x: number, y: number, h: number): void {
  g.fillStyle = f.shade('#4f8a4a');
  const w = h * 0.2;
  g.beginPath();
  g.roundRect(x - w / 2, y - h, w, h, w / 2);
  g.fill();
  g.beginPath();
  g.roundRect(x - w * 1.9, y - h * 0.62, w * 0.7, h * 0.34, w * 0.35);
  g.roundRect(x - w * 1.9, y - h * 0.45, w * 1.6, w * 0.65, w * 0.3);
  g.fill();
  g.beginPath();
  g.roundRect(x + w * 1.2, y - h * 0.78, w * 0.7, h * 0.36, w * 0.35);
  g.roundRect(x + w * 0.2, y - h * 0.55, w * 1.7, w * 0.65, w * 0.3);
  g.fill();
}

// ---- buildings ---------------------------------------------------------------
export function makeWindows(r: () => number, x: number, y: number, w: number, h: number, cols: number, rows: number, ww: number, wh: number): Win[] {
  const out: Win[] = [];
  const gx = w / cols, gy = h / rows;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      if (r() < 0.07) continue;
      out.push({ x: x + gx * i + (gx - ww) / 2, y: y + gy * j + (gy - wh) / 2, w: ww, h: wh, th: 0.12 + r() * 0.8, tv: r() < 0.12 });
    }
  }
  return out;
}

export function drawBld(g: CanvasRenderingContext2D, f: Frame, b: Bld): void {
  const snow = f.world.snow;
  g.fillStyle = f.shade(b.wall);
  g.fillRect(b.x, b.y - b.h, b.w, b.h);
  const roofBase = typeof b.roof === 'string' ? hex(b.roof) : b.roof;
  const roofCol = snow > 0.1 ? mix(roofBase, SNOW, snow * 0.92) : roofBase;
  if (b.kind === 'house' || b.kind === 'barn') {
    const ov = b.w * 0.08;
    const ph = b.kind === 'barn' ? b.w * 0.42 : b.w * 0.45;
    g.fillStyle = f.shade(roofCol);
    g.beginPath();
    if (b.kind === 'barn') {
      // gambrel roof
      g.moveTo(b.x - ov, b.y - b.h);
      g.lineTo(b.x + b.w * 0.14, b.y - b.h - ph * 0.7);
      g.lineTo(b.x + b.w / 2, b.y - b.h - ph);
      g.lineTo(b.x + b.w * 0.86, b.y - b.h - ph * 0.7);
      g.lineTo(b.x + b.w + ov, b.y - b.h);
    } else {
      g.moveTo(b.x - ov, b.y - b.h);
      g.lineTo(b.x + b.w / 2, b.y - b.h - ph);
      g.lineTo(b.x + b.w + ov, b.y - b.h);
    }
    g.fill();
    // wall shading under eaves
    g.fillStyle = 'rgba(0,0,0,0.12)';
    g.fillRect(b.x, b.y - b.h, b.w, b.h * 0.06);
    if (b.chimney) {
      g.fillStyle = f.shade('#7a5646');
      g.fillRect(b.chimney.x - b.w * 0.05, b.chimney.y, b.w * 0.1, b.y - b.h - b.chimney.y + ph * 0.3);
    }
  } else {
    g.fillStyle = f.shade(roofCol);
    g.fillRect(b.x - 1, b.y - b.h - 2, b.w + 2, 3);
  }
  // dark glass (lit separately at night)
  g.fillStyle = f.shade('#8db4d3');
  for (const w of b.wins) g.fillRect(w.x, w.y, w.w, w.h);
  if (b.kind === 'house' || b.kind === 'barn') {
    g.fillStyle = f.shade('#5b3a2a');
    const dw = b.w * 0.16;
    g.fillRect(b.x + b.w / 2 - dw / 2, b.y - b.h * 0.42, dw, b.h * 0.42);
  }
}

/**
 * How bright a window is right now (0..1). Lights come on at dusk one by one, then people go to
 * bed: by midnight most windows are dark and only a few dim night-lights stay on until morning.
 */
export function windowLevel(f: Frame, w: Win, sleepMax = 1): number {
  const lamp = f.world.lamp;
  if (lamp < w.th) return 0;
  const a = Math.min(1, (lamp - w.th) * 8);
  const h = f.world.localHour;
  const bed = h >= 22 ? (h - 22) / 2 : h < 5.5 ? 1 : h < 6.5 ? 1 - (h - 5.5) : 0;
  if (bed <= 0) return a;
  const s = bed * sleepMax;
  const id = (w.x * 0.137 + w.y * 0.291) % 1;
  if (id >= s) return a; // this household is still up
  return id < 0.12 && s > 0.55 ? a * 0.4 : 0; // night-light, otherwise dark
}

/** Light up windows from dusk. Each window has its own switch-on threshold, so they come on one by one. */
export function lightWindows(g: CanvasRenderingContext2D, f: Frame, wins: Win[]): void {
  const lamp = f.world.lamp;
  if (lamp < 0.05) return;
  for (const w of wins) {
    const a = windowLevel(f, w);
    if (a <= 0.01) continue;
    const flick = w.tv && a > 0.6 ? 0.75 + 0.25 * Math.sin(f.t * 7 + w.x) : 1;
    g.globalAlpha = a * flick;
    g.fillStyle = w.tv ? '#8fc0ff' : '#ffd37a';
    g.fillRect(w.x, w.y, w.w, w.h);
  }
  g.globalAlpha = 1;
}

export function glowAt(g: CanvasRenderingContext2D, f: Frame, x: number, y: number, r: number, a: number): void {
  g.globalCompositeOperation = 'lighter';
  drawGlow(g, glows().warm, x, y, r, a * f.world.lamp);
  g.globalCompositeOperation = 'source-over';
}

export function lampPost(g: CanvasRenderingContext2D, f: Frame, x: number, y: number, h: number): void {
  g.fillStyle = f.shade('#3b4048');
  g.fillRect(x - h * 0.02, y - h, h * 0.04, h);
  g.fillRect(x - h * 0.06, y - h - h * 0.04, h * 0.12, h * 0.06);
}

// ---- wind machines -------------------------------------------------------------------
export function windmill(g: CanvasRenderingContext2D, f: Frame, x: number, y: number, h: number, body = '#d9cdb8'): void {
  const wd = f.world;
  g.fillStyle = f.shade(body);
  g.beginPath();
  g.moveTo(x - h * 0.2, y);
  g.lineTo(x - h * 0.11, y - h);
  g.lineTo(x + h * 0.11, y - h);
  g.lineTo(x + h * 0.2, y);
  g.fill();
  g.fillStyle = f.shade('#8a4b3a');
  g.beginPath();
  g.moveTo(x - h * 0.15, y - h);
  g.lineTo(x, y - h * 1.15);
  g.lineTo(x + h * 0.15, y - h);
  g.fill();
  g.fillStyle = f.shade('#5b3a2a');
  g.fillRect(x - h * 0.05, y - h * 0.2, h * 0.1, h * 0.2);
  const hx = x, hy = y - h * 0.92;
  const rot = f.ex.wind ? wd.fan : 0.5;
  const L = h * 0.85;
  for (let i = 0; i < 4; i++) {
    const a = rot + (i * Math.PI) / 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    g.strokeStyle = f.shade('#5b3a2a');
    g.lineWidth = Math.max(1.5, h * 0.025);
    g.beginPath();
    g.moveTo(hx, hy);
    g.lineTo(hx + ca * L, hy + sa * L);
    g.stroke();
    // sail
    g.fillStyle = f.shade('#f2eadb');
    const nx = -sa, ny = ca;
    g.beginPath();
    g.moveTo(hx + ca * L * 0.25, hy + sa * L * 0.25);
    g.lineTo(hx + ca * L, hy + sa * L);
    g.lineTo(hx + ca * L + nx * h * 0.17, hy + sa * L + ny * h * 0.17);
    g.lineTo(hx + ca * L * 0.25 + nx * h * 0.17, hy + sa * L * 0.25 + ny * h * 0.17);
    g.fill();
  }
  g.fillStyle = f.shade('#3b2a20');
  circle(g, hx, hy, h * 0.045);
}

export function turbine(g: CanvasRenderingContext2D, f: Frame, x: number, y: number, h: number, speed = 0.5, ph = 0): void {
  g.fillStyle = f.shade('#e8ecef');
  g.beginPath();
  g.moveTo(x - h * 0.03, y);
  g.lineTo(x - h * 0.012, y - h);
  g.lineTo(x + h * 0.012, y - h);
  g.lineTo(x + h * 0.03, y);
  g.fill();
  const rot = (f.ex.wind ? f.world.fan * speed : 0) + ph;
  g.strokeStyle = f.shade('#f4f6f8');
  g.lineWidth = Math.max(1.2, h * 0.025);
  g.lineCap = 'round';
  g.beginPath();
  for (let i = 0; i < 3; i++) {
    const a = rot + (i * TAU) / 3;
    g.moveTo(x, y - h);
    g.lineTo(x + Math.cos(a) * h * 0.5, y - h + Math.sin(a) * h * 0.5);
  }
  g.stroke();
  g.fillStyle = f.shade('#d7dce0');
  circle(g, x, y - h, h * 0.03);
}

export function flag(g: CanvasRenderingContext2D, f: Frame, x: number, y: number, poleH: number, col: string): void {
  g.strokeStyle = f.shade('#555a62');
  g.lineWidth = Math.max(1, poleH * 0.05);
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x, y - poleH);
  g.stroke();
  const dir = f.world.windX >= 0 ? 1 : -1;
  const wind = clamp(f.world.wind / 35, 0.06, 1.2);
  const fw = poleH * 0.5, fh = poleH * 0.3;
  g.fillStyle = f.shade(col);
  g.beginPath();
  const n = 8;
  const wave = (i: number) => Math.sin(i * 0.9 - f.t * (3 + wind * 7)) * fh * 0.25 * wind * (i / n);
  const droop = (1 - wind) * fh * 0.6;
  g.moveTo(x, y - poleH);
  for (let i = 1; i <= n; i++) g.lineTo(x + dir * (i / n) * fw * (0.5 + wind * 0.5), y - poleH + wave(i) + (i / n) * droop);
  for (let i = n; i >= 1; i--) g.lineTo(x + dir * (i / n) * fw * (0.5 + wind * 0.5), y - poleH + fh + wave(i) + (i / n) * droop);
  g.lineTo(x, y - poleH + fh);
  g.fill();
}

// ---- living things ---------------------------------------------------------------------
export function person(g: CanvasRenderingContext2D, f: Frame, x: number, y: number, s: number, ph: number, col: string, dir = 1): void {
  const sw = Math.sin(ph) * s * 0.17;
  g.lineCap = 'round';
  g.strokeStyle = f.shade('#3b3f4a');
  g.lineWidth = s * 0.1;
  g.beginPath();
  g.moveTo(x, y - s * 0.44);
  g.lineTo(x + sw * dir, y);
  g.moveTo(x, y - s * 0.44);
  g.lineTo(x - sw * dir, y);
  g.stroke();
  g.strokeStyle = f.shade(col);
  g.lineWidth = s * 0.2;
  g.beginPath();
  g.moveTo(x, y - s * 0.44);
  g.lineTo(x, y - s * 0.78);
  g.stroke();
  g.lineWidth = s * 0.07;
  g.beginPath();
  g.moveTo(x, y - s * 0.74);
  g.lineTo(x - sw * dir * 0.8, y - s * 0.5);
  g.moveTo(x, y - s * 0.74);
  g.lineTo(x + sw * dir * 0.8, y - s * 0.5);
  g.stroke();
  g.fillStyle = f.shade('#e5b894');
  circle(g, x, y - s * 0.9, s * 0.11);
}

export function car(g: CanvasRenderingContext2D, f: Frame, x: number, y: number, len: number, col: string, dir: number): void {
  const h = len * 0.26;
  g.fillStyle = f.shade(col);
  g.beginPath();
  g.roundRect(x - len / 2, y - h * 1.3, len, h, h * 0.3);
  g.fill();
  g.beginPath();
  g.moveTo(x - len * 0.28, y - h * 1.3);
  g.lineTo(x - len * 0.16, y - h * 2.15);
  g.lineTo(x + len * 0.14, y - h * 2.15);
  g.lineTo(x + len * 0.3, y - h * 1.3);
  g.fill();
  g.fillStyle = f.shade('#a9c8de');
  g.beginPath();
  g.moveTo(x - len * 0.2, y - h * 1.35);
  g.lineTo(x - len * 0.12, y - h * 2.0);
  g.lineTo(x + len * 0.1, y - h * 2.0);
  g.lineTo(x + len * 0.23, y - h * 1.35);
  g.fill();
  g.fillStyle = f.shade('#1c1f26');
  circle(g, x - len * 0.28, y - h * 0.3, h * 0.42);
  circle(g, x + len * 0.28, y - h * 0.3, h * 0.42);
  void dir;
}

export function carLights(g: CanvasRenderingContext2D, f: Frame, x: number, y: number, len: number, dir: number): void {
  const lamp = f.world.lamp;
  if (lamp < 0.2) return;
  const h = len * 0.26;
  const hx = x + dir * len * 0.5;
  g.globalCompositeOperation = 'lighter';
  drawGlow(g, glows().warm, hx + dir * len * 0.35, y - h * 0.8, len * 0.8, lamp * 0.8);
  drawGlow(g, glows().red, x - dir * len * 0.5, y - h * 0.9, len * 0.28, lamp * 0.9);
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#fff4c8';
  g.globalAlpha = lamp;
  g.fillRect(hx - (dir < 0 ? h * 0.3 : 0), y - h * 1.0, h * 0.3, h * 0.28);
  g.globalAlpha = 1;
}

export function cow(g: CanvasRenderingContext2D, f: Frame, x: number, y: number, s: number, dir: number, ph: number, spot = true): void {
  const body = f.shade('#f6f1e8');
  g.fillStyle = body;
  g.beginPath();
  g.roundRect(x - s * 0.5, y - s * 0.62, s, s * 0.38, s * 0.14);
  g.fill();
  if (spot) {
    g.fillStyle = f.shade('#3a3532');
    g.beginPath();
    g.ellipse(x - s * 0.1, y - s * 0.46, s * 0.14, s * 0.1, 0, 0, TAU);
    g.ellipse(x + s * 0.22, y - s * 0.5, s * 0.1, s * 0.07, 0, 0, TAU);
    g.fill();
  }
  const hx = x + dir * s * 0.55;
  const bob = Math.sin(ph) * s * 0.03;
  g.fillStyle = body;
  g.beginPath();
  g.roundRect(hx - s * 0.13, y - s * 0.62 + bob + s * 0.04, s * 0.26, s * 0.24, s * 0.08);
  g.fill();
  g.fillStyle = f.shade('#4a3a35');
  g.fillRect(x - s * 0.4, y - s * 0.26, s * 0.08, s * 0.26 + Math.max(0, Math.sin(ph)) * s * 0.02);
  g.fillRect(x - s * 0.18, y - s * 0.26, s * 0.08, s * 0.26);
  g.fillRect(x + s * 0.1, y - s * 0.26, s * 0.08, s * 0.26);
  g.fillRect(x + s * 0.32, y - s * 0.26, s * 0.08, s * 0.26 + Math.max(0, -Math.sin(ph)) * s * 0.02);
}

export function sheen(f: Frame): number {
  // how reflective wet ground is
  return smooth(0.05, 0.6, f.world.wet);
}

export function skyReflect(f: Frame, k = 0.7): string {
  const wd = f.world;
  return rgb(mix(wd.skyHor, wd.skyMid, 0.4 * k));
}

// ---- shared surface helpers --------------------------------------------------------------
/** Base colour tinted by snow cover and darkened when wet. */
export function surf(f: Frame, c: string | RGB, snowK = 0.9): RGB {
  const v = typeof c === 'string' ? hex(c) : c;
  const wd = f.world;
  const m = mix(v, SNOW, wd.snow * snowK);
  const d = 1 - wd.wet * 0.18;
  return [m[0] * d, m[1] * d, m[2] * d];
}

/** Atmospheric perspective: blend a colour towards the horizon colour. */
export function haze(f: Frame, c: string | RGB, k: number): RGB {
  return mix(typeof c === 'string' ? hex(c) : c, f.world.skyHor, k);
}

/** Sun / moon reflection path on water. */
export function glitter(g: CanvasRenderingContext2D, f: Frame, y0: number, y1: number, spread = 0.12): void {
  const wd = f.world;
  const sunA = smooth(-1, 6, wd.sunAlt) * (1 - wd.cloud * 0.85);
  const moonA = smooth(0, 10, wd.moonAlt) * wd.night * wd.moonFraction * (1 - wd.cloud * 0.85) * 0.7;
  const sun = sunA >= moonA;
  const a = Math.max(sunA, moonA);
  if (a < 0.03) return;
  const cx = (sun ? wd.sunX : wd.moonX) * f.w;
  g.fillStyle = sun ? '#fff2c4' : '#dfe8ff';
  const rows = 22;
  for (let i = 0; i < rows; i++) {
    const t = i / rows;
    const y = y0 + (y1 - y0) * Math.pow(t, 1.3);
    const half = f.w * spread * (0.12 + t);
    for (let k = 0; k < 3; k++) {
      const ph = f.t * (0.9 + k * 0.4) + i * 1.7 + k * 3.1;
      const x = cx + Math.sin(ph) * half * (0.6 + 0.4 * Math.sin(ph * 0.37 + k));
      g.globalAlpha = a * (0.25 + 0.5 * Math.max(0, Math.sin(ph * 1.9))) * (1 - t * 0.35);
      g.fillRect(x - f.u * (0.8 + t * 2.2), y, f.u * (1.6 + t * 4.4), Math.max(1, f.u * 0.18));
    }
  }
  g.globalAlpha = 1;
}
