import { clamp, hex, mix, mulRGB, rng, type RGB } from '../core/util';
import type { Frame, Scene } from '../render/types';
import { SNOW, TAU, circle, drawBld, glowAt, hills, lampPost, lightWindows, windowLevel, pine, person, roundTree, windmill, type Bld, type Win } from './kit';

const WALLS = ['#ecdcbc', '#f3e8d2', '#dcbd9e', '#d3dbe0', '#ebcba2', '#e9d2b0'];
const ROOFS = ['#b5523b', '#8a4b3a', '#6b6f7a', '#a8603f', '#9a4a42'];
const AWNINGS = ['#e63946', '#2a9d8f', '#f4a261', '#4a90c9'];

interface Row { base: number; scale: number; haze: number; gap: [number, number] }
const ROWS: Row[] = [
  { base: 0.04, scale: 0.6, haze: 0.28, gap: [1, 4] },
  { base: 0.16, scale: 0.86, haze: 0.1, gap: [1.5, 6] },
  { base: 0.33, scale: 1.12, haze: 0, gap: [7, 20] },
];

interface Tree { x: number; y: number; h: number; pine: boolean; ph: number }
interface Walker { x: number; y: number; v: number; col: string; ph: number; stand: boolean }
interface House extends Bld { row: number }
interface Church { x: number; y: number; w: number; h: number; towerW: number; towerH: number; wins: Win[] }

