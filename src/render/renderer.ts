import type { World } from '../core/world';
import type { Store, SceneId } from '../core/settings';
import type { Profile } from '../core/loop';
import { clamp, hex, type RGB } from '../core/util';
import type { Frame, Scene } from './types';
import { Sky } from './sky';
import { Clouds } from './clouds';
import { Fx } from './fx';
import { Fireworks } from './fireworks';
import { makeCanvas } from './sprites';
import { createScene } from '../scenes';

/**
 * Composes a frame: sky -> clouds -> (cached) scene -> moving things -> weather -> lights.
 * The expensive, slow-changing background is drawn to an offscreen canvas and only redrawn
 * when lighting / season / size actually changes.
 */
export class Renderer {
  private g: CanvasRenderingContext2D;
  private sc: HTMLCanvasElement;
  private sg: CanvasRenderingContext2D;
  private sky = new Sky();
  private clouds = new Clouds();
  readonly fx = new Fx();
  readonly fireworks = new Fireworks();
  private scenes = new Map<SceneId, Scene>();
  private scene!: Scene;
  private sceneId: SceneId | '' = '';
  private w = 0;
  private h = 0;
  private dpr = 1;
  private t = 0;
  private staticKey = '';
  private lastStatic = 0;
  private layoutKey = '';
  private qa: RGB = [1, 1, 1];
  private shadeKey = -1;
  private shadeCache = new Map<string, string>();
  private f: Frame;

  constructor(private canvas: HTMLCanvasElement, private world: World, private store: Store) {
    this.g = canvas.getContext('2d', { alpha: false })!;
    [this.sc, this.sg] = makeCanvas(2, 2);
    const self = this;
    this.f = {
      w: 0, h: 0, u: 10, dpr: 1, t: 0, dt: 0, horizon: 0, world, set: store.get(), ex: store.get().elements, density: 1,
      shade: (c) => self.shade(c),
      sway: (p, a = 1) => self.sway(p, a),
    };
  }

  private shade(c: string | RGB): string {
    const wd = this.world;
    if (wd.ambientKey !== this.shadeKey) {
      this.shadeKey = wd.ambientKey;
      this.shadeCache.clear();
      this.qa = [Math.round(wd.ambient[0] * 40) / 40, Math.round(wd.ambient[1] * 40) / 40, Math.round(wd.ambient[2] * 40) / 40];
    }
    const a = this.qa;
    if (typeof c === 'string') {
      let s = this.shadeCache.get(c);
      if (!s) {
        const v = hex(c);
        s = `rgb(${(v[0] * a[0]) | 0},${(v[1] * a[1]) | 0},${(v[2] * a[2]) | 0})`;
        this.shadeCache.set(c, s);
      }
      return s;
    }
    return `rgb(${(c[0] * a[0]) | 0},${(c[1] * a[1]) | 0},${(c[2] * a[2]) | 0})`;
  }

  private sway(phase: number, amp: number): number {
    const wd = this.world;
    const strength = clamp(wd.wind / 45) * 0.1 + 0.01;
    const gust = 0.65 + 0.35 * Math.sin(this.t * 0.37 + phase * 0.3);
    return (Math.sin(this.t * 1.7 + phase) * 0.55 + wd.windX * 0.45) * strength * gust * amp;
  }

  /** Re-fit the canvas to its container. */
  resize(cssW: number, cssH: number, dpr: number): void {
    cssW = Math.max(2, Math.round(cssW));
    cssH = Math.max(2, Math.round(cssH));
    if (cssW === this.w && cssH === this.h && dpr === this.dpr) return;
    this.w = cssW; this.h = cssH; this.dpr = dpr;
    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);
    this.canvas.style.width = cssW + 'px';
    this.canvas.style.height = cssH + 'px';
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.sc.width = this.canvas.width;
    this.sc.height = this.canvas.height;
    this.sg.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.staticKey = '';
    this.layoutKey = '';
  }

  get size(): { w: number; h: number; dpr: number } { return { w: this.w, h: this.h, dpr: this.dpr }; }

  private pickScene(id: SceneId): void {
    if (id === this.sceneId) return;
    let s = this.scenes.get(id);
    if (!s) { s = createScene(id); this.scenes.set(id, s); }
    this.scene = s;
    this.sceneId = id;
    this.staticKey = '';
    this.layoutKey = '';
  }

  render(dt: number, profile: Profile): void {
    const s = this.store.get();
    const wd = this.world;
    this.pickScene(s.scene);
    const sc = this.scene;
    const f = this.f;
    const g = this.g;

    dt *= s.speed;
    this.t += dt;
    f.w = this.w; f.h = this.h; f.dpr = this.dpr;
    f.u = Math.min(this.h / 100, this.w / 70);
    f.t = this.t; f.dt = dt;
    f.horizon = Math.round(this.h * sc.horizon);
    f.set = s; f.ex = s.elements;
    f.density = profile.density * s.density;

    const lk = `${this.sceneId}|${this.w}|${this.h}`;
    if (lk !== this.layoutKey) { this.layoutKey = lk; sc.layout(f); }

    this.sky.draw(g, f);
    this.clouds.draw(g, f);

    if (sc.fireworks) this.fireworks.draw(g, f);

    // ---- cached background -------------------------------------------------
    const hor = wd.skyHor;
    const key = `${lk}|${this.dpr}|${wd.ambientKey}|${wd.palKey}|${hor[0] >> 4}.${hor[1] >> 4}.${hor[2] >> 4}`;
    const now = performance.now();
    if (key !== this.staticKey && (this.staticKey === '' || now - this.lastStatic > 250 || !this.staticKey.startsWith(lk))) {
      this.staticKey = key;
      this.lastStatic = now;
      this.sg.clearRect(0, 0, this.w, this.h);
      this.shade('#000'); // refresh quantised ambient
      sc.drawStatic(this.sg, f);
    }
    g.drawImage(this.sc, 0, 0, this.w, this.h);

    // ---- moving things -----------------------------------------------------
    sc.drawDynamic(g, f);
    this.fx.smoke(g, f, sc.smoke);
    this.fx.flyers(g, f, sc.flyer);
    this.fx.seasonal(g, f);
    if (sc.fireflies !== false) this.fx.fireflies(g, f);
    this.fx.fog(g, f);
    if (f.ex.lights && wd.lamp > 0.04) sc.drawLights(g, f);
    this.fx.precip(g, f);
    this.fx.lightning(g, f);
    this.grade(g, s.grade);
  }

  private grade(g: CanvasRenderingContext2D, grade: string): void {
    if (grade === 'none') return;
    if (grade === 'mono') {
      g.globalCompositeOperation = 'saturation';
      g.fillStyle = '#808080';
      g.fillRect(0, 0, this.w, this.h);
      g.globalCompositeOperation = 'source-over';
      return;
    }
    g.fillStyle = grade === 'warm' ? 'rgba(255,150,60,0.11)' : grade === 'cool' ? 'rgba(60,120,255,0.11)' : 'rgba(255,120,200,0.09)';
    g.fillRect(0, 0, this.w, this.h);
  }
}
