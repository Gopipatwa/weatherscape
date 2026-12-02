import { mix, mulRGB, rng, smooth, type RGB } from '../core/util';
import type { Frame, Scene } from '../render/types';
import { SNOW, circle, car, carLights, flag, glowAt, haze, lampPost, makeWindows, windowLevel, roundTree, surf, type Win } from './kit';
import { drawGlow, glows } from '../render/sprites';

interface Tower {
  x: number; w: number; h: number; y: number; layer: 0 | 1 | 2; col: RGB; wins: Win[];
  top: 'flat' | 'tank' | 'antenna' | 'step'; beacon?: { x: number; y: number }; flagPole?: boolean; sign?: number;
}
interface Vehicle { x: number; y: number; len: number; v: number; col: string }

const CAR_COLS = ['#d64545', '#2f6fb5', '#e8e8ec', '#2c2f36', '#f0b429', '#3a9d6a', '#9aa3ad'];

export function createCity(): Scene {
  let towers: Tower[] = [];
  let cars: Vehicle[] = [];
  let lamps: { x: number; y: number; h: number }[] = [];
  let trees: { x: number; y: number; h: number; ph: number }[] = [];
  let roadY = [0, 0, 0];
  let plane = { x: -999, y: 0, v: 0, t: 40 };

  const sc: Scene = {
    id: 'city', name: 'Urban city', horizon: 0.68, flyer: 'crow', fireflies: false, fireworks: true, smoke: [],

    layout(f) {
      const r = rng(303);
      const { w, h, u } = f;
      const hz = f.horizon, D = h - hz;
      towers = []; cars = []; lamps = []; trees = [];
      const layers: [0 | 1 | 2, number, [number, number], [number, number], RGB][] = [
        [0, hz + u * 0.5, [5, 9], [12, 30], [96, 110, 134]],
        [1, hz + D * 0.12, [6, 11], [18, 40], [78, 92, 118]],
        [2, hz + D * 0.3, [8, 14], [22, 54], [58, 66, 86]],
      ];
      for (const [layer, base, [w0, w1], [h0, h1], col] of layers) {
        let x = -u * r() * 6;
        while (x < w) {
          const bw = u * (w0 + r() * (w1 - w0));
          const bh = u * (h0 + Math.pow(r(), 1.4) * (h1 - h0));
          const jitter = 0.88 + r() * 0.2;
          const c: RGB = [col[0] * jitter, col[1] * jitter, col[2] * (0.95 + r() * 0.12)];
          const pad = u * 0.7;
          const sz = layer === 2 ? 1 : layer === 1 ? 0.7 : 0.5;
          const cols = Math.max(1, Math.floor((bw - pad * 2) / (u * 2.1 * sz)));
          const rows = Math.max(1, Math.floor((bh - pad * 2) / (u * 3 * sz)));
          const wins = makeWindows(r, x + pad, base - bh + pad, bw - pad * 2, bh - pad * 2, cols, rows, u * 1.05 * sz, u * 1.6 * sz);
          const top = (['flat', 'tank', 'antenna', 'step'] as const)[Math.floor(r() * 4)];
          const t: Tower = { x, w: bw, h: bh, y: base, layer, col: c, wins, top };
          if (top === 'antenna' && layer > 0) t.beacon = { x: x + bw / 2, y: base - bh - u * (4 + r() * 5) * (layer === 2 ? 1 : 0.7) };
          if (layer === 2 && r() < 0.18) t.flagPole = true;
          if (layer === 2 && r() < 0.14 && bw > u * 9) t.sign = r();
          towers.push(t);
          x += bw + u * r() * 1.8;
        }
      }
      roadY = [hz + D * 0.56, hz + D * 0.72, hz + D * 0.88];
      for (let i = 0; i < 9; i++) {
        const lane = i % 3;
        const dir = lane === 0 ? -1 : 1;
        const s = 0.8 + lane * 0.22;
        cars.push({ x: r() * w, y: roadY[lane], len: u * 6.2 * s, v: dir * u * (10 + r() * 9) * s, col: CAR_COLS[Math.floor(r() * CAR_COLS.length)] });
      }
      for (let x = u * 8; x < w; x += u * 20) {
        lamps.push({ x, y: hz + D * 0.43, h: u * 8 });
        trees.push({ x: x + u * 10, y: hz + D * 0.45, h: u * 6.5, ph: r() * 6 });
      }
      plane = { x: -999, y: hz * 0.25, v: u * 18, t: 15 + r() * 30 };
    },

    drawStatic(g, f) {
      const wd = f.world, { w, h, u } = f;
      const hz = f.horizon, D = h - hz;
      // ground
      g.fillStyle = f.shade(surf(f, '#4b515c'));
      g.fillRect(0, hz, w, D);
      for (const t of towers) {
        const k = t.layer === 0 ? 0.62 : t.layer === 1 ? 0.34 : 0.1;
        const c = mix(t.col, wd.skyHor, k);
        g.fillStyle = f.shade(c);
        g.fillRect(t.x, t.y - t.h, t.w, t.h);
        // edge light on the sunny side
        g.fillStyle = 'rgba(255,255,255,0.07)';
        g.fillRect(t.x, t.y - t.h, t.w * 0.14, t.h);
        g.fillStyle = 'rgba(0,0,0,0.12)';
        g.fillRect(t.x + t.w * 0.82, t.y - t.h, t.w * 0.18, t.h);
        // roof
        const roof = surf(f, haze(f, [70, 76, 90], k), 1);
        g.fillStyle = f.shade(roof);
        g.fillRect(t.x - 1, t.y - t.h - u * 0.5, t.w + 2, u * 0.6);
        const tx = t.x + t.w * 0.5, ty = t.y - t.h - u * 0.5;
        if (t.top === 'tank') {
          g.fillStyle = f.shade(haze(f, '#6b4f3a', k));
          g.fillRect(tx - u * 1.4, ty - u * 2.2, u * 2.8, u * 2.2);
          g.beginPath();
          g.moveTo(tx - u * 1.6, ty - u * 2.2);
          g.lineTo(tx, ty - u * 3.4);
          g.lineTo(tx + u * 1.6, ty - u * 2.2);
          g.fill();
        } else if (t.top === 'step') {
          g.fillStyle = f.shade(haze(f, mix(t.col, [0, 0, 0], 0.1), k));
          g.fillRect(t.x + t.w * 0.2, ty - u * 3.5, t.w * 0.6, u * 3.5);
        } else if (t.top === 'antenna') {
          g.strokeStyle = f.shade(haze(f, '#444a54', k));
          g.lineWidth = Math.max(1, u * 0.22);
          g.beginPath();
          g.moveTo(tx, ty);
          g.lineTo(tx, t.beacon ? t.beacon.y : ty - u * 3);
          g.stroke();
        }
        if (t.layer > 0) {
          g.fillStyle = f.shade(haze(f, '#a9c4dd', k + 0.15));
          g.globalAlpha = t.layer === 2 ? 0.9 : 0.6;
          for (const wi of t.wins) g.fillRect(wi.x, wi.y, wi.w, wi.h);
          g.globalAlpha = 1;
        }
        if (wd.snow > 0.2) {
          g.fillStyle = f.shade(SNOW);
          g.globalAlpha = wd.snow;
          g.fillRect(t.x - 1, t.y - t.h - u * 0.9, t.w + 2, u * 0.5);
          g.globalAlpha = 1;
        }
      }
      // sidewalk + road
      g.fillStyle = f.shade(surf(f, '#8a8f98'));
      g.fillRect(0, hz + D * 0.38, w, D * 0.1);
      g.fillStyle = f.shade(surf(f, '#34383f', 0.7));
      g.fillRect(0, hz + D * 0.48, w, D * 0.52 + 2);
      g.fillStyle = f.shade(surf(f, '#aab0b8'));
      g.fillRect(0, hz + D * 0.47, w, u * 0.5);
      g.fillStyle = f.shade('#e8e0b0');
      for (const ly of [hz + D * 0.64, hz + D * 0.8]) for (let x = 0; x < w; x += u * 8) g.fillRect(x, ly, u * 4, Math.max(1, u * 0.28));
      for (const l of lamps) lampPost(g, f, l.x, l.y, l.h);
      void circle;
    },

    drawDynamic(g, f) {
      const { w, u } = f;
      const wd = f.world;
      for (const t of trees) roundTree(g, f, t.x, t.y, t.h, t.ph);
      for (const t of towers) if (t.flagPole) flag(g, f, t.x + t.w * 0.2, t.y - t.h - u * 0.5, u * 5, '#d64545');
      if (f.ex.life) {
        const slow = 1 - wd.precip * 0.35 - wd.snow * 0.3;
        for (const c of cars) {
          c.x += c.v * f.dt * slow;
          if (c.x > w + c.len) c.x = -c.len;
          if (c.x < -c.len) c.x = w + c.len;
          car(g, f, c.x, c.y, c.len, c.col, Math.sign(c.v));
        }
        // aeroplane crossing the sky now and then
        plane.t -= f.dt;
        if (plane.t <= 0 && plane.x < -900 && wd.precip < 0.4) { plane.x = -u * 10; plane.t = 60 + Math.random() * 90; }
        if (plane.x > -900) {
          plane.x += plane.v * f.dt;
          g.fillStyle = f.shade('#e9edf2');
          g.beginPath();
          g.ellipse(plane.x, plane.y, u * 2.4, u * 0.35, -0.05, 0, Math.PI * 2);
          g.fill();
          g.beginPath();
          g.moveTo(plane.x - u * 0.3, plane.y);
          g.lineTo(plane.x - u * 1.2, plane.y + u * 1.4);
          g.lineTo(plane.x + u * 0.4, plane.y);
          g.fill();
          if (plane.x > w + u * 10) plane.x = -999;
        }
      }
    },

    drawLights(g, f) {
      const wd = f.world, u = f.u;
      const lamp = wd.lamp;
      for (const t of towers) {
        const dim = t.layer === 2 ? 1 : t.layer === 1 ? 0.8 : 0.55;
        for (const w of t.wins) {
          const lv = windowLevel(f, w, 0.8);
          if (lv <= 0.01) continue;
          g.globalAlpha = lv * dim;
          g.fillStyle = w.tv ? '#a8d2ff' : '#ffd98a';
          g.fillRect(w.x, w.y, w.w, w.h);
        }
        if (t.beacon) {
          const on = (f.t * 0.8 + t.x) % 2 < 0.35;
          if (on) {
            g.globalAlpha = 1;
            g.globalCompositeOperation = 'lighter';
            drawGlow(g, glows().red, t.beacon.x, t.beacon.y, u * 2.2, 0.95);
            g.globalCompositeOperation = 'source-over';
          }
        }
        if (t.sign !== undefined && lamp > 0.3) {
          const hue = (f.t * 20 + t.sign * 360) % 360;
          g.globalAlpha = smooth(0.3, 0.8, lamp);
          g.fillStyle = `hsl(${hue},85%,62%)`;
          g.fillRect(t.x + t.w * 0.15, t.y - t.h * 0.45, t.w * 0.7, u * 3.4);
          g.globalCompositeOperation = 'lighter';
          drawGlow(g, glows().white, t.x + t.w / 2, t.y - t.h * 0.45 + u * 1.7, t.w * 0.9, 0.22 * lamp);
          g.globalCompositeOperation = 'source-over';
        }
      }
      g.globalAlpha = 1;
      for (const l of lamps) {
        g.fillStyle = '#ffeab0';
        g.globalAlpha = lamp;
        g.fillRect(l.x - l.h * 0.07, l.y - l.h - l.h * 0.03, l.h * 0.14, l.h * 0.05);
        g.globalAlpha = 1;
        glowAt(g, f, l.x, l.y - l.h, l.h * 2.2, 0.85);
      }
      for (const c of cars) {
        const dir = Math.sign(c.v);
        carLights(g, f, c.x, c.y, c.len, dir);
        // wet-road reflections of headlights
        if (wd.wet > 0.2 && lamp > 0.3) {
          g.globalCompositeOperation = 'lighter';
          drawGlow(g, glows().warm, c.x + dir * c.len * 0.4, c.y + u * 1.1, c.len * 0.7, 0.35 * lamp * wd.wet);
          g.globalCompositeOperation = 'source-over';
        }
      }
      if (plane.x > -900 && lamp > 0.3) {
        g.globalCompositeOperation = 'lighter';
        if (Math.floor(f.t * 2) % 2) drawGlow(g, glows().red, plane.x - u * 1.1, plane.y + u * 1.4, u * 1.2, 1);
        drawGlow(g, glows().white, plane.x + u * 2.2, plane.y, u * 1, 0.9);
        g.globalCompositeOperation = 'source-over';
      }
      void mulRGB;
    },
  };
  return sc;
}
