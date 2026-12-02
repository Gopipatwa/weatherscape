import type { Frame } from './types';
import { drawGlow, glows } from './sprites';

const MAX_SPARK = 520;
const MAX_ROCKET = 8;
const TAU = Math.PI * 2;
const PALETTE = ['#ff5a5f', '#ffd23f', '#5ad1ff', '#9dff6b', '#d68cff', '#ffffff', '#ff9a3c'];

/**
 * Night-time fireworks. Pooled rockets + sparks, drawn additively. A show starts on its own on
 * dark, calm evenings (and nearly continuously around New Year), or on demand via launchShow().
 */
export class Fireworks {
  // rockets
  private rx = new Float32Array(MAX_ROCKET);
  private ry = new Float32Array(MAX_ROCKET);
  private rvy = new Float32Array(MAX_ROCKET);
  private rty = new Float32Array(MAX_ROCKET);
  private rc = new Int8Array(MAX_ROCKET).fill(-1);
  private rkind = new Uint8Array(MAX_ROCKET);
  // sparks
  private sx = new Float32Array(MAX_SPARK);
  private sy = new Float32Array(MAX_SPARK);
  private svx = new Float32Array(MAX_SPARK);
  private svy = new Float32Array(MAX_SPARK);
  private sl = new Float32Array(MAX_SPARK); // remaining life
  private sml = new Float32Array(MAX_SPARK).fill(1);
  private sc = new Int8Array(MAX_SPARK).fill(-1);
  private sg = new Float32Array(MAX_SPARK); // gravity
  // flashes
  private fxs: { x: number; y: number; a: number; c: number }[] = [];
  private queue = 0; // rockets still to launch in the current show
  private gap = 0;
  private nextShow = 25;
  private cursor = 0;

  /** Start a show of n rockets right now. */
  launchShow(n = 9): void {
    this.queue += n;
  }

  get active(): boolean {
    return this.queue > 0 || this.fxs.length > 0 || this.sc.some((c) => c >= 0);
  }

  draw(g: CanvasRenderingContext2D, f: Frame): void {
    if (!f.ex.fireworks) return;
    const wd = f.world;
    const dt = f.dt;

    // ---- automatic shows ---------------------------------------------------
    const dark = wd.night > 0.85;
    const calm = wd.precip < 0.2 && wd.wind < 38 && wd.storm < 0.3;
    const newYear = wd.localMD === 1231 ? wd.localHour >= 21.5 : wd.localMD === 101 ? wd.localHour < 1.5 : false;
    const evening = wd.localHour >= 19 || wd.localHour < 0.5;
    if (dark && calm && f.ex.extras) {
      this.nextShow -= dt;
      if (this.nextShow <= 0) {
        this.nextShow = newYear ? 6 + Math.random() * 6 : 70 + Math.random() * 110;
        if (newYear || evening) this.launchShow(newYear ? 6 : 4 + Math.floor(Math.random() * 6));
      }
    }

    // ---- launch queue -------------------------------------------------------
    if (this.queue > 0) {
      this.gap -= dt;
      if (this.gap <= 0) {
        this.gap = 0.35 + Math.random() * 0.8;
        this.queue--;
        this.launch(f);
      }
    }
    if (!this.active) return;

    g.save();
    g.globalCompositeOperation = 'lighter';
    const u = f.u;

    // ---- rockets -------------------------------------------------------------
    g.fillStyle = '#ffd9a0';
    for (let i = 0; i < MAX_ROCKET; i++) {
      if (this.rc[i] < 0) continue;
      this.ry[i] += this.rvy[i] * dt;
      this.rvy[i] *= 1 - dt * 0.55;
      g.globalAlpha = 0.9;
      g.fillRect(this.rx[i] - 1, this.ry[i], 2, u * 1.2);
      g.globalAlpha = 0.35;
      g.fillRect(this.rx[i] - 0.5, this.ry[i] + u * 1.2, 1, u * 2.4);
      if (this.ry[i] <= this.rty[i]) {
        this.burst(i, f);
        this.rc[i] = -1;
      }
    }

    // ---- sparks ----------------------------------------------------------------
    const k = u / 10.8;
    for (let c = 0; c < PALETTE.length; c++) {
      g.fillStyle = PALETTE[c];
      for (let i = 0; i < MAX_SPARK; i++) {
        if (this.sc[i] !== c) continue;
        this.sl[i] -= dt;
        if (this.sl[i] <= 0) { this.sc[i] = -1; continue; }
        this.svy[i] += this.sg[i] * k * dt;
        const drag = 1 - dt * 1.4;
        this.svx[i] *= drag;
        this.svy[i] *= drag;
        this.sx[i] += (this.svx[i] + wd.windX * wd.wind * 0.5) * dt;
        this.sy[i] += this.svy[i] * dt;
        const a = this.sl[i] / this.sml[i];
        g.globalAlpha = a * a * (0.6 + 0.4 * Math.sin(f.t * 40 + i));
        const s = (1.8 + a * 2.4) * Math.max(1, k * 1.1);
        g.fillRect(this.sx[i], this.sy[i], s, s);
      }
    }

    // ---- flashes ----------------------------------------------------------------
    const gl = glows();
    for (let i = this.fxs.length - 1; i >= 0; i--) {
      const fl = this.fxs[i];
      fl.a -= dt * 1.6;
      if (fl.a <= 0) { this.fxs.splice(i, 1); continue; }
      drawGlow(g, gl.white, fl.x, fl.y, u * 22 * (1.2 - fl.a * 0.3), fl.a * 0.35);
    }
    g.restore();
  }