export function createVillage(): Scene {
  let houses: House[] = [];
  let church!: Church;
  let trees: Tree[] = [];
  let walkers: Walker[] = [];
  let lamps: { x: number; y: number; h: number }[] = [];
  let stalls: { x: number; y: number; c: string }[] = [];
  let plots: { x: number; y: number; w: number; h: number; c: string }[] = [];
  let hens: { x: number; y: number; ph: number }[] = [];
  let well = { x: 0, y: 0 };
  let mill = { x: 0, y: 0, h: 0 };
  let road = { x0: 0, y0: 0, cx: 0, cy: 0, x1: 0, y1: 0, wBot: 0, wTop: 0 };
  let pond = { x: 0, y: 0, rx: 0, ry: 0 };
  let cart = { x: 0, y: 0, ph: 0, wheel: 0 };
  let flowers: { x: number; y: number; c: string }[] = [];

  const roadPt = (t: number): [number, number, number] => {
    const a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t;
    return [a * road.x0 + b * road.cx + c * road.x1, a * road.y0 + b * road.cy + c * road.y1, road.wBot + (road.wTop - road.wBot) * t];
  };

  const sc: Scene = {
    id: 'village', name: 'Village', horizon: 0.62, flyer: 'crow', fireworks: true, smoke: [],

    layout(f) {
      const r = rng(101);
      const { w, h, u } = f;
      const hz = f.horizon, D = h - hz;
      houses = []; trees = []; walkers = []; lamps = []; flowers = []; stalls = []; plots = []; hens = [];
      sc.smoke = [];
      mill = { x: w * 0.86, y: hz + D * 0.05, h: u * 16 };
      road = { x0: w * 0.36, y0: h + u, cx: w * 0.62, cy: hz + D * 0.72, x1: w * 0.5, y1: hz + D * 0.4, wBot: u * 8, wTop: u * 1.2 };
      pond = { x: w * 0.12, y: hz + D * 0.86, rx: u * 10, ry: u * 2.4 };
      const cw = u * 11, ch = u * 8;
      church = { x: w * 0.3 - cw / 2, y: hz + D * 0.17, w: cw, h: ch, towerW: u * 5, towerH: u * 17, wins: [] };
      for (const dx of [0.2, 0.62]) church.wins.push({ x: church.x + cw * dx, y: church.y - ch * 0.7, w: u * 1.7, h: u * 3.2, th: 0.05, tv: false });
      church.wins.push({ x: church.x - church.towerW + u * 1.5, y: church.y - church.towerH * 0.84, w: u * 2, h: u * 2, th: 0.02, tv: false }); // clock
      well = { x: w * 0.57, y: hz + D * 0.6 };

      ROWS.forEach((row, ri) => {
        let x = -u * 2 * row.scale;
        while (x < w + u * 2) {
          const bw = u * row.scale * (10 + r() * 6);
          const bh = u * row.scale * (6 + r() * 3.2);
          const by = hz + D * (row.base + r() * 0.035);
          const cx = x + bw / 2;
          const gap = u * row.scale * (row.gap[0] + r() * (row.gap[1] - row.gap[0]));
          const blocked =
            Math.abs(cx - mill.x) < u * 24 ||
            (ri < 2 && Math.abs(cx - (church.x + cw / 2 - church.towerW / 2)) < cw / 2 + church.towerW + bw / 2 + u) ||
            (ri === 2 && Math.abs(cx - road.x1) < u * 11) ||
            (ri === 2 && cx > w * 0.6 && cx < w * 0.8 && false);
          if (blocked) { x += bw + gap; continue; }
          const wins: Win[] = [0.15, 0.65].map((fx) => ({
            x: x + bw * fx, y: by - bh * 0.72, w: bw * 0.2, h: bh * 0.3, th: 0.08 + r() * 0.84, tv: r() < 0.15,
          }));
          const b: House = { row: ri, x, y: by, w: bw, h: bh, wall: WALLS[Math.floor(r() * WALLS.length)], roof: ROOFS[Math.floor(r() * ROOFS.length)], kind: 'house', wins };
          if (r() < 0.65) {
            b.chimney = { x: x + bw * (0.68 + r() * 0.12), y: by - bh - bw * 0.3 };
            sc.smoke.push({ x: b.chimney.x, y: b.chimney.y });
          }
          houses.push(b);
          x += bw + gap;
        }
      });
      houses.sort((a, b) => a.y - b.y);

      // trees: only in real gaps, or well in front of the houses. Never on/behind a house.
      const clearOfHouses = (tx: number, ty: number, tw: number): boolean => {
        for (const b of houses) {
          if (Math.abs(tx - (b.x + b.w / 2)) < b.w / 2 + tw && ty < b.y + D * 0.15) return false;
        }
        const cxm = church.x + church.w / 2;
        if (Math.abs(tx - cxm) < church.w / 2 + church.towerW + tw && ty < church.y + D * 0.15) return false;
        if (Math.abs(tx - mill.x) < u * 12 && ty < mill.y + D * 0.15) return false;
        return true;
      };
      const n = Math.round(w / (u * 7));
      for (let i = 0; i < n * 3 && trees.length < n; i++) {
        const ty = hz + D * (0.03 + r() * 0.95);
        const tx = r() * w;
        const th = u * (4.5 + 8 * ((ty - hz) / D) + r() * 3);
        if (!clearOfHouses(tx, ty, th * 0.35)) continue;
        const [rx, , rw] = roadPt(clamp((road.y0 - ty) / (road.y0 - road.y1)));
        if (ty > road.y1 && Math.abs(tx - rx) < rw + u * 3) continue;
        if (Math.hypot(tx - well.x, ty - well.y) < u * 6) continue;
        // keep the market square, gardens and hen yard open
        const ny = (ty - hz) / D;
        if (tx > w * 0.58 && tx < w * 0.84 && ny > 0.42 && ny < 0.76) continue;
        if (tx > w * 0.01 && tx < w * 0.33 && ny > 0.48 && ny < 0.8) continue;
        if (tx > w * 0.27 && tx < w * 0.44 && ny > 0.6 && ny < 0.8) continue;
        if (Math.hypot((tx - pond.x) / pond.rx, (ty - pond.y) / (pond.ry * 2)) < 1.3) continue;
        trees.push({ x: tx, y: ty, h: th, pine: r() < 0.28, ph: r() * 6 });
      }
      trees.sort((a, b) => a.y - b.y);

      // market square next to the road
      stalls = [0, 1, 2].map((i) => ({ x: w * 0.66 + i * u * 9, y: hz + D * (0.55 + (i % 2) * 0.04), c: AWNINGS[(i + 1) % 4] }));
      // vegetable gardens front-left
      for (let i = 0; i < 4; i++) plots.push({ x: w * 0.04 + (i % 2) * u * 13, y: hz + D * (0.56 + Math.floor(i / 2) * 0.1), w: u * 11, h: u * 2.2, c: i % 2 ? '#7aa84a' : '#8b6b4a' });
      hens = [0, 1, 2, 3, 4].map((i) => ({ x: w * 0.32 + i * u * 2.3 + r() * u, y: hz + D * (0.7 + r() * 0.05), ph: r() * 6 }));

      walkers = [
        { x: w * 0.3, y: hz + D * 0.76, v: u * 1.1, col: '#c0504d', ph: 0, stand: false },
        { x: w * 0.62, y: hz + D * 0.9, v: -u * 0.9, col: '#4a7bb5', ph: 2, stand: false },
        { x: w * 0.74, y: hz + D * 0.52, v: u * 0.7, col: '#d9a441', ph: 4, stand: false },
        { x: stalls[0].x + u * 2.5, y: stalls[0].y + u * 1.2, v: 0, col: '#8e5ea2', ph: 1, stand: true },
        { x: stalls[1].x - u * 2.5, y: stalls[1].y + u * 1.4, v: 0, col: '#3a9d6a', ph: 3, stand: true },
        { x: w * 0.1, y: hz + D * 0.66, v: u * 0.5, col: '#d46a6a', ph: 5, stand: false },
      ];
      cart = { x: -u * 8, y: hz + D * 0.68, ph: 0, wheel: 0 };
      for (const t of [0.12, 0.35, 0.58]) {
        const [px, py, pw] = roadPt(t);
        lamps.push({ x: px + pw * 1.05, y: py, h: u * (5 - t * 2.5) });
      }
      for (let i = 0; i < 90; i++) flowers.push({ x: r() * w, y: hz + D * (0.45 + r() * 0.55), c: ['#ffffff', '#ffd23f', '#ff6f91', '#c77dff'][Math.floor(r() * 4)] });
    },

    drawStatic(g, f) {
      const wd = f.world, { w, h, u } = f;
      const hz = f.horizon, D = h - hz;
      const far: RGB = mix(hex('#8da9c4'), wd.skyHor, 0.4);
      hills(g, f, hz - u * 7, u * 4.5, 1.3, 0.8, mix(far, SNOW, wd.snow * 0.5));
      hills(g, f, hz - u * 2.2, u * 3.4, 2, 2.2, wd.col.hill);
      const gr = g.createLinearGradient(0, hz, 0, h);
      gr.addColorStop(0, f.shade(wd.col.grassFar));
      gr.addColorStop(1, f.shade(wd.col.grass));
      g.fillStyle = gr;
      g.fillRect(0, hz + 1, w, D);
      hills(g, f, hz + D * 0.3, u * 1.6, 2.6, 4, mulRGB(wd.col.grass, [0.96, 0.98, 0.96]));

      // dirt road
      const dirt = mix(hex('#cdb48a'), SNOW, wd.snow * 0.9);
      const dk = 1 - wd.wet * 0.25;
      g.fillStyle = f.shade(mulRGB(dirt, [dk, dk, dk]));
      g.beginPath();
      const N = 24;
      for (let i = 0; i <= N; i++) { const [x, y, rw] = roadPt(i / N); g[i ? 'lineTo' : 'moveTo'](x - rw, y); }
      for (let i = N; i >= 0; i--) { const [x, y, rw] = roadPt(i / N); g.lineTo(x + rw, y); }
      g.fill();
      // market square (packed earth)
      g.fillStyle = f.shade(mulRGB(dirt, [dk * 0.96, dk * 0.96, dk * 0.96]));
      g.beginPath();
      g.ellipse(w * 0.7, hz + D * 0.6, u * 17, u * 3.6, 0, 0, TAU);
      g.fill();

      // pond
      g.fillStyle = f.shade(mulRGB(mix(wd.skyHor, wd.skyMid, 0.5), [0.85, 0.95, 1]));
      g.beginPath();
      g.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, TAU);
      g.fill();
      if (wd.snow > 0.5) { g.strokeStyle = f.shade(SNOW); g.lineWidth = u * 0.5; g.stroke(); }

      // gardens
      for (const p of plots) {
        g.fillStyle = f.shade(mix(hex(p.c), SNOW, wd.snow * 0.85));
        g.fillRect(p.x, p.y, p.w, p.h);
        g.strokeStyle = f.shade('#d8c9a8');
        g.lineWidth = Math.max(1, u * 0.18);
        g.strokeRect(p.x - u * 0.4, p.y - u * 0.4, p.w + u * 0.8, p.h + u * 0.8);
        if (wd.snow < 0.4) {
          g.fillStyle = f.shade('#4f9a3c');
          for (let x = p.x + u * 0.6; x < p.x + p.w; x += u * 1.4) circle(g, x, p.y + p.h * 0.5, u * 0.45);
        }
      }

      // houses back-to-front (church slotted in with the middle row)
      let churchDrawn = false;
      for (const b of houses) {
        if (!churchDrawn && b.y > church.y) { drawChurch(g, f); churchDrawn = true; }
        const row = ROWS[b.row];
        const k = row.haze;
        drawBld(g, f, k ? { ...b, wall: mix(hex(b.wall as string), wd.skyHor, k), roof: mix(hex(b.roof as string), wd.skyHor, k) } : b);
      }
      if (!churchDrawn) drawChurch(g, f);

      // well
      g.fillStyle = f.shade('#8d9099');
      g.beginPath();
      g.ellipse(well.x, well.y, u * 1.7, u * 0.7, 0, 0, TAU);
      g.fill();
      g.fillRect(well.x - u * 1.7, well.y - u * 1.8, u * 3.4, u * 1.8);
      g.fillStyle = f.shade('#6b4a35');
      g.fillRect(well.x - u * 1.7, well.y - u * 4.2, u * 0.3, u * 2.5);
      g.fillRect(well.x + u * 1.4, well.y - u * 4.2, u * 0.3, u * 2.5);
      g.fillStyle = f.shade(mix(hex('#a8603f'), SNOW, wd.snow * 0.9));
      g.beginPath();
      g.moveTo(well.x - u * 2.3, well.y - u * 4.1);
      g.lineTo(well.x, well.y - u * 5.6);
      g.lineTo(well.x + u * 2.3, well.y - u * 4.1);
      g.fill();

      // market stalls
      for (const s of stalls) {
        g.fillStyle = f.shade('#8b6b4a');
        g.fillRect(s.x - u * 2.4, s.y - u * 1.3, u * 4.8, u * 1.3);
        g.fillRect(s.x - u * 2.4, s.y - u * 3.8, u * 0.25, u * 2.6);
        g.fillRect(s.x + u * 2.15, s.y - u * 3.8, u * 0.25, u * 2.6);
        for (let i = 0; i < 6; i++) {
          g.fillStyle = f.shade(i % 2 ? '#f6f4ef' : s.c);
          g.beginPath();
          g.moveTo(s.x - u * 2.8 + i * u * 0.95, s.y - u * 3.2);
          g.lineTo(s.x - u * 2.8 + (i + 1) * u * 0.95, s.y - u * 3.2);
          g.lineTo(s.x - u * 2.7 + (i + 1) * u * 0.95, s.y - u * 4.3);
          g.lineTo(s.x - u * 2.8 + i * u * 0.95, s.y - u * 4.3);
          g.fill();
        }
        for (let i = 0; i < 5; i++) { g.fillStyle = f.shade(['#d64545', '#f4a261', '#7bc043', '#ffd23f', '#d64545'][i]); circle(g, s.x - u * 1.8 + i * u * 0.9, s.y - u * 1.5, u * 0.38); }
      }

      for (const l of lamps) lampPost(g, f, l.x, l.y, l.h);
      if (wd.pal.blossom > 0.2 || wd.season === 'summer') {
        g.globalAlpha = (1 - wd.snow) * 0.8;
        for (const fl of flowers) { g.fillStyle = f.shade(fl.c); circle(g, fl.x, fl.y, u * 0.18); }
        g.globalAlpha = 1;
      }
    },

    drawDynamic(g, f) {
      const { u, h } = f;
      const wd = f.world;
      const hour = wd.localHour;
      const awake = hour >= 6.5 && hour < 22 && wd.precip < 0.5;
      const working = hour >= 7 && hour < 19 && wd.precip < 0.4;

      windmill(g, f, mill.x, mill.y, mill.h);
      g.strokeStyle = f.shade('#ffffff');
      g.globalAlpha = 0.25;
      g.lineWidth = 1;
      g.beginPath();
      for (let i = 0; i < 4; i++) {
        const yy = pond.y - pond.ry * 0.5 + i * pond.ry * 0.35;
        const ox = Math.sin(f.t * 0.8 + i * 1.7) * pond.rx * 0.18;
        g.moveTo(pond.x - pond.rx * 0.45 + ox, yy);
        g.lineTo(pond.x + pond.rx * 0.2 + ox, yy);
      }
      g.stroke();
      g.globalAlpha = 1;

      for (const t of trees) (t.pine ? pine : roundTree)(g, f, t.x, t.y, t.h, t.ph);

      if (!f.ex.life) return;
      // villagers keep to daytime hours: asleep indoors at night
      if (awake) {
        for (const p of walkers) {
          if (!p.stand) {
            p.x += p.v * f.dt;
            p.ph += f.dt * 7;
            if (p.x > f.w + 20) p.x = -20;
            if (p.x < -20) p.x = f.w + 20;
          } else {
            p.ph += f.dt * 1.2;
          }
          const sc2 = 0.7 + 0.3 * ((p.y - f.horizon) / (h - f.horizon));
          person(g, f, p.x, p.y, u * 3.4 * sc2, p.stand ? Math.sin(p.ph) * 0.15 : p.ph, p.col, Math.sign(p.v) || 1);
        }
        // hens pecking
        for (const c of hens) {
          const peck = Math.max(0, Math.sin(f.t * 3 + c.ph * 4)) * u * 0.5;
          g.fillStyle = f.shade('#c9722a');
          g.beginPath();
          g.ellipse(c.x, c.y - u * 0.8, u * 0.8, u * 0.55, 0, 0, TAU);
          g.fill();
          circle(g, c.x + u * 0.7, c.y - u * 1.4 + peck, u * 0.32);
          g.fillStyle = f.shade('#e84a3a');
          g.fillRect(c.x + u * 0.65, c.y - u * 1.9 + peck, u * 0.18, u * 0.28);
          g.fillStyle = f.shade('#d9a441');
          g.fillRect(c.x - u * 0.15, c.y - u * 0.4, u * 0.14, u * 0.4);
          g.fillRect(c.x + u * 0.25, c.y - u * 0.4, u * 0.14, u * 0.4);
        }
      }
      // horse and cart rolling through town during working hours
      if (working) {
        cart.x += u * 3.2 * f.dt;
        cart.ph += f.dt * 6;
        cart.wheel += f.dt * 3.2;
        if (cart.x > f.w + u * 14) cart.x = -u * 14;
        drawCart(g, f, cart);
      }
    },

    drawLights(g, f) {
      for (const b of houses) lightWindows(g, f, b.wins);
      lightWindows(g, f, church.wins);
      for (const l of lamps) {
        g.fillStyle = '#ffe9a8';
        g.globalAlpha = f.world.lamp;
        circle(g, l.x, l.y - l.h - l.h * 0.01, l.h * 0.07);
        g.globalAlpha = 1;
        glowAt(g, f, l.x, l.y - l.h, l.h * 1.7, 0.9);
      }
      for (const b of houses) {
        if (b.row < 1) continue;
        for (const w of b.wins) { const a = windowLevel(f, w); if (a > 0.3) glowAt(g, f, w.x + w.w / 2, w.y + w.h / 2, f.u * 3.2 * ROWS[b.row].scale, 0.32 * a); }
      }
      // lanterns over the market stalls
      for (const s of stalls) {
        g.fillStyle = '#ffd37a';
        g.globalAlpha = f.world.lamp;
        circle(g, s.x, s.y - f.u * 3.2, f.u * 0.3);
        g.globalAlpha = 1;
        glowAt(g, f, s.x, s.y - f.u * 3, f.u * 5, 0.55);
      }
    },
  };

  function drawChurch(g: CanvasRenderingContext2D, f: Frame): void {
    const wd = f.world, u = f.u;
    const c = church;
    const stone = '#e4dccb';
    const tx = c.x - c.towerW;
    g.fillStyle = f.shade(stone);
    g.fillRect(c.x, c.y - c.h, c.w, c.h);
    g.fillRect(tx, c.y - c.towerH, c.towerW, c.towerH);
    const roof = mix(hex('#7a4b3a'), SNOW, wd.snow * 0.9);
    g.fillStyle = f.shade(roof);
    g.beginPath();
    g.moveTo(c.x - u, c.y - c.h);
    g.lineTo(c.x + c.w / 2, c.y - c.h - u * 4.8);
    g.lineTo(c.x + c.w + u, c.y - c.h);
    g.fill();
    g.beginPath();
    g.moveTo(tx - u * 0.5, c.y - c.towerH);
    g.lineTo(tx + c.towerW / 2, c.y - c.towerH - u * 8);
    g.lineTo(tx + c.towerW + u * 0.5, c.y - c.towerH);
    g.fill();
    g.strokeStyle = f.shade('#3b3f4a');
    g.lineWidth = Math.max(1, u * 0.25);
    g.beginPath();
    g.moveTo(tx + c.towerW / 2, c.y - c.towerH - u * 8);
    g.lineTo(tx + c.towerW / 2, c.y - c.towerH - u * 10);
    g.moveTo(tx + c.towerW / 2 - u * 0.6, c.y - c.towerH - u * 9.2);
    g.lineTo(tx + c.towerW / 2 + u * 0.6, c.y - c.towerH - u * 9.2);
    g.stroke();
    // arched windows, door, clock
    g.fillStyle = f.shade('#6f8fb0');
    for (const w of church.wins.slice(0, 2)) {
      g.fillRect(w.x, w.y + w.w / 2, w.w, w.h - w.w / 2);
      g.beginPath();
      g.arc(w.x + w.w / 2, w.y + w.w / 2, w.w / 2, Math.PI, 0);
      g.fill();
    }
    g.fillStyle = f.shade('#5b3a2a');
    g.fillRect(c.x + c.w * 0.4, c.y - u * 3.2, u * 2.2, u * 3.2);
    const cl = church.wins[2];
    g.fillStyle = f.shade('#f6f1e4');
    circle(g, cl.x + cl.w / 2, cl.y + cl.h / 2, u * 1.3);
    g.strokeStyle = f.shade('#3b3f4a');
    g.lineWidth = Math.max(1, u * 0.15);
    g.beginPath();
    const mx = cl.x + cl.w / 2, my = cl.y + cl.h / 2;
    const lh = wd.localHour;
    g.moveTo(mx, my);
    g.lineTo(mx + Math.sin((lh % 12) / 12 * TAU) * u * 0.7, my - Math.cos((lh % 12) / 12 * TAU) * u * 0.7);
    g.moveTo(mx, my);
    g.lineTo(mx + Math.sin((lh % 1) * TAU) * u * 1.1, my - Math.cos((lh % 1) * TAU) * u * 1.1);
    g.stroke();
  }

  function drawCart(g: CanvasRenderingContext2D, f: Frame, c: typeof cart): void {
    const u = f.u, x = c.x, y = c.y;
    const s = u * 5;
    // horse (leading to the right)
    const hx = x + s * 1.6;
    g.fillStyle = f.shade('#7a4b2a');
    g.strokeStyle = f.shade('#6a3f22');
    g.lineWidth = Math.max(1.2, s * 0.09);
    g.beginPath();
    g.ellipse(hx, y - s * 0.62, s * 0.55, s * 0.26, 0, 0, TAU);
    g.fill();
    g.beginPath();
    for (let i = 0; i < 4; i++) {
      const lx = hx + (i < 2 ? -s * 0.38 : s * 0.38) + (i % 2) * s * 0.1;
      g.moveTo(lx, y - s * 0.5);
      g.lineTo(lx + Math.sin(c.ph + i * 1.7) * s * 0.16, y);
    }
    g.moveTo(hx + s * 0.45, y - s * 0.75);
    g.lineTo(hx + s * 0.72, y - s * 1.12);
    g.moveTo(hx - s * 0.5, y - s * 0.7);
    g.quadraticCurveTo(hx - s * 0.75, y - s * 0.55, hx - s * 0.7, y - s * 0.3);
    g.stroke();
    g.beginPath();
    g.ellipse(hx + s * 0.82, y - s * 1.14, s * 0.2, s * 0.1, 0.5, 0, TAU);
    g.fill();
    // shafts + cart
    g.strokeStyle = f.shade('#5b3a2a');
    g.beginPath();
    g.moveTo(hx - s * 0.2, y - s * 0.6);
    g.lineTo(x + s * 0.4, y - s * 0.55);
    g.stroke();
    g.fillStyle = f.shade('#a8703f');
    g.fillRect(x - s * 0.8, y - s * 1.05, s * 1.3, s * 0.5);
    g.fillStyle = f.shade('#d9b54f');
    g.beginPath();
    g.ellipse(x - s * 0.15, y - s * 1.08, s * 0.6, s * 0.28, 0, Math.PI, 0);
    g.fill();
    // wheel
    g.strokeStyle = f.shade('#3b2a20');
    g.lineWidth = Math.max(1.2, s * 0.07);
    g.beginPath();
    g.arc(x - s * 0.15, y - s * 0.32, s * 0.32, 0, TAU);
    for (let i = 0; i < 3; i++) {
      const a = c.wheel + (i * Math.PI) / 3;
      g.moveTo(x - s * 0.15 - Math.cos(a) * s * 0.32, y - s * 0.32 - Math.sin(a) * s * 0.32);
      g.lineTo(x - s * 0.15 + Math.cos(a) * s * 0.32, y - s * 0.32 + Math.sin(a) * s * 0.32);
    }
    g.stroke();
    person(g, f, x + s * 0.05, y - s * 0.55, u * 3, 0, '#4a7bb5', 1);
  }

  return sc;
}
