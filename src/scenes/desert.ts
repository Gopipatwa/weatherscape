import { clamp, hex, mix, rng, smooth, type RGB } from '../core/util';
import type { Frame, Scene } from '../render/types';
import { SNOW, TAU, cactus, circle, glowAt, haze, hills, palm, surf } from './kit';
import { drawGlow, glows } from '../render/sprites';

interface Camel { x: number; y: number; s: number; ph: number }

export function createDesert(): Scene {
  let mesas: { x: number; w: number; h: number; path: Path2D }[] = [];
  let cacti: { x: number; y: number; h: number }[] = [];
  let caravan: Camel[] = [];
  let oasis = { x: 0, y: 0, rx: 0, ry: 0 };
  let palms: { x: number; y: number; h: number; ph: number }[] = [];
  let tent = { x: 0, y: 0, s: 0 };
  let weed = { x: 0, y: 0, rot: 0 };
  let flicker = 0;

  const sc: Scene = {
    id: 'desert', name: 'Desert', horizon: 0.58, flyer: 'eagle', fireflies: false, smoke: [],

    layout(f) {
      const r = rng(1111);
      const { w, h, u } = f;
      const hz = f.horizon, D = h - hz;
      mesas = [];
      for (const [fx, fw, fh] of [[0.12, 0.14, 0.22], [0.3, 0.1, 0.14], [0.78, 0.18, 0.26], [0.92, 0.1, 0.16]]) {
        const mw = w * fw, mh = hz * fh, x = w * fx;
        const p = new Path2D();
        p.moveTo(x - mw * 0.6, hz);
        p.lineTo(x - mw * 0.45, hz - mh * 0.7);
        p.lineTo(x - mw * 0.38, hz - mh);
        p.lineTo(x + mw * 0.36, hz - mh);
        p.lineTo(x + mw * 0.44, hz - mh * 0.55);
        p.lineTo(x + mw * 0.62, hz);
        p.closePath();
        mesas.push({ x, w: mw, h: mh, path: p });
      }
      cacti = [];
      for (let i = 0; i < 7; i++) {
        const y = hz + D * (0.3 + r() * 0.62);
        cacti.push({ x: r() * w, y, h: u * (3 + 6 * ((y - hz) / D) + r() * 2) });
      }
      oasis = { x: w * 0.2, y: hz + D * 0.58, rx: u * 11, ry: u * 2.6 };
      palms = [{ x: oasis.x - u * 8, y: oasis.y - u * 0.5, h: u * 13, ph: 0 }, { x: oasis.x + u * 6, y: oasis.y - u * 1, h: u * 15, ph: 2 }, { x: oasis.x + u * 11, y: oasis.y, h: u * 11, ph: 4 }];
      caravan = [0, 1, 2].map((i) => ({ x: w * 0.9 + i * u * 12, y: hz + D * 0.3, s: u * 6, ph: i * 1.3 }));
      tent = { x: w * 0.72, y: hz + D * 0.8, s: u * 10 };
      weed = { x: -50, y: hz + D * 0.7, rot: 0 };
    },

    drawStatic(g, f) {
      const wd = f.world, { w, h, u } = f;
      const hz = f.horizon, D = h - hz;
      const sand = (c: string, k = 0): RGB => surf(f, mix(hex(c), wd.skyHor, k));
      g.fillStyle = f.shade(sand('#e8bf7c', 0.2));
      g.fillRect(0, hz, w, D);
      // mesas
      for (const m of mesas) {
        g.fillStyle = f.shade(haze(f, '#b5674a', 0.45));
        g.fill(m.path);
        g.save();
        g.clip(m.path);
        g.fillStyle = 'rgba(60,20,20,0.18)';
        g.fillRect(m.x + m.w * 0.1, hz - m.h, m.w, m.h);
        for (let i = 1; i < 5; i++) { g.fillStyle = `rgba(255,220,180,${0.05 + (i % 2) * 0.04})`; g.fillRect(m.x - m.w, hz - (m.h * i) / 5, m.w * 2, m.h / 10); }
        g.restore();
      }
      // dune layers
      hills(g, f, hz - u * 0.3, u * 2.4, 1.2, 0.3, sand('#e2b878', 0.35));
      hills(g, f, hz + D * 0.16, u * 3.4, 1.5, 1.9, sand('#e8bf7c', 0.18));
      hills(g, f, hz + D * 0.42, u * 4.6, 1.1, 3.4, sand('#efc784', 0.06));
      hills(g, f, hz + D * 0.78, u * 3.2, 1.3, 5.1, sand('#f1cd8e'));
      // wind ripples
      g.strokeStyle = f.shade(mix(hex('#c99a5c'), SNOW, wd.snow * 0.8));
      g.globalAlpha = 0.35;
      g.lineWidth = 1;
      g.beginPath();
      for (let i = 0; i < 26; i++) {
        const y = hz + D * (0.2 + ((i * 0.618) % 1) * 0.78);
        const x = ((i * 137.5) % 100) * w * 0.01;
        g.moveTo(x, y);
        g.quadraticCurveTo(x + u * 3, y - u * 0.5, x + u * 7, y);
      }
      g.stroke();
      g.globalAlpha = 1;
      // oasis
      g.fillStyle = f.shade(mix(wd.skyMid, [30, 120, 130], 0.45));
      g.beginPath();
      g.ellipse(oasis.x, oasis.y, oasis.rx, oasis.ry, 0, 0, TAU);
      g.fill();
      g.strokeStyle = f.shade(wd.col.grass);
      g.lineWidth = u * 0.7;
      g.stroke();
      for (const c of cacti) cactus(g, f, c.x, c.y, c.h);
      // tent
      const t = tent;
      g.fillStyle = f.shade('#b8423a');
      g.beginPath();
      g.moveTo(t.x - t.s * 0.6, t.y);
      g.lineTo(t.x, t.y - t.s * 0.62);
      g.lineTo(t.x + t.s * 0.6, t.y);
      g.fill();
      g.fillStyle = f.shade('#3a2a24');
      g.beginPath();
      g.moveTo(t.x - t.s * 0.12, t.y);
      g.lineTo(t.x, t.y - t.s * 0.32);
      g.lineTo(t.x + t.s * 0.12, t.y);
      g.fill();
      void h; void smooth;
    },

    drawDynamic(g, f) {
      const { w, u } = f;
      const hz = f.horizon, D = f.h - hz;
      const wd = f.world;
      for (const p of palms) palm(g, f, p.x, p.y, p.h, p.ph);

      // heat shimmer on hot days
      const heat = smooth(26, 38, wd.temp) * wd.daylight * (1 - wd.cloud * 0.6);
      if (heat > 0.05 && f.ex.extras) {
        g.strokeStyle = 'rgba(255,255,255,0.18)';
        g.lineWidth = Math.max(1, u * 0.12);
        g.globalAlpha = heat;
        g.beginPath();
        for (let k = 0; k < 4; k++) {
          const y = hz + u * (1.4 + k * 1.6);
          for (let x = 0; x <= w; x += 14) {
            const yy = y + Math.sin(x * 0.045 + f.t * 2.2 + k) * u * 0.28;
            if (x === 0) g.moveTo(x, yy);
            else g.lineTo(x, yy);
          }
        }
        g.stroke();
        g.globalAlpha = 1;
      }

      // camel caravan
      if (f.ex.life) {
        const dir = -1;
        for (const c of caravan) {
          const walking = wd.localHour >= 5 && wd.localHour < 21;
          if (walking) { c.x += dir * u * 1.6 * f.dt; c.ph += f.dt * 3.2; } else c.ph = 0.4;
          if (c.x < -c.s * 3) c.x = w + c.s * 3;
          const s = c.s, x = c.x, y = c.y + Math.sin(c.ph * 2) * s * 0.01;
          g.fillStyle = f.shade('#9a6f45');
          g.strokeStyle = f.shade('#8a6038');
          g.lineWidth = Math.max(1.2, s * 0.09);
          g.lineCap = 'round';
          g.beginPath();
          for (let i = 0; i < 4; i++) {
            const lx = x + (i < 2 ? -s * 0.5 : s * 0.42) + (i % 2) * s * 0.12;
            const sw = Math.sin(c.ph + i * 1.6) * s * 0.14;
            g.moveTo(lx, y - s * 0.55);
            g.lineTo(lx + sw, y);
          }
          g.stroke();
          g.beginPath();
          g.ellipse(x, y - s * 0.78, s * 0.62, s * 0.24, 0, 0, TAU);
          g.fill();
          g.beginPath();
          g.ellipse(x - s * 0.15, y - s * 1.06, s * 0.17, s * 0.2, 0, 0, TAU);
          g.ellipse(x + s * 0.22, y - s * 1.04, s * 0.15, s * 0.18, 0, 0, TAU);
          g.fill();
          // neck + head (facing travel direction)
          g.lineWidth = s * 0.13;
          g.beginPath();
          g.moveTo(x + dir * s * 0.55, y - s * 0.85);
          g.quadraticCurveTo(x + dir * s * 0.82, y - s * 1.05, x + dir * s * 0.78, y - s * 1.3);
          g.stroke();
          g.beginPath();
          g.ellipse(x + dir * s * 0.88, y - s * 1.34, s * 0.16, s * 0.09, 0, 0, TAU);
          g.fill();
          if (c.ph > -1) { g.fillStyle = f.shade('#6a3d2a'); g.fillRect(x - s * 0.18, y - s * 1.28, s * 0.3, s * 0.12); }
        }
      }

      // tumbleweed when it is breezy
      if (wd.wind > 14 && f.ex.wind) {
        weed.x += wd.windX * wd.wind * 1.1 * f.dt * (u / 10);
        weed.rot += wd.windX * wd.wind * 0.06 * f.dt;
        if (weed.x > w + 40) weed.x = -40;
        if (weed.x < -40) weed.x = w + 40;
        const hop = Math.abs(Math.sin(f.t * 2.4)) * u * 1.1;
        g.strokeStyle = f.shade('#a07845');
        g.lineWidth = Math.max(1, u * 0.12);
        g.beginPath();
        for (let i = 0; i < 7; i++) {
          const a = weed.rot + (i * TAU) / 7;
          g.moveTo(weed.x, weed.y - hop - u);
          g.quadraticCurveTo(weed.x + Math.cos(a + 1) * u * 0.9, weed.y - hop - u + Math.sin(a + 1) * u * 0.9, weed.x + Math.cos(a) * u * 1.15, weed.y - hop - u + Math.sin(a) * u * 1.15);
        }
        g.stroke();
      }

      // campfire
      const burning = wd.lamp > 0.15 && wd.precip < 0.5;
      if (burning) {
        g.globalAlpha = 0.95;
        for (let i = 0; i < 3; i++) {
          const k = Math.sin(f.t * (8 + i * 2) + i) * 0.5 + 0.5;
          g.fillStyle = i === 0 ? '#ff6a1a' : i === 1 ? '#ff9f1c' : '#ffd23f';
          const x0 = tent.x + tent.s * 1, fh = u * (2.4 + k - i * 0.5), fw = u * (0.9 - i * 0.25);
          g.beginPath();
          g.moveTo(x0 - fw, tent.y);
          g.quadraticCurveTo(x0 + Math.sin(f.t * 6 + i) * fw * 0.5, tent.y - fh * 0.6, x0, tent.y - fh);
          g.quadraticCurveTo(x0 + fw * 0.4, tent.y - fh * 0.5, x0 + fw, tent.y);
          g.fill();
        }
        g.globalAlpha = 1;
      }

      // blowing sand in a gale
      const dust = f.ex.weatherfx ? smooth(24, 48, wd.wind) : 0;
      if (dust > 0.02) {
        g.fillStyle = `rgba(214,170,110,${(dust * 0.32).toFixed(3)})`;
        g.fillRect(0, hz - u * 6, w, D + u * 6);
        g.strokeStyle = `rgba(235,200,150,${(dust * 0.5).toFixed(3)})`;
        g.lineWidth = 1;
        g.beginPath();
        const dir = wd.windX >= 0 ? 1 : -1;
        for (let i = 0; i < 60; i++) {
          const x = (((i * 97.3 + f.t * 160 * dir * (0.5 + (i % 5) * 0.2)) % (w + 80)) + w + 80) % (w + 80) - 40;
          const y = hz + ((i * 53.7) % 100) * 0.01 * D;
          g.moveTo(x, y);
          g.lineTo(x - dir * u * 3, y + u * 0.2);
        }
        g.stroke();
      }
      void clamp; void circle;
    },

    drawLights(g, f) {
      const lamp = f.world.lamp;
      flicker = 0.8 + Math.sin(f.t * 11) * 0.12 + Math.sin(f.t * 17.3) * 0.08;
      if (f.world.precip < 0.5) {
        g.globalCompositeOperation = 'lighter';
        drawGlow(g, glows().warm, tent.x + tent.s, tent.y - f.u, f.u * 9 * flicker, 0.6 * lamp);
        g.globalCompositeOperation = 'source-over';
      }
      glowAt(g, f, tent.x, tent.y - tent.s * 0.15, f.u * 4, 0.4);
    },
  };
  return sc;
}
