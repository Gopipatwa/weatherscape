import { clamp, hex, mix, rng, smooth, type RGB } from '../core/util';
import type { Frame, Scene } from '../render/types';
import { SNOW, TAU, circle, glitter, glowAt, haze, hills, palm, surf } from './kit';
import { drawGlow, glows } from '../render/sprites';

interface Boat { x: number; y: number; v: number; s: number; sail: boolean; col: string; ph: number }

export function createBeach(): Scene {
  let shore = (x: number) => 0;
  let boats: Boat[] = [];
  let palms: { x: number; y: number; h: number; ph: number }[] = [];
  let umbrellas: { x: number; y: number; c: string }[] = [];
  let light = { x: 0, y: 0, h: 0 };
  let pier = { x: 0, y: 0, len: 0 };
  let lamps: { x: number; y: number }[] = [];

  const sc: Scene = {
    id: 'beach', name: 'Beach & harbor', horizon: 0.5, flyer: 'gull', fireflies: false, fireworks: true, smoke: [],

    layout(f) {
      const r = rng(909);
      const { w, h, u } = f;
      const hz = f.horizon, D = h - hz;
      const base = hz + D * 0.6;
      shore = (x) => base + Math.sin((x / w) * TAU * 1.1 + 0.8) * u * 1.6 + Math.sin((x / w) * TAU * 2.9) * u * 0.6;
      light = { x: w * 0.85, y: hz + D * 0.1, h: u * 22 };
      pier = { x: w * 0.08, y: shore(w * 0.08) + u * 2, len: u * 28 };
      boats = [
        { x: w * 0.3, y: hz + D * 0.2, v: u * 0.8, s: u * 5.5, sail: true, col: '#f7f7f2', ph: 0 },
        { x: w * 0.62, y: hz + D * 0.3, v: -u * 0.5, s: u * 4, sail: true, col: '#f4d35e', ph: 2 },
        { x: w * 0.5, y: hz + D * 0.12, v: u * 0.3, s: u * 3, sail: false, col: '#e0634d', ph: 4 },
      ];
      palms = [
        { x: w * 0.7, y: hz + D * 0.84, h: u * 17, ph: 1 }, { x: w * 0.76, y: hz + D * 0.78, h: u * 13, ph: 3 },
        { x: w * 0.92, y: hz + D * 0.9, h: u * 19, ph: 5 }, { x: w * 0.04, y: hz + D * 0.93, h: u * 16, ph: 2 },
      ];
      umbrellas = [
        { x: w * 0.36, y: hz + D * 0.78, c: '#e63946' }, { x: w * 0.46, y: hz + D * 0.7, c: '#2a9d8f' },
        { x: w * 0.55, y: hz + D * 0.86, c: '#f4a261' },
      ];
      lamps = [0.2, 0.5, 0.8].map((t) => ({ x: pier.x + pier.len * t, y: pier.y }));
      void r;
    },

    drawStatic(g, f) {
      const wd = f.world, { w, h, u } = f;
      const hz = f.horizon, D = h - hz;
      // far island
      hills(g, f, hz - u * 1.2, u * 1.6, 0.7, 2, haze(f, '#6f8f84', 0.5));
      // sea
      const sg = g.createLinearGradient(0, hz, 0, hz + D * 0.65);
      const far = mix(wd.skyHor, [60, 140, 170], 0.45);
      const near = mix([30, 120, 160], [70, 200, 200], 0.55 * wd.daylight);
      sg.addColorStop(0, f.shade(far));
      sg.addColorStop(1, f.shade(mix(near, wd.skyMid, 0.18)));
      g.fillStyle = sg;
      g.fillRect(0, hz, w, D);
      // sand (wet band + dry sand)
      const sand = surf(f, '#e6d3a3');
      for (const [off, c] of [[u * 1.4, mix(sand, [120, 100, 70], 0.28)], [0, sand]] as [number, RGB][]) {
        g.fillStyle = f.shade(c);
        g.beginPath();
        g.moveTo(0, h);
        for (let x = 0; x <= w + 10; x += 10) g.lineTo(x, shore(x) - off + (off ? 0 : u * 1.4));
        g.lineTo(w, h);
        g.fill();
      }
      // lighthouse on rocks
      const L = light;
      g.fillStyle = f.shade('#6b6e75');
      g.beginPath();
      g.moveTo(L.x - L.h * 0.5, L.y + u * 2.2);
      g.lineTo(L.x - L.h * 0.22, L.y - u * 0.5);
      g.lineTo(L.x + L.h * 0.25, L.y - u * 0.8);
      g.lineTo(L.x + L.h * 0.55, L.y + u * 2.2);
      g.fill();
      for (let i = 0; i < 6; i++) {
        const t0 = i / 6, t1 = (i + 1) / 6;
        const w0 = L.h * (0.15 - t0 * 0.07), w1 = L.h * (0.15 - t1 * 0.07);
        g.fillStyle = f.shade(i % 2 ? '#d64545' : '#f6f4ef');
        g.beginPath();
        g.moveTo(L.x - w0, L.y - L.h * t0);
        g.lineTo(L.x + w0, L.y - L.h * t0);
        g.lineTo(L.x + w1, L.y - L.h * t1);
        g.lineTo(L.x - w1, L.y - L.h * t1);
        g.fill();
      }
      g.fillStyle = f.shade('#2b2f36');
      g.fillRect(L.x - L.h * 0.1, L.y - L.h - L.h * 0.02, L.h * 0.2, L.h * 0.02);
      g.fillStyle = f.shade('#a9c8de');
      g.fillRect(L.x - L.h * 0.065, L.y - L.h * 1.1, L.h * 0.13, L.h * 0.09);
      g.fillStyle = f.shade('#d64545');
      g.beginPath();
      g.moveTo(L.x - L.h * 0.095, L.y - L.h * 1.1);
      g.lineTo(L.x, L.y - L.h * 1.2);
      g.lineTo(L.x + L.h * 0.095, L.y - L.h * 1.1);
      g.fill();
      // pier
      g.fillStyle = f.shade(surf(f, '#7a5a3c', 0.7));
      g.fillRect(pier.x, pier.y - u * 0.5, pier.len, u * 0.9);
      for (let x = pier.x; x < pier.x + pier.len; x += u * 3) g.fillRect(x, pier.y, u * 0.5, u * 3);
      for (const l of lamps) { g.fillStyle = f.shade('#3b4048'); g.fillRect(l.x - u * 0.12, l.y - u * 5, u * 0.24, u * 4.6); }
      // umbrellas + towels
      for (const um of umbrellas) {
        g.fillStyle = f.shade('#6b5a40');
        g.fillRect(um.x - u * 0.1, um.y - u * 5, u * 0.2, u * 5);
        g.fillStyle = f.shade(um.c);
        g.beginPath();
        g.ellipse(um.x, um.y - u * 5, u * 3.2, u * 1.5, 0, Math.PI, 0);
        g.fill();
        g.fillStyle = f.shade('#f6f4ef');
        g.beginPath();
        g.ellipse(um.x - u * 1.2, um.y - u * 5 - u * 1.1, u * 0.9, u * 0.5, 0, Math.PI, 0);
        g.fill();
        g.fillStyle = f.shade('#4a90c9');
        g.fillRect(um.x + u * 1.2, um.y + u * 0.4, u * 3.2, u * 1.3);
      }
      void smooth; void hex;
    },

    drawDynamic(g, f) {
      const { w, h, u } = f;
      const hz = f.horizon, D = h - hz;
      const wd = f.world;
      const amp = u * (0.14 + clamp(wd.wind / 45) * 0.45);
      // wave rows, denser near the horizon
      g.strokeStyle = f.shade('#ffffff');
      g.lineWidth = Math.max(1, u * 0.1);
      g.globalAlpha = 0.2 + clamp(wd.wind / 60) * 0.18;
      g.beginPath();
      const rows = 12;
      for (let i = 0; i < rows; i++) {
        const t = Math.pow((i + 1) / (rows + 1), 1.5);
        const y0 = hz + (D * 0.6) * t;
        const a = amp * (0.3 + t * 1.4);
        const sp = 0.7 + t * 0.6;
        for (let x = -10; x <= w + 10; x += 16) {
          const yy = y0 + Math.sin(x * 0.012 * (1.4 - t * 0.5) + f.t * sp + i * 2.1) * a;
          if (x === -10) g.moveTo(x, yy);
          else g.lineTo(x, yy);
        }
      }
      g.stroke();
      g.globalAlpha = 1;
      glitter(g, f, hz + 2, hz + D * 0.5, 0.1);

      // foam where waves meet the sand
      const surge = (Math.sin(f.t * 0.7) * 0.5 + 0.5) * u * (1 + clamp(wd.wind / 40) * 1.4);
      g.fillStyle = f.shade('#ffffff');
      g.globalAlpha = 0.65;
      g.beginPath();
      for (let x = 0; x <= w + 10; x += 10) {
        const y = shore(x) - u * 0.4 - surge * (0.7 + 0.3 * Math.sin(x * 0.02 + f.t));
        if (x === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      for (let x = w + 10; x >= 0; x -= 10) g.lineTo(x, shore(x) + u * 0.5);
      g.fill();
      g.globalAlpha = 1;

      // boats bob and drift
      for (const b of boats) {
        if (f.ex.life) { b.x += b.v * f.dt; if (b.x > w + b.s * 2) b.x = -b.s * 2; if (b.x < -b.s * 2) b.x = w + b.s * 2; }
        const bob = Math.sin(f.t * 1.4 + b.ph) * u * (0.15 + amp / u * 0.5);
        const y = b.y + bob, s = b.s;
        const heel = Math.sin(f.t * 0.9 + b.ph) * 0.04 * (wd.wind / 20);
        g.save();
        g.translate(b.x, y);
        g.rotate(heel);
        g.fillStyle = f.shade(b.sail ? '#5a3d2b' : b.col);
        g.beginPath();
        g.moveTo(-s * 0.6, -s * 0.12);
        g.lineTo(s * 0.6, -s * 0.12);
        g.lineTo(s * 0.42, s * 0.12);
        g.lineTo(-s * 0.42, s * 0.12);
        g.fill();
        if (b.sail) {
          const dir = wd.windX >= 0 ? 1 : -1;
          g.strokeStyle = f.shade('#3b2a20');
          g.lineWidth = Math.max(1, u * 0.18);
          g.beginPath();
          g.moveTo(0, -s * 0.12);
          g.lineTo(0, -s * 1.15);
          g.stroke();
          g.fillStyle = f.shade(b.col);
          g.beginPath();
          g.moveTo(0, -s * 1.1);
          g.quadraticCurveTo(dir * s * (0.4 + wd.wind * 0.004), -s * 0.65, dir * s * 0.5, -s * 0.2);
          g.lineTo(0, -s * 0.2);
          g.fill();
        } else {
          g.fillStyle = f.shade('#f6f4ef');
          g.fillRect(-s * 0.15, -s * 0.42, s * 0.3, s * 0.3);
        }
        g.restore();
      }
      for (const p of palms) palm(g, f, p.x, p.y, p.h, p.ph);
      void circle;
    },

    drawLights(g, f) {
      const L = light;
      const lamp = f.world.lamp;
      const u = f.u;
      // rotating lighthouse beam (projected: sweeps left <-> right)
      const phase = f.t * 0.9;
      const c = Math.cos(phase);
      const lx = L.x, ly = L.y - L.h * 1.05;
      const len = f.w * 1.1 * c;
      g.globalCompositeOperation = 'lighter';
      const grad = g.createLinearGradient(lx, ly, lx + len, ly);
      grad.addColorStop(0, `rgba(255,240,180,${0.5 * lamp * Math.abs(c)})`);
      grad.addColorStop(1, 'rgba(255,240,180,0)');
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(lx, ly - u * 0.5 * Math.abs(c));
      g.lineTo(lx + len, ly - u * (2 + 3 * Math.abs(c)));
      g.lineTo(lx + len, ly + u * (2 + 3 * Math.abs(c)));
      g.lineTo(lx, ly + u * 0.5 * Math.abs(c));
      g.fill();
      drawGlow(g, glows().warm, lx, ly, u * 5, lamp);
      g.globalCompositeOperation = 'source-over';
      for (const l of lamps) {
        g.fillStyle = '#ffeab0';
        g.globalAlpha = lamp;
        circle(g, l.x, l.y - u * 5, u * 0.35);
        g.globalAlpha = 1;
        glowAt(g, f, l.x, l.y - u * 5, u * 5, 0.8);
      }
      for (const b of boats) if (lamp > 0.3) glowAt(g, f, b.x, b.y - b.s * 0.3, u * 3, 0.5);
    },
  };
  return sc;
}
