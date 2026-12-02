import './ui/style.css';
import { Store } from './core/settings';
import { World } from './core/world';
import { WeatherService } from './core/weather';
import { Governor, Loop } from './core/loop';
import { detectLocation, FALLBACK } from './core/location';
import { Renderer } from './render/renderer';
import { UI } from './ui/ui';
import * as desktop from './desktop';
import { installLively } from './lively';

const store = new Store();
const world = new World();
const weather = new WeatherService();
const governor = new Governor(store);
const canvas = document.getElementById('scene') as HTMLCanvasElement;
const renderer = new Renderer(canvas, world, store);

// ---- sizing ------------------------------------------------------------------
function fit(): void {
  const dpr = Math.min(window.devicePixelRatio || 1, governor.profile().dprCap);
  renderer.resize(window.innerWidth, window.innerHeight, dpr);
}
new ResizeObserver(fit).observe(document.body);
fit();

// ---- location: auto-sync with the device, unless the user pinned a place -------
let locating: Promise<void> | null = null;
async function locate(force = false): Promise<void> {
  const loc = store.get().location;
  if (!force && loc && (loc.mode === 'manual' || Date.now() - loc.updatedAt < 6 * 3600_000)) return;
  if (locating) return locating;
  locating = (async () => {
    const p = await detectLocation();
    if (p) store.set('location', { ...p, mode: 'auto', updatedAt: Date.now() });
    else if (!store.get().location) store.set('location', { ...FALLBACK, name: 'London (default)', mode: 'auto', updatedAt: 0 });
  })().finally(() => (locating = null));
  return locating;
}

let lastPlace = '';
function applyLocation(): void {
  const l = store.get().location;
  if (!l) return;
  const key = `${l.lat.toFixed(3)},${l.lon.toFixed(3)}`;
  if (key === lastPlace) return;
  lastPlace = key;
  weather.setLocation(l.lat, l.lon);
}
store.subscribe(applyLocation);
applyLocation();
weather.start();
void locate();

// re-check the device location after a long absence (laptop moved, travelled, resumed from sleep)
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (hiddenAt && Date.now() - hiddenAt > 3600_000) void locate(true);
});

// ---- UI ---------------------------------------------------------------------------
const ui = new UI(store, world, weather, renderer, governor, { locate });
try {
  if (!localStorage.getItem('weatherscape.hinted')) {
    ui.toast('Click ⚙ or press S for settings');
    localStorage.setItem('weatherscape.hinted', '1');
  }
} catch { /* storage unavailable */ }

installLively(store, locate);

// restore desktop window state
if (desktop.isDesktop) {
  const d = store.get().desktop;
  if (d.alwaysOnTop) void desktop.setAlwaysOnTop(true);
  if (d.widget) void desktop.setWidget(true);
}

// ---- main loop ----------------------------------------------------------------------
const loop = new Loop((dt, now) => {
  const t0 = performance.now();
  const p = governor.profile();
  fit();
  world.update(dt, now, store.get(), weather.data);
  renderer.render(dt, p);
  ui.tick(now);
  governor.report(performance.now() - t0, p.fps);
}, () => governor.profile().fps);
loop.start();

(window as unknown as { __ws: unknown }).__ws = { store, world, weather, renderer, governor, ui };

// ---- PWA -----------------------------------------------------------------------------
if ('serviceWorker' in navigator && import.meta.env.PROD && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
