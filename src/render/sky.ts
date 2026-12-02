import { clamp, mix, rgb, rng, smooth, type RGB } from '../core/util';
import type { Frame } from './types';
import { drawGlow, glows } from './sprites';

const TAU = Math.PI * 2;
const RAINBOW = ['#ff4d4d', '#ff9a3d', '#ffe14d', '#5fd16a', '#4db8ff', '#4d6bff', '#a64dff'];

interface Star { x: number; y: number; s: number; ph: number; sp: number }

/** Sky gradient, sun, moon, stars, aurora, shooting stars and rainbows. */
export class Sky {
  private stars: Star[] = [];
  private shoot: { x: number; y: number; vx: number; vy: number; life: number } | null = null;
  private nextShoot = 8;
  private grad: CanvasGradient | null = null;
  private gradKey = '';
  private gradH = 0;

  constructor() {
    const r = rng(7);
    for (let i = 0; i < 260; i++) {
      this.stars.push({ x: r(), y: Math.pow(r(), 1.3) * 0.96, s: r() < 0.08 ? 2 : r() < 0.3 ? 1.4 : 1, ph: r() * TAU, sp: 0.6 + r() * 2 });
    }
  }

  draw(g: CanvasRenderingContext2D, f: Frame): void {
    const wd = f.world;
    const { w, horizon: hz } = f;

    // ---- gradient --------------------------------------------------------
    const key = rgb(wd.skyTop) + rgb(wd.skyMid) + rgb(wd.skyHor);
    if (key !== this.gradKey || this.gradH !== hz) {
      const gr = g.createLinearGradient(0, 0, 0, hz);
      gr.addColorStop(0, rgb(wd.skyTop));
      gr.addColorStop(0.55, rgb(wd.skyMid));
      gr.addColorStop(1, rgb(wd.skyHor));
      this.grad = gr;
      this.gradKey = key;
      this.gradH = hz;
    }
    g.fillStyle = this.grad!;
    g.fillRect(0, 0, w, hz + 2);
    // the scene paints the ground, but never leave stale pixels below the horizon
    g.fillStyle = rgb(wd.skyHor);
    g.fillRect(0, hz + 2, w, f.h - hz);

    const clear = 1 - wd.cloud * 0.9;
    const alt = wd.sunAlt;
    const sx = wd.sunX * w;
    const sy = hz - clamp(alt / 72, -0.4, 1) * hz * 0.86;

    // ---- twilight glow ---------------------------------------------------
    const tw = smooth(-9, -1, alt) * (1 - smooth(4, 16, alt));
    if (tw > 0.01 && f.ex.sun) {
      const gl = glows();
      g.globalCompositeOperation = 'lighter';
      drawGlow(g, gl.warm, sx, hz, w * 0.62, tw * 0.55 * (1 - wd.cloud * 0.5));
      g.globalCompositeOperation = 'source-over';
    }

    // ---- stars -----------------------------------------------------------
    const starA = wd.night * clear * (1 - wd.fog * 0.8);
    if (f.ex.stars && starA > 0.02) {
      const n = Math.floor(this.stars.length * Math.min(1, f.density * 0.9 + 0.1));
      g.fillStyle = '#fff';
      for (let i = 0; i < n; i++) {
        const s = this.stars[i];
        const tw2 = 0.55 + 0.45 * Math.sin(f.t * s.sp + s.ph);
        g.globalAlpha = starA * tw2 * (0.5 + s.s * 0.25);
        g.fillRect(s.x * w, s.y * hz, s.s, s.s);
      }
      g.globalAlpha = 1;
    }

    // ---- aurora (high latitudes, clear nights) ---------------------------
    if (f.ex.extras && Math.abs(wd.lat) > 54 && starA > 0.5) this.aurora(g, f, starA);

    // ---- shooting star -----------------------------------------------------
    if (f.ex.extras && starA > 0.6) this.shooting(g, f);

    // ---- moon ----------------------------------------------------------------
    if (f.ex.moon) {
      const my = hz - clamp(wd.moonAlt / 72, -0.4, 1) * hz * 0.86;
      const vis = smooth(-3, 4, wd.moonAlt) * (0.3 + 0.7 * wd.night) * (1 - wd.cloud * 0.85) * (1 - wd.fog * 0.7);
      if (vis > 0.01) this.moon(g, f, wd.moonX * w, my, vis);
    }

    // ---- sun -------------------------------------------------------------------
    if (f.ex.sun && alt > -4) {
      const vis = smooth(-4, 1, alt) * (1 - wd.cloud * 0.88) * (1 - wd.fog * 0.6);
      if (vis > 0.01) this.sun(g, f, sx, sy, vis, alt);
    }

    // ---- rainbow ---------------------------------------------------------------
    const lightRain = (wd.kind === 'drizzle' || (wd.kind === 'rain' && wd.precip < 0.5)) && wd.cloud < 0.9;
    const shower = lightRain || (wd.kind === 'partly' && wd.humidity > 85);
    const rb = shower && f.ex.extras ? smooth(4, 12, alt) * (1 - smooth(38, 48, alt)) * 0.3 : 0;
    if (rb > 0.01) this.rainbow(g, f, sx, rb);
  }

