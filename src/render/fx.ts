import { clamp, rgb, smooth } from '../core/util';
import type { Frame, FlyerKind } from './types';
import { drawGlow, glows, makeCanvas } from './sprites';

const TAU = Math.PI * 2;
const MAX_RAIN = 900;
const MAX_SNOW = 650;
const MAX_LEAF = 48;
const MAX_SPLASH = 40;
const MAX_FLY = 12;
const MAX_SMOKE = 56;
const MAX_FIRE = 36;

const rnd = Math.random;

interface Flyer { on: boolean; x: number; y: number; vx: number; ph: number; s: number; kind: number; baseY: number; amp: number }

/** Every pooled particle system: precipitation, leaves, birds, smoke, fireflies, fog, lightning. */
export class Fx {
  // rain
  private rx = new Float32Array(MAX_RAIN);
  private ry = new Float32Array(MAX_RAIN);
  private rv = new Float32Array(MAX_RAIN);
  private rl = new Float32Array(MAX_RAIN);
  private rland = new Float32Array(MAX_RAIN);
  // snow
  private sx = new Float32Array(MAX_SNOW);
  private sy = new Float32Array(MAX_SNOW);
  private sv = new Float32Array(MAX_SNOW);
  private sr = new Float32Array(MAX_SNOW);
  private sp = new Float32Array(MAX_SNOW);
  // splashes
  private px = new Float32Array(MAX_SPLASH);
  private py = new Float32Array(MAX_SPLASH);
  private pa = new Float32Array(MAX_SPLASH).fill(1);
  private pn = 0;
  // leaves / petals
  private lx = new Float32Array(MAX_LEAF);
  private ly = new Float32Array(MAX_LEAF);
  private lr = new Float32Array(MAX_LEAF);
  private lv = new Float32Array(MAX_LEAF);
  private lp = new Float32Array(MAX_LEAF);
  private ls = new Float32Array(MAX_LEAF);
  // smoke
  private mx = new Float32Array(MAX_SMOKE);
  private my = new Float32Array(MAX_SMOKE);
  private mage = new Float32Array(MAX_SMOKE).fill(99);
  private mlife = new Float32Array(MAX_SMOKE);
  private msrc = 0;
  private smokeClock = 0;
  // fireflies
  private fx0 = new Float32Array(MAX_FIRE);
  private fy0 = new Float32Array(MAX_FIRE);
  private fph = new Float32Array(MAX_FIRE);
  // flyers
  private fly: Flyer[] = Array.from({ length: MAX_FLY }, () => ({ on: false, x: 0, y: 0, vx: 0, ph: 0, s: 1, kind: 0, baseY: 0, amp: 0 }));
  private nextFlock = 4;
  // lightning
  private nextStrike = 4;
  private boltT = 99;
  private bolt: number[] = [];
  flash = 0;
  private flash2 = 0;
  // fog
  private fogSpr: HTMLCanvasElement | null = null;
  private fogKey = -1;
  private seededW = 0;
  private seededH = 0;

  private seed(w: number, h: number, hz: number): void {
    this.seededW = w;
    this.seededH = h;
    for (let i = 0; i < MAX_RAIN; i++) this.respawnRain(i, w, h, hz, true);
    for (let i = 0; i < MAX_SNOW; i++) {
      this.sx[i] = rnd() * w; this.sy[i] = rnd() * h; this.sv[i] = 30 + rnd() * 50; this.sr[i] = 0.6 + rnd() * 1.6; this.sp[i] = rnd() * TAU;
    }
    for (let i = 0; i < MAX_LEAF; i++) {
      this.lx[i] = rnd() * w; this.ly[i] = rnd() * h; this.lr[i] = rnd() * TAU; this.lv[i] = 25 + rnd() * 35;
      this.lp[i] = rnd() * TAU; this.ls[i] = 0.7 + rnd() * 0.7;
    }
    for (let i = 0; i < MAX_FIRE; i++) {
      this.fx0[i] = rnd() * w; this.fy0[i] = hz + (h - hz) * (0.1 + rnd() * 0.8); this.fph[i] = rnd() * 100;
    }
  }

  private respawnRain(i: number, w: number, h: number, hz: number, init = false): void {
    this.rx[i] = -w * 0.25 + rnd() * w * 1.5;
    this.ry[i] = init ? rnd() * h : -rnd() * h * 0.25;
    this.rv[i] = 620 + rnd() * 420;
    this.rl[i] = 0.025 + rnd() * 0.02;
    this.rland[i] = hz * 0.97 + rnd() * (h - hz * 0.97);
  }

