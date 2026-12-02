import type { World } from '../core/world';
import type { Settings, Elements } from '../core/settings';
import type { RGB } from '../core/util';

/** Everything a scene or effect needs to draw one frame. Re-used every frame (no per-frame allocation). */
export interface Frame {
  w: number;
  h: number;
  /** base length unit, ~1% of the scene height (scaled down on narrow screens) */
  u: number;
  dpr: number;
  t: number; // animation clock, seconds
  dt: number;
  horizon: number; // px y of the horizon line
  world: World;
  set: Settings;
  ex: Elements;
  density: number; // 0..1.5 particle density after quality scaling
  /** multiply a base colour by the current ambient light */
  shade: (c: string | RGB) => string;
  /** wind-driven sway angle (radians) */
  sway: (phase: number, amp?: number) => number;
}

export type FlyerKind = 'crow' | 'gull' | 'eagle';

export interface Scene {
  id: string;
  name: string;
  /** horizon position as a fraction of canvas height */
  horizon: number;
  flyer: FlyerKind;
  /** fireflies at dusk (default true) */
  fireflies?: boolean;
  /** fireworks shows allowed (default false) */
  fireworks?: boolean;
  /** chimneys etc., in canvas px. Filled by layout(). */
  smoke: { x: number; y: number }[];
  /** called on resize / scene change */
  layout(f: Frame): void;
  /** slow-changing background, cached to an offscreen canvas */
  drawStatic(g: CanvasRenderingContext2D, f: Frame): void;
  /** moving things (trees swaying, fans, vehicles, animals) */
  drawDynamic(g: CanvasRenderingContext2D, f: Frame): void;
  /** emissive things: windows, lamps, beams. Only called when lights are on. */
  drawLights(g: CanvasRenderingContext2D, f: Frame): void;
}