  private sun(g: CanvasRenderingContext2D, f: Frame, x: number, y: number, vis: number, alt: number): void {
    const gl = glows();
    const r = f.u * 3.6 * (1 + 0.35 * (1 - smooth(0, 22, alt)));
    const warm = 1 - smooth(1, 20, alt);
    const col: RGB = mix([255, 247, 214], [255, 150, 70], warm);
    g.globalCompositeOperation = 'lighter';
    drawGlow(g, gl.sun, x, y, r * 7.5, vis * 0.85);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = vis;
    g.fillStyle = rgb(col);
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
    g.globalAlpha = 1;
  }

  private moon(g: CanvasRenderingContext2D, f: Frame, x: number, y: number, vis: number): void {
    const wd = f.world;
    const gl = glows();
    const r = f.u * 3;
    g.globalCompositeOperation = 'lighter';
    drawGlow(g, gl.moon, x, y, r * (4 + wd.moonFraction * 4), vis * (0.15 + wd.moonFraction * 0.55));
    g.globalCompositeOperation = 'source-over';
    g.save();
    g.globalAlpha = vis;
    // earth-shine on the dark part
    g.fillStyle = 'rgba(120,135,175,0.28)';
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
    const fr = wd.moonFraction;
    if (fr > 0.02) {
      const waxing = wd.moonPhase < 0.5;
      const tx = Math.abs(r * (1 - 2 * fr));
      g.fillStyle = '#eef2ff';
      g.beginPath();
      g.arc(x, y, r, -Math.PI / 2, Math.PI / 2, !waxing);
      g.ellipse(x, y, Math.max(0.01, tx), r, 0, Math.PI / 2, -Math.PI / 2, waxing ? fr < 0.5 : fr >= 0.5);
      g.fill();
      // a few maria
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = 'rgba(150,160,190,0.35)';
      for (const [dx, dy, rr] of [[-0.3, -0.25, 0.28], [0.25, 0.1, 0.22], [-0.1, 0.4, 0.17], [0.35, -0.4, 0.12]]) {
        g.beginPath();
        g.arc(x + dx * r, y + dy * r, rr * r, 0, TAU);
        g.fill();
      }
    }
    g.restore();
  }

  private aurora(g: CanvasRenderingContext2D, f: Frame, a: number): void {
    const { w, horizon: hz, t } = f;
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 3; k++) {
      const base = hz * (0.22 + k * 0.1);
      const amp = hz * 0.06;
      const gr = g.createLinearGradient(0, base - amp * 2, 0, base + hz * 0.3);
      const c = k === 1 ? '120,255,190' : k === 2 ? '150,120,255' : '90,255,150';
      gr.addColorStop(0, `rgba(${c},0)`);
      gr.addColorStop(0.35, `rgba(${c},${0.42 * a})`);
      gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(0, base + hz * 0.3);
      for (let x = 0; x <= w; x += 24) {
        g.lineTo(x, base + Math.sin(x * 0.006 + t * 0.35 + k * 2) * amp + Math.sin(x * 0.015 - t * 0.5) * amp * 0.4);
      }
      g.lineTo(w, base + hz * 0.3);
      g.closePath();
      g.fill();
    }
    g.restore();
  }

  private shooting(g: CanvasRenderingContext2D, f: Frame): void {
    const { w, horizon: hz, dt } = f;
    if (!this.shoot) {
      this.nextShoot -= dt;
      if (this.nextShoot <= 0) {
        this.shoot = { x: w * (0.2 + Math.random() * 0.7), y: hz * Math.random() * 0.4, vx: -w * 0.55, vy: hz * 0.28, life: 0 };
        this.nextShoot = 18 + Math.random() * 40;
      }
      return;
    }
    const s = this.shoot;
    s.life += dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    const a = Math.sin(clamp(s.life / 0.9) * Math.PI);
    if (s.life > 0.9) { this.shoot = null; return; }
    const gr = g.createLinearGradient(s.x, s.y, s.x - s.vx * 0.12, s.y - s.vy * 0.12);
    gr.addColorStop(0, `rgba(255,255,255,${a})`);
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.strokeStyle = gr;
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(s.x, s.y);
    g.lineTo(s.x - s.vx * 0.12, s.y - s.vy * 0.12);
    g.stroke();
  }

  private rainbow(g: CanvasRenderingContext2D, f: Frame, sunX: number, a: number): void {
    const cx = f.w - sunX;
    const R = Math.min(f.w * 0.5, f.horizon * 1.1);
    const bw = f.u * 0.9;
    g.save();
    g.globalAlpha = a;
    g.lineWidth = bw + 0.5;
    for (let i = 0; i < RAINBOW.length; i++) {
      g.strokeStyle = RAINBOW[i];
      g.beginPath();
      g.arc(cx, f.horizon + R * 0.35, R - i * bw, Math.PI, TAU);
      g.stroke();
    }
    g.restore();
  }
}