  // ===== precipitation =====================================================
  precip(g: CanvasRenderingContext2D, f: Frame): void {
    const wd = f.world;
    if (!f.ex.weatherfx || wd.precip < 0.02 || wd.ptype === 'none') return;
    if (f.w !== this.seededW || f.h !== this.seededH) this.seed(f.w, f.h, f.horizon);
    const { w, h, dt, u, horizon: hz } = f;
    const k = u / 10.8;
    const slant = wd.windX * (40 + wd.wind * 9) * k;
    const type = wd.ptype;
    const n = clamp(wd.precip * f.density, 0, 1);

    // --- rain / hail / sleet (drops) ---
    if (type === 'rain' || type === 'hail' || type === 'sleet') {
      const count = Math.floor(MAX_RAIN * n * (type === 'sleet' ? 0.5 : 1) * (type === 'hail' ? 0.45 : 1));
      const hail = type === 'hail';
      const vmul = (hail ? 1.2 : 1) * k;
      g.globalAlpha = (0.35 + wd.precip * 0.3) * (0.5 + 0.5 * wd.daylight);
      g.strokeStyle = f.shade('#d5e4f7');
      g.lineWidth = Math.max(1, u * 0.1);
      g.beginPath();
      let i = 0;
      for (; i < count; i++) {
        const v = this.rv[i] * vmul;
        this.ry[i] += v * dt;
        this.rx[i] += slant * dt;
        if (this.ry[i] >= this.rland[i]) {
          if (this.pn < MAX_SPLASH && rnd() < 0.5) {
            this.px[this.pn] = this.rx[i]; this.py[this.pn] = this.rland[i]; this.pa[this.pn] = 0; this.pn++;
          }
          this.respawnRain(i, w, h, hz);
        }
        const len = v * this.rl[i];
        if (!hail) {
          g.moveTo(this.rx[i], this.ry[i]);
          g.lineTo(this.rx[i] - (slant / v) * len, this.ry[i] - len);
        }
      }
      g.stroke();
      if (hail) {
        g.globalAlpha = 0.9;
        g.fillStyle = f.shade('#f2f7ff');
        g.beginPath();
        for (let j = 0; j < count; j++) {
          g.rect(this.rx[j], this.ry[j], u * 0.28, u * 0.28);
        }
        g.fill();
      }
      g.globalAlpha = 1;
      this.drawSplashes(g, f);
    }

    // --- snow / sleet (flakes) ---
    if (type === 'snow' || type === 'sleet') {
      const count = Math.floor(MAX_SNOW * n * (type === 'sleet' ? 0.5 : 1));
      g.globalAlpha = 0.9;
      g.fillStyle = f.shade('#ffffff');
      g.beginPath();
      for (let i = 0; i < count; i++) {
        this.sy[i] += this.sv[i] * k * dt * (0.7 + wd.precip * 0.6);
        this.sx[i] += (wd.windX * wd.wind * 0.7 * k + Math.sin(f.t * 0.9 + this.sp[i]) * 14 * k) * dt;
        if (this.sy[i] > h) { this.sy[i] = -4; this.sx[i] = rnd() * w; }
        if (this.sx[i] > w + 10) this.sx[i] = -10;
        else if (this.sx[i] < -10) this.sx[i] = w + 10;
        const r = this.sr[i] * k * 1.3;
        g.moveTo(this.sx[i] + r, this.sy[i]);
        g.arc(this.sx[i], this.sy[i], r, 0, TAU);
      }
      g.fill();
      g.globalAlpha = 1;
    }
  }

  private drawSplashes(g: CanvasRenderingContext2D, f: Frame): void {
    if (this.pn === 0) return;
    g.strokeStyle = f.shade('#d5e4f7');
    g.lineWidth = 1;
    g.beginPath();
    let write = 0;
    for (let i = 0; i < this.pn; i++) {
      const a = this.pa[i] + f.dt * 4;
      if (a >= 1) continue;
      this.px[write] = this.px[i]; this.py[write] = this.py[i]; this.pa[write] = a;
      const r = a * f.u * 0.7;
      g.moveTo(this.px[write] + r, this.py[write]);
      g.ellipse(this.px[write], this.py[write], r, r * 0.35, 0, 0, TAU);
      write++;
    }
    this.pn = write;
    g.globalAlpha = 0.4;
    g.stroke();
    g.globalAlpha = 1;
  }

