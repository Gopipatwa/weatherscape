import { clamp, rng, smooth, mulRGB, rgb, type RGB } from '../core/util';
import type { Frame } from './types';
import { makeCanvas } from './sprites';

const SPR_W = 360;
const SPR_H = 150;
const N = 18;

interface Cloud { x: number; y: number; scale: number; spr: number; th: number; speed: number }

/** Parallax cloud layers. Count/opacity follow real cloud cover, drift follows real wind. */
export class Clouds {
  private sprites: HTMLCanvasElement[] = [];
  private clouds: Cloud[] = [];
  private tintKey = -1;
  private w = 0;

  constructor() {
    const r = rng(42);
    for (let i = 0; i < N; i++) {
      const yn = r();
      this.clouds.push({
        x: r(), y: yn, scale: 1.35 - yn * 0.75 + r() * 0.2, spr: i % 5,
        th: (i + r() * 0.8) / (N + 1), speed: 0.7 + r() * 0.6,
      });
    }
    // fade-in order should not follow height, so shuffle thresholds
    for (let i = N - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [this.clouds[i].th, this.clouds[j].th] = [this.clouds[j].th, this.clouds[i].th];
    }
  }

  private build(light: RGB, shade: RGB): void {
    this.sprites.length = 0;
    for (let s = 0; s < 5; s++) {
      const [c, x] = makeCanvas(SPR_W, SPR_H);
      const r = rng(900 + s * 31);
      const puffs = 8 + Math.floor(r() * 4);
      const base = SPR_H * 0.68;
      for (let i = 0; i < puffs; i++) {
        const t = i / (puffs - 1);
        const bell = Math.sin(t * Math.PI);
        const pr = 20 + bell * 34 + r() * 12;
        const px = 40 + t * (SPR_W - 80);
        const py = base - bell * 18 - r() * 12 - pr * 0.15;
        const gr = x.createRadialGradient(px, py - pr * 0.25, pr * 0.1, px, py, pr);
        gr.addColorStop(0, rgb(light));
        gr.addColorStop(0.62, rgb(light, 0.96));
        gr.addColorStop(1, rgb(light, 0));
        x.fillStyle = gr;
        x.beginPath();
        x.arc(px, py, pr, 0, Math.PI * 2);
        x.fill();
      }
      // flat-ish, darker underside
      x.globalCompositeOperation = 'source-atop';
      const sh = x.createLinearGradient(0, base - 34, 0, base + 22);
      sh.addColorStop(0, rgb(shade, 0));
      sh.addColorStop(1, rgb(shade, 0.75));
      x.fillStyle = sh;
      x.fillRect(0, 0, SPR_W, SPR_H);
      this.sprites.push(c);
    }
  }

  draw(g: CanvasRenderingContext2D, f: Frame): void {
    const wd = f.world;
    if (!f.ex.clouds) return;
    const cover = clamp(wd.cloud * 1.08);
    if (cover < 0.02) return;

    const storm = clamp(wd.gray * 0.75 + wd.storm * 0.4);
    const key = wd.ambientKey * 16 + Math.round(storm * 12);
    if (key !== this.tintKey) {
      this.tintKey = key;
      const dark = 1 - storm * 0.55;
      const a = wd.ambient;
      // clouds catch dusk colours more strongly than the ground
      const light = mulRGB([252, 252, 255], [a[0] * dark, a[1] * dark, a[2] * dark * 1.02]);
      const shade = mulRGB([150, 160, 185], [a[0] * dark * 0.8, a[1] * dark * 0.8, a[2] * dark * 0.9]);
      this.build(light, shade);
    }

    const w = f.w, hz = f.horizon;
    const sprW = SPR_W * (hz / 520);
    const count = Math.max(2, Math.round(N * Math.min(1, f.density * 0.6 + 0.5)));
    const dirX = wd.windX >= 0 ? 1 : -1;
    const base = (Math.abs(wd.windX) * wd.wind * 0.55 + 4) * dirX;
    for (let i = 0; i < N && i < count + 4; i++) {
      const c = this.clouds[i];
      const a = smooth(c.th - 0.06, c.th + 0.12, cover);
      const sw = sprW * c.scale;
      if (a > 0.01) {
        let x = c.x * (w + sw) - sw;
        c.x += (base * c.speed * c.scale * f.dt) / (w + sw);
        if (c.x > 1) c.x -= 1;
        if (c.x < 0) c.x += 1;
        x = c.x * (w + sw) - sw;
        const y = hz * (0.02 + c.y * 0.56) - sw * 0.22 * 0.4;
        // low clouds thin out toward the horizon haze
        g.globalAlpha = a * (0.55 + 0.45 * (1 - c.y * 0.6)) * (1 - wd.fog * 0.3);
        g.drawImage(this.sprites[c.spr], x, y, sw, sw * (SPR_H / SPR_W));
      } else {
        c.x += (base * c.speed * c.scale * f.dt) / (w + sw);
        if (c.x > 1) c.x -= 1;
        if (c.x < 0) c.x += 1;
      }
    }
    g.globalAlpha = 1;
    this.w = w;
  }
}
