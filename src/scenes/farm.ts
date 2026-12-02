import { hex, mix, rng, type RGB } from '../core/util';
import type { Frame, Scene } from '../render/types';
import { SNOW, TAU, circle, cow, drawBld, glowAt, hills, hillY, lampPost, lightWindows, windowLevel, pine, roundTree, surf, turbine, haze, type Bld } from './kit';

interface Cow { x: number; y: number; dir: number; v: number; s: number; ph: number; spot: boolean; pause: number }

export function createFarm(): Scene {
  let barn!: Bld;
  let house!: Bld;
  let silo = { x: 0, y: 0, w: 0, h: 0 };
  let pump = { x: 0, y: 0, h: 0 };
  let turbines: { x: number; y: number; h: number; ph: number; sp: number }[] = [];
  let trees: { x: number; y: number; h: number; pine: boolean; ph: number }[] = [];
  let cows: Cow[] = [];
  let tractor = { x: 0, y: 0, v: 0, s: 0 };
  let hay: { x: number; y: number; s: number }[] = [];
  let fenceY = 0;
  let scare = { x: 0, y: 0, s: 0 };
  let yardLamp = { x: 0, y: 0, h: 0 };

  const sc: Scene = {
    id: 'farm', name: 'Farmland', horizon: 0.58, flyer: 'crow', smoke: [],

    layout(f) {
      const r = rng(505);
      const { w, h, u } = f;
      const hz = f.horizon, D = h - hz;
      sc.smoke = [];
      const bx = w * 0.62, by = hz + D * 0.12;
      barn = { x: bx, y: by, w: u * 15, h: u * 9, wall: '#b8423a', roof: '#6d4c41', kind: 'barn', wins: [
        { x: bx + u * 3, y: by - u * 6.8, w: u * 2, h: u * 2.2, th: 0.3, tv: false },
        { x: bx + u * 10, y: by - u * 6.8, w: u * 2, h: u * 2.2, th: 0.4, tv: false },
      ] };
      silo = { x: bx + u * 17, y: by, w: u * 4.2, h: u * 15 };
      const hx = w * 0.84, hy = hz + D * 0.1;
      house = { x: hx, y: hy, w: u * 11, h: u * 6.2, wall: '#f1e6cf', roof: '#7a5646', kind: 'house', wins: [
        { x: hx + u * 1.2, y: hy - u * 4.4, w: u * 2, h: u * 2.2, th: 0.15, tv: false },
        { x: hx + u * 7.6, y: hy - u * 4.4, w: u * 2, h: u * 2.2, th: 0.25, tv: true },
      ], chimney: { x: hx + u * 8, y: hy - u * 11 } };
      sc.smoke.push({ x: house.chimney!.x, y: house.chimney!.y });
      pump = { x: w * 0.5, y: hz + D * 0.2, h: u * 11 };
      yardLamp = { x: bx - u * 4, y: by + u * 3, h: u * 6 };
      turbines = [];
      for (let i = 0; i < 5; i++) {
        const x = w * (0.04 + i * 0.1 + r() * 0.04);
        turbines.push({ x, y: hillY(f, x, hz - u * 1.5, u * 2.2, 1.4, 1.2) + u * 1.2, h: u * (9 + r() * 4), ph: r() * 6, sp: 0.35 + r() * 0.15 });
      }
      trees = [];
      for (let i = 0; i < w / (u * 12); i++) {
        const y = hz + D * (0.1 + r() * 0.7);
        const x = r() * w;
        if (x > bx - u * 6 && x < bx + u * 22 && y < hz + D * 0.2) continue;
        trees.push({ x, y, h: u * (5 + 8 * ((y - hz) / D) + r() * 3), pine: r() < 0.2, ph: r() * 6 });
      }
      trees.sort((a, b) => a.y - b.y);
      cows = [];
      for (let i = 0; i < 4; i++) {
        cows.push({ x: w * (0.58 + r() * 0.38), y: hz + D * (0.55 + r() * 0.3), dir: r() < 0.5 ? -1 : 1, v: u * (0.6 + r() * 0.5), s: u * 5.5, ph: r() * 6, spot: r() < 0.7, pause: r() * 6 });
      }
      tractor = { x: w * 0.1, y: hz + D * 0.82, v: u * 4.5, s: u * 7 };
      hay = [{ x: w * 0.47, y: hz + D * 0.33, s: u * 3.2 }, { x: w * 0.53, y: hz + D * 0.36, s: u * 2.8 }, { x: w * 0.4, y: hz + D * 0.5, s: u * 3.6 }];
      fenceY = hz + D * 0.7;
      scare = { x: w * 0.22, y: hz + D * 0.42, s: u * 5 };
    },

    drawStatic(g, f) {
      const wd = f.world, { w, h, u } = f;
      const hz = f.horizon, D = h - hz;
      hills(g, f, hz - u * 5, u * 3, 1.1, 0.4, haze(f, '#7ea08c', 0.45));
      hills(g, f, hz - u * 1.4, u * 2.2, 1.4, 1.2, haze(f, wd.col.hill, 0.2));
      const gr = g.createLinearGradient(0, hz, 0, h);
      gr.addColorStop(0, f.shade(wd.col.grassFar));
      gr.addColorStop(1, f.shade(wd.col.grass));
      g.fillStyle = gr;
      g.fillRect(0, hz + 1, w, D);

      // crop rows converge on the horizon
      const vx = w * 0.5;
      const fields: [number, number, RGB, RGB][] = [
        [-w * 0.9, w * 0.34, surf(f, wd.pal.crop), surf(f, mix(wd.pal.crop, wd.pal.grass, 0.45))],
        [w * 0.66, w * 1.9, surf(f, mix(wd.pal.crop, [200, 150, 60], 0.35)), surf(f, mix(wd.pal.crop, wd.pal.grass, 0.55))],
      ];
      for (const [a0, a1, c0, c1] of fields) {
        const n = 16;
        for (let i = 0; i < n; i++) {
          const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1)) / n;
          const t0 = 0.12, t1 = 0.66;
          g.fillStyle = f.shade(i % 2 ? c0 : c1);
          g.beginPath();
          g.moveTo(vx + (a - vx) * t0, hz + D * t0);
          g.lineTo(vx + (b - vx) * t0, hz + D * t0);
          g.lineTo(vx + (b - vx) * t1, hz + D * t1);
          g.lineTo(vx + (a - vx) * t1, hz + D * t1);
          g.fill();
        }
      }
      // dirt track between fields
      g.fillStyle = f.shade(surf(f, '#bda27c'));
      g.beginPath();
      g.moveTo(w * 0.45, hz + D * 0.12);
      g.lineTo(w * 0.57, hz + D * 0.12);
      g.lineTo(w * 0.7, h);
      g.lineTo(w * 0.3, h);
      g.fill();

      // fence
      g.strokeStyle = f.shade(surf(f, '#e8dcc4', 0.6));
      g.lineWidth = Math.max(1, u * 0.3);
      for (const k of [0.9, 1.9]) {
        g.beginPath();
        g.moveTo(0, fenceY - u * k);
        g.lineTo(w, fenceY - u * k);
        g.stroke();
      }
      g.fillStyle = f.shade(surf(f, '#d8c9a8', 0.6));
      for (let x = u; x < w; x += u * 5) g.fillRect(x, fenceY - u * 2.4, u * 0.5, u * 2.4);

      // farm buildings
      drawBld(g, f, barn);
      g.fillStyle = f.shade('#f4efe4');
      g.fillRect(barn.x + barn.w * 0.36, barn.y - barn.h * 0.62, barn.w * 0.28, barn.h * 0.62);
      g.strokeStyle = f.shade('#b8423a');
      g.lineWidth = Math.max(1, u * 0.25);
      g.strokeRect(barn.x + barn.w * 0.36, barn.y - barn.h * 0.62, barn.w * 0.28, barn.h * 0.62);
      g.beginPath();
      g.moveTo(barn.x + barn.w * 0.36, barn.y - barn.h * 0.62);
      g.lineTo(barn.x + barn.w * 0.64, barn.y);
      g.moveTo(barn.x + barn.w * 0.64, barn.y - barn.h * 0.62);
      g.lineTo(barn.x + barn.w * 0.36, barn.y);
      g.stroke();
      g.fillStyle = f.shade('#c9ced4');
      g.fillRect(silo.x, silo.y - silo.h, silo.w, silo.h);
      g.fillStyle = f.shade(surf(f, '#9aa2ab'));
      g.beginPath();
      g.ellipse(silo.x + silo.w / 2, silo.y - silo.h, silo.w / 2, silo.w * 0.45, 0, Math.PI, 0);
      g.fill();
      drawBld(g, f, house);
      lampPost(g, f, yardLamp.x, yardLamp.y, yardLamp.h);
      // haystacks
      for (const hs of hay) {
        g.fillStyle = f.shade(surf(f, '#d9b54f', 0.8));
        g.beginPath();
        g.ellipse(hs.x, hs.y - hs.s * 0.5, hs.s * 0.8, hs.s * 0.6, 0, Math.PI, 0);
        g.rect(hs.x - hs.s * 0.8, hs.y - hs.s * 0.5, hs.s * 1.6, hs.s * 0.5);
        g.fill();
      }
      // scarecrow
      g.strokeStyle = f.shade('#6b4f3a');
      g.lineWidth = Math.max(1, u * 0.3);
      g.beginPath();
      g.moveTo(scare.x, scare.y);
      g.lineTo(scare.x, scare.y - scare.s);
      g.moveTo(scare.x - scare.s * 0.45, scare.y - scare.s * 0.72);
      g.lineTo(scare.x + scare.s * 0.45, scare.y - scare.s * 0.72);
      g.stroke();
      g.fillStyle = f.shade('#c9a24a');
      circle(g, scare.x, scare.y - scare.s * 1.08, scare.s * 0.14);
      g.fillStyle = f.shade('#7a5a35');
      g.fillRect(scare.x - scare.s * 0.2, scare.y - scare.s * 1.28, scare.s * 0.4, scare.s * 0.07);
      void TAU;
    },

    drawDynamic(g, f) {
      const { u } = f;
      const wd = f.world;
      for (const t of turbines) turbine(g, f, t.x, t.y, t.h, t.sp, t.ph);

      // water-pump windmill: many-bladed wheel + tail vane
      const p = pump;
      g.strokeStyle = f.shade('#5c636b');
      g.lineWidth = Math.max(1, u * 0.28);
      g.beginPath();
      g.moveTo(p.x - p.h * 0.17, p.y);
      g.lineTo(p.x - p.h * 0.05, p.y - p.h);
      g.moveTo(p.x + p.h * 0.17, p.y);
      g.lineTo(p.x + p.h * 0.05, p.y - p.h);
      for (let i = 1; i < 5; i++) {
        const yy = p.y - (p.h * i) / 5;
        g.moveTo(p.x - p.h * (0.17 - i * 0.024), yy);
        g.lineTo(p.x + p.h * (0.17 - i * 0.024), yy);
      }
      g.stroke();
      const rot = f.ex.wind ? wd.fan * 1.4 : 0.3;
      g.strokeStyle = f.shade('#9aa3ab');
      g.lineWidth = Math.max(1, u * 0.18);
      g.beginPath();
      for (let i = 0; i < 14; i++) {
        const a = rot + (i * TAU) / 14;
        g.moveTo(p.x, p.y - p.h);
        g.lineTo(p.x + Math.cos(a) * p.h * 0.3, p.y - p.h + Math.sin(a) * p.h * 0.3);
      }
      g.stroke();
      g.beginPath();
      g.arc(p.x, p.y - p.h, p.h * 0.3, 0, TAU);
      g.stroke();
      g.strokeStyle = f.shade('#b8423a');
      g.lineWidth = Math.max(1.5, u * 0.5);
      g.beginPath();
      g.moveTo(p.x, p.y - p.h);
      g.lineTo(p.x + (wd.windX >= 0 ? 1 : -1) * p.h * 0.45, p.y - p.h + p.h * 0.02);
      g.stroke();

      for (const t of trees) (t.pine ? pine : roundTree)(g, f, t.x, t.y, t.h, t.ph);

      if (f.ex.life) {
        for (const c of cows) {
          c.ph += f.dt * 2;
          c.pause -= f.dt;
          if (c.pause > 0) {
            // grazing: head bob only
          } else {
            c.x += c.dir * c.v * f.dt;
            if (c.x < f.w * 0.5 || c.x > f.w * 0.98) c.dir *= -1;
            if (Math.random() < f.dt * 0.1) c.pause = 3 + Math.random() * 6;
          }
          cow(g, f, c.x, c.y, c.s, c.dir, c.ph * (c.pause > 0 ? 0.5 : 1.5), c.spot);
        }
        // tractor
        const t = tractor;
        const shift = wd.localHour >= 7 && wd.localHour < 19 && wd.precip < 0.6;
        if (shift) t.x += t.v * f.dt;
        if (t.x > f.w + t.s * 2) t.x = -t.s * 2;
        const s = t.s;
        g.fillStyle = f.shade('#2e7d32');
        g.fillRect(t.x - s * 0.45, t.y - s * 0.7, s * 0.7, s * 0.35);
        g.fillRect(t.x + s * 0.05, t.y - s * 1.05, s * 0.35, s * 0.7);
        g.fillStyle = f.shade('#a9c8de');
        g.fillRect(t.x + s * 0.1, t.y - s * 0.98, s * 0.25, s * 0.28);
        g.fillStyle = f.shade('#1d1f23');
        circle(g, t.x - s * 0.3, t.y - s * 0.22, s * 0.22);
        circle(g, t.x + s * 0.3, t.y - s * 0.16, s * 0.15);
      }
    },

    drawLights(g, f) {
      lightWindows(g, f, barn.wins);
      lightWindows(g, f, house.wins);
      g.fillStyle = '#ffe9a8';
      g.globalAlpha = f.world.lamp;
      circle(g, yardLamp.x, yardLamp.y - yardLamp.h, yardLamp.h * 0.07);
      g.globalAlpha = 1;
      glowAt(g, f, yardLamp.x, yardLamp.y - yardLamp.h, yardLamp.h * 2.4, 0.9);
      glowAt(g, f, barn.x + barn.w / 2, barn.y - barn.h * 0.7, f.u * 5, 0.5);
      for (const w of house.wins) glowAt(g, f, w.x + w.w / 2, w.y + w.h / 2, f.u * 3, 0.3 * windowLevel(f, w));
      void hex;
    },
  };
  return sc;
}