  private launch(f: Frame): void {
    for (let i = 0; i < MAX_ROCKET; i++) {
      if (this.rc[i] >= 0) continue;
      this.rx[i] = f.w * (0.12 + Math.random() * 0.76);
      this.ry[i] = f.horizon + f.u * 2;
      this.rvy[i] = -(f.horizon * (1.1 + Math.random() * 0.5));
      this.rty[i] = f.horizon * (0.16 + Math.random() * 0.4);
      this.rc[i] = Math.floor(Math.random() * PALETTE.length);
      this.rkind[i] = Math.floor(Math.random() * 3);
      return;
    }
  }

  private burst(i: number, f: Frame): void {
    const x = this.rx[i], y = this.ry[i];
    const kind = this.rkind[i];
    const base = this.rc[i];
    const n = kind === 2 ? 70 : 90;
    const power = f.u * (kind === 1 ? 17 : 14);
    this.fxs.push({ x, y, a: 1, c: base });
    for (let j = 0; j < n; j++) {
      const slot = this.nextSlot();
      const a = (j / n) * TAU + Math.random() * 0.05;
      // ring: fixed radius; peony: random radius; willow: slow, heavy trails
      const sp = kind === 1 ? power : power * (0.3 + Math.random() * 0.7);
      this.sx[slot] = x;
      this.sy[slot] = y;
      this.svx[slot] = Math.cos(a) * sp * 1.9;
      this.svy[slot] = Math.sin(a) * sp * 1.9;
      this.sml[slot] = this.sl[slot] = kind === 2 ? 2.2 + Math.random() * 0.8 : 1.2 + Math.random() * 0.6;
      this.sg[slot] = kind === 2 ? 70 : 28;
      this.sc[slot] = j % 5 === 0 && kind !== 2 ? (base + 1) % PALETTE.length : base;
    }
  }

  private nextSlot(): number {
    for (let t = 0; t < MAX_SPARK; t++) {
      const i = (this.cursor + t) % MAX_SPARK;
      if (this.sc[i] < 0) { this.cursor = i + 1; return i; }
    }
    this.cursor = (this.cursor + 1) % MAX_SPARK;
    return this.cursor;
  }
}
