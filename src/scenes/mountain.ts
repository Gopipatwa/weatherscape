import { clamp, mix, rng, smooth, type RGB } from '../core/util';
import type { Frame, Scene } from '../render/types';
import { SNOW, TAU, circle, drawBld, glitter, glowAt, haze, hills, hillY, lightWindows, windowLevel, pine, surf, turbine, type Bld } from './kit';
import { drawGlow, glows } from '../render/sprites';

interface Peak { pts: [number, number][]; path: Path2D; apexX: number; apexY: number; baseL: number; baseR: number }

export function createMountain(): Scene {
  let peaks: Peak[] = [];
  let cabin!: Bld;
  let pines: { x: number; y: number; h: number; ph: number }[] = [];
  let turbines: { x: number; y: number; h: number; ph: number }[] = [];
  let boat = { x: 0, y: 0, v: 0 };
  let camp = { x: 0, y: 0 };
  let lake = { y0: 0, y1: 0 };

  const sc: Scene = {
    id: 'mountain', name: 'Mountain lake', horizon: 0.5, flyer: 'eagle', smoke: [],

    layout(f) {
      const r = rng(707);
      const { w, h, u } = f;
      const hz = f.horizon, D = h - hz;
      sc.smoke = [];
      peaks = [];
      const defs: [number, number, number][] = [[0.18, 0.5, 0.6], [0.5, 0.78, 0.7], [0.82, 0.58, 0.55], [0.34, 0.34, 0.42], [0.68, 0.38, 0.46]];
      for (const [cx, hh, ww] of defs) {
        const ax = w * cx, ay = hz - hz * hh * 0.95, half = w * ww * 0.5;
        const pts: [number, number][] = [[ax - half, hz]];
        const n = 18;
        for (let i = 1; i < n; i++) {
          const t = i / n; // 0..1 left to right
          const tri = 1 - Math.abs(t - 0.5) * 2; // 0 at edges, 1 at apex
          const j = (r() - 0.5) * 0.09 * hz * Math.sin(Math.PI * tri);
          pts.push([ax - half + 2 * half * t + (r() - 0.5) * u * 1.5, hz - (hz - ay) * Math.pow(tri, 0.92) + j]);
        }
        pts.push([ax + half, hz]);
        const path = new Path2D();
        pts.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
        path.closePath();
        peaks.push({ pts, path, apexX: ax, apexY: ay, baseL: ax - half, baseR: ax + half });
      }
      lake = { y0: hz, y1: hz + D * 0.4 };
      cabin = { x: w * 0.76, y: hz + D * 0.5, w: u * 11, h: u * 6, wall: '#a9744a', roof: '#5b3f33', kind: 'house', wins: [
        { x: w * 0.76 + u * 1.3, y: hz + D * 0.5 - u * 4.2, w: u * 2.2, h: u * 2.2, th: 0.1, tv: false },
        { x: w * 0.76 + u * 7.4, y: hz + D * 0.5 - u * 4.2, w: u * 2.2, h: u * 2.2, th: 0.2, tv: false },
      ], chimney: { x: w * 0.76 + u * 8.4, y: hz + D * 0.5 - u * 10.8 } };
      sc.smoke.push({ x: cabin.chimney!.x, y: cabin.chimney!.y });
      pines = [];
      const n = Math.round(w / (u * 4.5));
      for (let i = 0; i < n; i++) {
        const x = r() * w * 1.05;
        const side = x < w * 0.3 || x > w * 0.72;
        const y = side ? hz + D * (0.38 + r() * 0.55) : hz + D * (0.42 + r() * 0.12);
        if (!side && r() < 0.5) continue;
        if (x > cabin.x - u * 4 && x < cabin.x + cabin.w + u * 4 && y < hz + D * 0.72) continue;
        pines.push({ x, y, h: u * (7 + 14 * ((y - hz) / D) + r() * 4), ph: r() * 6 });
      }
      pines.sort((a, b) => a.y - b.y);
      turbines = [0.12, 0.2, 0.3].map((fx, i) => ({ x: w * fx, y: hz - u * 0.5, h: u * 4.5, ph: i * 2 }));
      boat = { x: w * 0.3, y: hz + D * 0.24, v: u * 0.6 };
      camp = { x: w * 0.2, y: hz + D * 0.78 };
    },

    drawStatic(g, f) {
      const wd = f.world, { w, h, u } = f;
      const hz = f.horizon, D = h - hz;
      const b = wd.seasonBlend;
      const winter = (b.to === 0 ? b.t : 0) + (b.from === 0 ? 1 - b.t : 0);
      const cap = clamp(0.2 + winter * 0.3 + wd.snow * 0.25, 0, 0.8);

      // ground under lake + shoreline
      g.fillStyle = f.shade(wd.col.grass);
      g.fillRect(0, hz, w, D);

      // distant peaks (back to front)
      const order = [3, 4, 0, 2, 1];
      for (let oi = 0; oi < order.length; oi++) {
        const pk = peaks[order[oi]];
        const far = oi < 2 ? 0.5 : 0.3 - oi * 0.04;
        const rock = haze(f, mix([112, 124, 150], [92, 100, 125], oi / 4), far);
        g.fillStyle = f.shade(rock);
        g.fill(pk.path);
        g.save();
        g.clip(pk.path);
        // shaded side
        g.fillStyle = 'rgba(10,20,50,0.2)';
        g.beginPath();
        g.moveTo(pk.apexX, pk.apexY);
        g.lineTo(pk.baseR + u * 4, hz);
        g.lineTo(pk.apexX + (pk.baseR - pk.apexX) * 0.1, hz);
        g.closePath();
        g.fill();
        // snow cap with a ragged lower edge
        const snowY = pk.apexY + (hz - pk.apexY) * cap;
        g.fillStyle = f.shade(haze(f, SNOW, far * 0.6));
        g.beginPath();
        g.moveTo(pk.baseL, pk.apexY - 5);
        g.lineTo(pk.baseL, snowY);
        const seg = 22;
        for (let i = 1; i <= seg; i++) {
          const x = pk.baseL + ((pk.baseR - pk.baseL) * i) / seg;
          g.lineTo(x, snowY + (i % 2 ? 1 : -1) * u * 1.4 + Math.sin(i * 2.7) * u * 1.8);
        }
        g.lineTo(pk.baseR, pk.apexY - 5);
        g.closePath();
        g.fill();
        g.restore();
      }

      // forested ridge
      hills(g, f, hz - u * 0.8, u * 1.6, 2.4, 0.6, haze(f, wd.col.pine, 0.3));
      // lake with mirrored peaks
      const lg = g.createLinearGradient(0, lake.y0, 0, lake.y1);
      const top = mix(wd.skyHor, [40, 100, 140], 0.35), bot = mix(wd.skyMid, [18, 62, 98], 0.6);
      lg.addColorStop(0, f.shade(top));
      lg.addColorStop(1, f.shade(bot));
      g.fillStyle = lg;
      g.fillRect(0, lake.y0, w, lake.y1 - lake.y0);
      g.save();
      g.beginPath();
      g.rect(0, lake.y0, w, lake.y1 - lake.y0);
      g.clip();
      g.translate(0, 2 * hz);
      g.scale(1, -1);
      g.globalAlpha = 0.33;
      for (const i of order) {
        g.fillStyle = f.shade(haze(f, [90, 100, 125], 0.35));
        g.fill(peaks[i].path);
      }
      g.restore();
      g.globalAlpha = 1;
      if (wd.snow > 0.6) { g.fillStyle = f.shade(SNOW); g.globalAlpha = (wd.snow - 0.6) * 1.2; g.fillRect(0, lake.y0, w, lake.y1 - lake.y0); g.globalAlpha = 1; }

      // near shore meadow
      hills(g, f, lake.y1 - u * 1.2, u * 1.4, 1.8, 3, wd.col.grassFar);
      hills(g, f, hz + D * 0.62, u * 2.4, 1.2, 5, wd.col.grass);
      g.fillStyle = f.shade(surf(f, '#8c6f4e'));
      g.fillRect(cabin.x - u * 2, cabin.y, cabin.w + u * 4, u * 0.4); // deck
      drawBld(g, f, cabin);
      // logs by the fire
      g.fillStyle = f.shade('#5c4033');
      g.beginPath();
      g.ellipse(camp.x, camp.y, u * 2, u * 0.5, 0, 0, TAU);
      g.fill();
      void circle; void smooth;
    },

    drawDynamic(g, f) {
      const { u, w, h } = f;
      const hz = f.horizon;
      const wd = f.world;
      // ridge turbines
      for (const t of turbines) turbine(g, f, t.x, t.y, t.h, 0.4, t.ph);

      // lake ripples + sun/moon glitter
      g.save();
      g.beginPath();
      g.rect(0, lake.y0 + 1, w, lake.y1 - lake.y0 - u);
      g.clip();
      g.strokeStyle = f.shade('#ffffff');
      g.lineWidth = 1;
      g.globalAlpha = 0.14 + wd.wind * 0.003;
      g.beginPath();
      const amp = u * (0.1 + wd.wind * 0.012);
      for (let row = 0; row < 7; row++) {
        const y = lake.y0 + ((lake.y1 - lake.y0) * (row + 1)) / 8;
        for (let x = 0; x <= w; x += 22) {
          const yy = y + Math.sin(x * 0.03 + f.t * 0.9 + row * 1.7) * amp;
          if (x === 0) g.moveTo(x, yy);
          else g.lineTo(x, yy);
        }
      }
      g.stroke();
      g.globalAlpha = 1;
      glitter(g, f, lake.y0 + 2, lake.y1 - u, 0.1);
      g.restore();

      // rowing boat
      if (f.ex.life) {
        boat.x += boat.v * f.dt;
        if (boat.x > w + u * 6) boat.x = -u * 6;
        const by = boat.y + Math.sin(f.t * 1.3) * u * 0.2;
        g.fillStyle = f.shade('#6b4a35');
        g.beginPath();
        g.moveTo(boat.x - u * 2.2, by - u * 0.6);
        g.lineTo(boat.x + u * 2.2, by - u * 0.6);
        g.lineTo(boat.x + u * 1.4, by + u * 0.2);
        g.lineTo(boat.x - u * 1.4, by + u * 0.2);
        g.fill();
        g.fillStyle = f.shade('#d9534f');
        circle(g, boat.x, by - u * 1.1, u * 0.35);
      }

      for (const p of pines) pine(g, f, p.x, p.y, p.h, p.ph);

      // campfire (flames are dynamic)
      const fl = f.world.lamp > 0.15 || wd.temp < 8;
      if (fl && wd.precip < 0.5) {
        for (let i = 0; i < 4; i++) {
          const k = Math.sin(f.t * (7 + i * 2.3) + i * 1.9) * 0.5 + 0.5;
          g.fillStyle = i < 2 ? '#ff7a1a' : '#ffd23f';
          g.globalAlpha = 0.9;
          g.beginPath();
          const fw = u * (1.1 - i * 0.2), fh = u * (2.8 + k * 1.2 - i * 0.4);
          g.moveTo(camp.x - fw, camp.y);
          g.quadraticCurveTo(camp.x - fw * 0.3 + Math.sin(f.t * 6 + i) * fw * 0.4, camp.y - fh * 0.6, camp.x + Math.sin(f.t * 5 + i) * fw * 0.3, camp.y - fh);
          g.quadraticCurveTo(camp.x + fw * 0.3, camp.y - fh * 0.6, camp.x + fw, camp.y);
          g.fill();
        }
        g.globalAlpha = 1;
      }
      void h; void hz; void hillY;
    },

    drawLights(g, f) {
      lightWindows(g, f, cabin.wins);
      for (const w of cabin.wins) glowAt(g, f, w.x + w.w / 2, w.y + w.h / 2, f.u * 3.2, 0.35 * windowLevel(f, w));
      const fire = Math.max(f.world.lamp, clamp((8 - f.world.temp) / 8));
      if (f.world.precip < 0.5) {
        g.globalCompositeOperation = 'lighter';
        drawGlow(g, glows().warm, camp.x, camp.y - f.u, f.u * (7 + Math.sin(f.t * 9) * 0.6), 0.55 * fire);
        g.globalCompositeOperation = 'source-over';
      }
    },
  };
  return sc;
}