  // ===== autumn leaves / spring petals =======================================
  seasonal(g: CanvasRenderingContext2D, f: Frame): void {
    const wd = f.world;
    if (!f.ex.seasonal) return;
    const b = wd.seasonBlend;
    const autumn = (b.to === 3 ? b.t : 0) + (b.from === 3 ? 1 - b.t : 0);
    const spring = (b.to === 1 ? b.t : 0) + (b.from === 1 ? 1 - b.t : 0);
    const amt = Math.max(autumn * 1, spring * 0.7) * (1 - wd.precip) * (1 - wd.snow);
    if (amt < 0.05) return;
    if (f.w !== this.seededW || f.h !== this.seededH) this.seed(f.w, f.h, f.horizon);
    const k = f.u / 10.8;
    const count = Math.floor(MAX_LEAF * clamp(amt * (0.35 + wd.wind / 28)) * Math.min(1, f.density));
    const isAutumn = autumn >= spring;
    for (let pass = 0; pass < 2; pass++) {
      g.fillStyle = f.shade(pass === 0 ? wd.pal.leaf2 : isAutumn ? wd.pal.leaf : [255, 225, 235]);
      g.beginPath();
      for (let i = pass; i < count; i += 2) {
        this.ly[i] += this.lv[i] * k * f.dt;
        this.lx[i] += (wd.windX * (10 + wd.wind * 1.4) * k + Math.sin(f.t * 1.3 + this.lp[i]) * 22 * k) * f.dt;
        this.lr[i] += f.dt * (1.5 + Math.sin(this.lp[i]));
        if (this.ly[i] > f.h) { this.ly[i] = -6; this.lx[i] = rnd() * f.w; }
        if (this.lx[i] > f.w + 10) this.lx[i] = -10;
        else if (this.lx[i] < -10) this.lx[i] = f.w + 10;
        const s = this.ls[i] * k * (isAutumn ? 3.4 : 2.2);
        g.moveTo(this.lx[i] + s, this.ly[i]);
        g.ellipse(this.lx[i], this.ly[i], s, s * 0.5, this.lr[i], 0, TAU);
      }
      g.fill();
    }
  }

