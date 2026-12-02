import { SCENE_IDS, type Grade, type Quality, type Store } from './core/settings';
import { PRESETS, searchPlaces, type Kind } from './core/weather';

/**
 * Lively Wallpaper integration. Lively calls `livelyPropertyListener(name, value)` once per
 * property at start-up and again whenever the user changes a control in Lively's UI, so every
 * option here must be mirrored in lively/LivelyProperties.json (same keys, same item order).
 * Outside Lively nothing ever calls it, so it is inert.
 */
const HUD = ['off', 'compact', 'full'] as const;
const QUALITY: Quality[] = ['auto', 'eco', 'balanced', 'high'];
const SEASON = ['auto', 'spring', 'summer', 'autumn', 'winter'] as const;
const GRADE: Grade[] = ['none', 'warm', 'cool', 'dream', 'mono'];
const WEATHER: (Kind | 'live')[] = ['live', 'clear', 'partly', 'cloudy', 'fog', 'rain', 'storm', 'snow'];
const LAPSE = [600, 3600, 43200, 86400];
const TIME = ['live', 'manual', 'lapse'] as const;
const FPS = [0, 10, 15, 20, 30, 45, 60];
/** info-card corner presets (x,y as fractions of the free space) */
const CORNERS = [null, { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }, { x: 0.5, y: 0.5 }];
/** checkbox property name -> settings.elements key */
const ELEMENT_KEYS: Record<string, string> = {
  clouds: 'clouds', stars: 'stars', birds: 'birds', lights: 'lights', smoke: 'smoke',
  wind: 'wind', seasonal: 'seasonal', extras: 'extras', fireworks: 'fireworks', life: 'life',
};

export function installLively(store: Store, locate: (force: boolean) => Promise<void>): void {
  let searchSeq = 0;
  (window as unknown as Record<string, unknown>).livelyPropertyListener = (name: string, val: unknown) => {
    document.body.classList.add('wallpaper'); // no clickable toolbar when the desktop is the host
    const n = Number(val);
    if (name in ELEMENT_KEYS) { store.set(`elements.${ELEMENT_KEYS[name]}`, Boolean(val)); return; }
    switch (name) {
      case 'scene': store.set('scene', SCENE_IDS[n] ?? 'village'); break;
      case 'hud': store.set('hud', HUD[n] ?? 'compact'); break;
      case 'forecast': store.set('forecast', Boolean(val)); break;
      case 'quality': store.set('quality', QUALITY[n] ?? 'auto'); break;
      case 'timeMode': store.set('timeMode', TIME[n] ?? 'live'); break;
      case 'hour': store.set('manualHour', Math.min(24, Math.max(0, n || 0))); break;
      case 'hudPos': store.set('layout.main', CORNERS[n] ?? null); break;
      case 'fps': store.set('fps', FPS[n] ?? 0); break;
      case 'speed': store.set('speed', Math.min(2, Math.max(0.25, n || 1))); break;
      case 'lapseSpeed': store.set('lapseSpeed', LAPSE[n] ?? 600); break;
      case 'weather': {
        const k = WEATHER[n] ?? 'live';
        if (k === 'live') store.set('weatherMode', 'live');
        else {
          const p = PRESETS[k];
          store.patch({ weatherMode: 'manual', manualKind: k, manualCloud: p.cloud, manualWind: p.wind, manualTemp: p.temp }, 'lively');
        }
        break;
      }
      case 'season': store.set('season', SEASON[n] ?? 'auto'); break;
      case 'density': store.set('density', Math.min(1.5, Math.max(0.2, n || 1))); break;
      case 'grade': store.set('grade', GRADE[n] ?? 'none'); break;
      case 'fahrenheit': store.set('units.temp', val ? 'F' : 'C'); break;
      case 'clock24': store.set('clock24', Boolean(val)); break;
      case 'city': {
        const q = String(val ?? '').trim();
        const seq = ++searchSeq;
        if (!q) {
          if (store.get().location?.mode === 'manual') { store.set('location', null); void locate(true); }
          break;
        }
        void searchPlaces(q).then((r) => {
          if (seq === searchSeq && r[0]) store.set('location', { ...r[0], mode: 'manual', updatedAt: Date.now() });
        }).catch(() => {});
        break;
      }
    }
  };
  if (new URLSearchParams(location.search).has('wallpaper')) document.body.classList.add('wallpaper');
}
