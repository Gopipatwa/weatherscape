import type { Season } from './astro';
import type { Kind, Place } from './weather';

export type SceneId = 'village' | 'city' | 'farm' | 'mountain' | 'beach' | 'desert';
export const SCENE_IDS: SceneId[] = ['village', 'city', 'farm', 'mountain', 'beach', 'desert'];
export type Quality = 'auto' | 'eco' | 'balanced' | 'high';
export type Grade = 'none' | 'warm' | 'cool' | 'dream' | 'mono';

export interface Elements {
  clouds: boolean; stars: boolean; sun: boolean; moon: boolean; birds: boolean; lights: boolean;
  smoke: boolean; wind: boolean; life: boolean; weatherfx: boolean; seasonal: boolean; extras: boolean; fireworks: boolean;
}

export interface Settings {
  v: 1;
  scene: SceneId;
  timeMode: 'live' | 'manual' | 'lapse';
  manualHour: number;
  lapseSpeed: number;
  weatherMode: 'live' | 'manual';
  manualKind: Kind;
  manualCloud: number;
  manualWind: number;
  manualTemp: number;
  season: 'auto' | Season;
  location: (Place & { mode: 'auto' | 'manual'; updatedAt: number }) | null;
  saved: Place[];
  units: { temp: 'C' | 'F'; wind: 'kmh' | 'mph' | 'ms' };
  clock24: boolean;
  elements: Elements;
  density: number;
  speed: number;
  quality: Quality;
  fps: number; // 0 = from quality preset
  grade: Grade;
  hud: 'full' | 'compact' | 'off';
  forecast: boolean;
  theme: 'auto' | 'light' | 'dark';
  desktop: { alwaysOnTop: boolean; widget: boolean; autostart: boolean };
  /** dragged positions of the info cards, as fractions of the free space (null = default spot) */
  layout: { main: CardPos | null; fc: CardPos | null };
}

export interface CardPos { x: number; y: number; w?: number }

export const DEFAULTS: Settings = {
  v: 1,
  scene: 'village',
  timeMode: 'live',
  manualHour: 12,
  lapseSpeed: 600,
  weatherMode: 'live',
  manualKind: 'clear',
  manualCloud: 0.05,
  manualWind: 9,
  manualTemp: 23,
  season: 'auto',
  location: null,
  saved: [],
  units: { temp: 'C', wind: 'kmh' },
  clock24: false,
  elements: {
    clouds: true, stars: true, sun: true, moon: true, birds: true, lights: true,
    smoke: true, wind: true, life: true, weatherfx: true, seasonal: true, extras: true, fireworks: true,
  },
  density: 1,
  speed: 1,
  quality: 'auto',
  fps: 0,
  grade: 'none',
  hud: 'full',
  forecast: true,
  theme: 'auto',
  desktop: { alwaysOnTop: false, widget: false, autostart: false },
  layout: { main: null, fc: null },
};

const KEY = 'weatherscape.settings.v1';

function merge<T>(base: T, over: unknown): T {
  if (over === null || over === undefined) return base;
  if (typeof over !== 'object' || Array.isArray(base) || base === null || typeof base !== 'object') return over as T;
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const k of Object.keys(over as object)) {
    const bv = (base as Record<string, unknown>)[k];
    const ov = (over as Record<string, unknown>)[k];
    out[k] = bv && typeof bv === 'object' && !Array.isArray(bv) ? merge(bv, ov) : ov;
  }
  return out as T;
}

type Listener = (s: Settings, changed: string) => void;

export class Store {
  private s: Settings;
  private listeners = new Set<Listener>();
  private saveTimer = 0;

  constructor() {
    let loaded: unknown = null;
    try { loaded = JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { /* ignore */ }
    this.s = merge(structuredClone(DEFAULTS), loaded);
    if (!SCENE_IDS.includes(this.s.scene)) this.s.scene = 'village';
  }

  get(): Settings { return this.s; }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** Set a value by dotted path, e.g. `elements.birds`. */
  set(path: string, value: unknown): void {
    const parts = path.split('.');
    let o: any = this.s;
    for (let i = 0; i < parts.length - 1; i++) o = o[parts[i]];
    if (o[parts[parts.length - 1]] === value) return;
    o[parts[parts.length - 1]] = value;
    this.emit(path);
  }

  patch(p: Partial<Settings>, tag = 'patch'): void {
    Object.assign(this.s, p);
    this.emit(tag);
  }

  reset(): void {
    this.s = structuredClone(DEFAULTS);
    this.emit('reset');
  }

  private emit(path: string): void {
    for (const l of this.listeners) l(this.s, path);
    clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => {
      try { localStorage.setItem(KEY, JSON.stringify(this.s)); } catch { /* quota / private mode */ }
    }, 250);
  }
}