  // ===== smoke ===============================================================
  smoke(g: CanvasRenderingContext2D, f: Frame, src: { x: number; y: number }[]): void {
    if (!f.ex.smoke || src.length === 0) return;
    const wd = f.world;
    const k = f.u / 10.8;
    // chimneys burn harder when it is cold
    const rate = 0.35 + clamp((20 - wd.temp) / 25) * 0.7 + (wd.night > 0.4 ? 0.2 : 0);
    this.smokeClock += f.dt;
    while (this.smokeClock > rate) {
      this.smokeClock -= rate;
      const s = src[this.msrc++ % src.length];
      for (let i = 0; i < MAX_SMOKE; i++) {
        if (this.mage[i] > this.mlife[i]) {
          this.mx[i] = s.x; this.my[i] = s.y; this.mage[i] = 0; this.mlife[i] = 3.5 + rnd() * 1.5;
          break;
        }
      }
    }
    g.fillStyle = f.shade('#cfd2d8');
    for (let i = 0; i < MAX_SMOKE; i++) {
      if (this.mage[i] > this.mlife[i]) continue;
      this.mage[i] += f.dt;
      const a = this.mage[i] / this.mlife[i];
      this.my[i] -= (16 - a * 6) * k * f.dt;
      this.mx[i] += (wd.windX * (4 + wd.wind * 1.2) * (0.3 + a) + Math.sin(this.mage[i] * 1.4 + i) * 3) * k * f.dt;
      g.globalAlpha = (1 - a) * 0.5 * Math.min(1, a * 8);
      g.beginPath();
      g.arc(this.mx[i], this.my[i], (0.5 + a * 2.6) * f.u * 0.55, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
  }

  // ===== birds, gulls, eagles, bats ============================================
  flyers(g: CanvasRenderingContext2D, f: Frame, kind: FlyerKind): void {
    if (!f.ex.birds) return;
    const wd = f.world;
    const k = f.u / 10.8;
    const calm = wd.storm < 0.3 && wd.precip < 0.3 && wd.fog < 0.6;
    const dusk = wd.night > 0.15 && wd.night < 0.9 && wd.daylight < 0.6;
    const dayOk = wd.daylight > 0.25 && calm;

    this.nextFlock -= f.dt;
    if (this.nextFlock <= 0) {
      this.nextFlock = (kind === 'eagle' ? 40 : 14) + rnd() * 35 / Math.max(0.3, f.density);
      if (dayOk || (dusk && calm)) this.spawnFlock(f, kind, dusk && !dayOk);
    }

    const sign = wd.windX >= 0 ? 1 : -1;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const b of this.fly) {
      if (!b.on) continue;
      const wind = clamp(1 + 0.012 * wd.wind * (Math.sign(b.vx) === sign ? 1 : -1), 0.55, 1.7);
      b.x += b.vx * wind * k * f.dt;
      b.ph += f.dt * (b.kind === 3 ? 14 : b.kind === 2 ? 2.2 : b.kind === 1 ? 5 : 9);
      b.y = b.baseY + Math.sin(b.x * 0.01 + b.ph * 0.1) * b.amp * k;
      if ((b.vx > 0 && b.x > f.w + 60) || (b.vx < 0 && b.x < -60)) { b.on = false; continue; }
      const flap = Math.sin(b.ph) * (b.kind === 2 ? 0.25 : 1);
      const s = b.s * f.u * (b.kind === 2 ? 2.6 : b.kind === 3 ? 0.8 : 1);
      g.strokeStyle = f.shade(b.kind === 1 ? '#f4f5f7' : b.kind === 2 ? '#3a2a1e' : b.kind === 3 ? '#08080c' : '#17171c');
      g.lineWidth = Math.max(1.2, f.u * (b.kind === 2 ? 0.34 : 0.2));
      g.beginPath();
      g.moveTo(b.x - s, b.y - flap * s * 0.7);
      g.quadraticCurveTo(b.x - s * 0.45, b.y - s * 0.38 - flap * s * 0.15, b.x, b.y);
      g.quadraticCurveTo(b.x + s * 0.45, b.y - s * 0.38 - flap * s * 0.15, b.x + s, b.y - flap * s * 0.7);
      g.stroke();
    }
  }

  private spawnFlock(f: Frame, kind: FlyerKind, bats: boolean): void {
    const dir = rnd() < 0.5 ? 1 : -1;
    const n = kind === 'eagle' ? 1 : Math.max(1, Math.round((2 + rnd() * 4) * Math.min(1, f.density)));
    const baseY = f.horizon * (0.12 + rnd() * 0.5);
    const speed = (kind === 'eagle' ? 28 : 50) + rnd() * 25;
    let placed = 0;
    for (const b of this.fly) {
      if (b.on || placed >= n) continue;
      b.on = true;
      b.kind = bats ? 3 : kind === 'gull' ? 1 : kind === 'eagle' ? 2 : 0;
      b.vx = dir * speed * (0.9 + rnd() * 0.2);
      b.x = dir > 0 ? -40 - placed * f.u * 3 : f.w + 40 + placed * f.u * 3;
      b.baseY = baseY + (rnd() - 0.5) * f.u * 4 + placed * f.u * 0.8;
      b.y = b.baseY;
      b.amp = kind === 'eagle' ? 18 : 5 + rnd() * 6;
      b.ph = rnd() * TAU;
      b.s = 0.85 + rnd() * 0.3;
      placed++;
    }
  }

  // ===== fireflies ================================================================
  fireflies(g: CanvasRenderingContext2D, f: Frame): void {
    const wd = f.world;
    if (!f.ex.seasonal || wd.lamp < 0.6 || wd.temp < 9 || wd.precip > 0.1 || wd.snow > 0.2 || wd.wind > 28) return;
    if (wd.season === 'winter') return;
    if (f.w !== this.seededW || f.h !== this.seededH) this.seed(f.w, f.h, f.horizon);
    const n = Math.floor(MAX_FIRE * Math.min(1, f.density) * (wd.season === 'summer' ? 1 : 0.5));
    const gl = glows();
    g.globalCompositeOperation = 'lighter';
    const vis = smooth(0.6, 1, wd.lamp);
    for (let i = 0; i < n; i++) {
      const p = this.fph[i];
      const x = this.fx0[i] + Math.sin(f.t * 0.4 + p) * f.u * 4 + Math.sin(f.t * 0.9 + p * 2) * f.u * 1.2;
      const y = this.fy0[i] + Math.cos(f.t * 0.33 + p * 1.3) * f.u * 2.5;
      const blink = Math.max(0, Math.sin(f.t * 1.6 + p * 3));
      drawGlow(g, gl.warm, x, y, f.u * 1.5, blink * 0.9 * vis);
    }
    g.globalCompositeOperation = 'source-over';
  }

  // ===== fog ========================================================================
  fog(g: CanvasRenderingContext2D, f: Frame): void {
    const wd = f.world;
    if (wd.fog < 0.03 || !f.ex.weatherfx) return;
    const key = wd.ambientKey;
    if (!this.fogSpr || key !== this.fogKey) {
      this.fogKey = key;
      const [c, x] = makeCanvas(1024, 220);
      const a = wd.ambient;
      const col = `${Math.round(215 * a[0])},${Math.round(222 * a[1])},${Math.round(232 * a[2])}`;
      for (let i = 0; i < 26; i++) {
        const px = (i / 26) * 1024 + Math.sin(i * 12.9898) * 40;
        const py = 110 + Math.sin(i * 78.233) * 45;
        const pr = 90 + ((i * 37) % 70);
        const gr = x.createRadialGradient(px, py, 0, px, py, pr);
        gr.addColorStop(0, `rgba(${col},0.55)`);
        gr.addColorStop(1, `rgba(${col},0)`);
        x.fillStyle = gr;
        // draw twice so the sprite tiles horizontally
        for (const o of [-1024, 0, 1024]) {
          x.save();
          x.translate(o, 0);
          x.fillRect(px - pr, py - pr, pr * 2, pr * 2);
          x.restore();
        }
      }
      this.fogSpr = c;
    }
    const hz = f.horizon;
    const a = wd.fog;
    // soft haze over everything behind the horizon
    const hg = g.createLinearGradient(0, hz * 0.35, 0, hz + (f.h - hz) * 0.35);
    const col = wd.skyHor;
    hg.addColorStop(0, rgb(col, 0));
    hg.addColorStop(0.7, rgb(col, 0.5 * a));
    hg.addColorStop(1, rgb(col, 0));
    g.fillStyle = hg;
    g.fillRect(0, hz * 0.35, f.w, hz + (f.h - hz) * 0.35 - hz * 0.35);
    // drifting banks
    const bandH = f.u * 22;
    for (let i = 0; i < 3; i++) {
      const off = ((f.t * (6 + i * 4) * (wd.windX >= 0 ? 1 : -1) + i * 340) % 1024 + 1024) % 1024;
      g.globalAlpha = a * (0.5 - i * 0.1);
      const y = hz - bandH * 0.45 + i * f.u * 6;
      for (let x = -off; x < f.w; x += 1024) g.drawImage(this.fogSpr, x, y, 1024, bandH);
    }
    g.globalAlpha = 1;
  }

  // ===== lightning ===================================================================
  lightning(g: CanvasRenderingContext2D, f: Frame): void {
    const wd = f.world;
    if (!f.ex.weatherfx) return;
    if (wd.thunder > 0.5) {
      this.nextStrike -= f.dt;
      if (this.nextStrike <= 0) {
        this.nextStrike = 2.5 + rnd() * 8;
        this.flash = 1;
        this.flash2 = 0.12;
        this.boltT = 0;
        this.makeBolt(f);
      }
    }
    if (this.flash2 > 0) {
      this.flash2 -= f.dt;
      if (this.flash2 <= 0) this.flash = Math.max(this.flash, 0.7);
    }
    if (this.flash > 0.01) {
      g.fillStyle = `rgba(215,225,255,${(this.flash * 0.38).toFixed(3)})`;
      g.fillRect(0, 0, f.w, f.h);
      this.flash *= Math.exp(-f.dt * 7);
    }
    if (this.boltT < 0.22) {
      this.boltT += f.dt;
      const a = 1 - this.boltT / 0.22;
      g.lineJoin = 'round';
      for (const [lw, col] of [[f.u * 0.7, `rgba(170,190,255,${(a * 0.5).toFixed(2)})`], [f.u * 0.22, `rgba(255,255,255,${a.toFixed(2)})`]] as const) {
        g.strokeStyle = col;
        g.lineWidth = lw;
        g.beginPath();
        for (let i = 0; i < this.bolt.length; i += 2) {
          if (i === 0) g.moveTo(this.bolt[0], this.bolt[1]);
          else g.lineTo(this.bolt[i], this.bolt[i + 1]);
        }
        g.stroke();
      }
    }
  }

  private makeBolt(f: Frame): void {
    this.bolt.length = 0;
    let x = f.w * (0.1 + rnd() * 0.8);
    let y = 0;
    const end = f.horizon * (0.82 + rnd() * 0.2);
    const seg = 16;
    for (let i = 0; i <= seg; i++) {
      this.bolt.push(x, y);
      y += end / seg;
      x += (rnd() - 0.5) * f.u * 7;
    }
  }
}
