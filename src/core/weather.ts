import { clamp } from './util';

export type Kind = 'clear' | 'partly' | 'cloudy' | 'fog' | 'drizzle' | 'rain' | 'storm' | 'snow' | 'sleet' | 'hail';
export type PType = 'none' | 'rain' | 'snow' | 'sleet' | 'hail';
export const KINDS: Kind[] = ['clear', 'partly', 'cloudy', 'fog', 'drizzle', 'rain', 'storm', 'snow', 'sleet', 'hail'];

export interface Weather {
  kind: Kind;
  code: number;
  cloud: number; // 0..1
  precip: number; // 0..1 intensity
  ptype: PType;
  thunder: boolean;
  fog: number; // 0..1
  wind: number; // km/h
  gust: number;
  windDir: number; // degrees, direction the wind comes from
  temp: number; // C
  feels: number;
  humidity: number;
  pressure: number;
  uv: number;
  isDay: boolean;
}

export interface Hour { hour: number; temp: number; kind: Kind; pop: number; isDay: boolean }
export interface Day { weekday: number; kind: Kind; max: number; min: number; uv: number; pop: number }

export interface Forecast {
  lat: number;
  lon: number;
  now: Weather;
  hourly: Hour[];
  daily: Day[];
  tz: string;
  utcOffset: number; // seconds
  fetchedAt: number;
  aqi?: number;
}

export const KIND_LABEL: Record<Kind, string> = {
  clear: 'Clear', partly: 'Partly cloudy', cloudy: 'Overcast', fog: 'Fog', drizzle: 'Drizzle',
  rain: 'Rain', storm: 'Thunderstorm', snow: 'Snow', sleet: 'Sleet', hail: 'Hailstorm',
};

export function kindIcon(k: Kind, isDay = true): string {
  switch (k) {
    case 'clear': return isDay ? '☀️' : '🌙';
    case 'partly': return isDay ? '⛅' : '☁️';
    case 'cloudy': return '☁️';
    case 'fog': return '🌫️';
    case 'drizzle': return '🌦️';
    case 'rain': return '🌧️';
    case 'storm': case 'hail': return '⛈️';
    case 'snow': return '❄️';
    case 'sleet': return '🌨️';
  }
}

interface Preset { cloud: number; precip: number; ptype: PType; thunder: boolean; fog: number; wind: number; temp: number }
export const PRESETS: Record<Kind, Preset> = {
  clear: { cloud: 0.05, precip: 0, ptype: 'none', thunder: false, fog: 0, wind: 9, temp: 23 },
  partly: { cloud: 0.42, precip: 0, ptype: 'none', thunder: false, fog: 0, wind: 14, temp: 20 },
  cloudy: { cloud: 0.92, precip: 0, ptype: 'none', thunder: false, fog: 0, wind: 15, temp: 16 },
  fog: { cloud: 0.8, precip: 0, ptype: 'none', thunder: false, fog: 1, wind: 3, temp: 9 },
  drizzle: { cloud: 0.85, precip: 0.28, ptype: 'rain', thunder: false, fog: 0.1, wind: 12, temp: 14 },
  rain: { cloud: 0.95, precip: 0.65, ptype: 'rain', thunder: false, fog: 0.1, wind: 20, temp: 12 },
  storm: { cloud: 1, precip: 1, ptype: 'rain', thunder: true, fog: 0.1, wind: 42, temp: 15 },
  snow: { cloud: 0.9, precip: 0.6, ptype: 'snow', thunder: false, fog: 0.15, wind: 10, temp: -2 },
  sleet: { cloud: 0.95, precip: 0.5, ptype: 'sleet', thunder: false, fog: 0.1, wind: 16, temp: 1 },
  hail: { cloud: 1, precip: 0.8, ptype: 'hail', thunder: true, fog: 0, wind: 38, temp: 10 },
};

export function presetWeather(kind: Kind): Weather {
  const p = PRESETS[kind];
  return {
    kind, code: 0, cloud: p.cloud, precip: p.precip, ptype: p.ptype, thunder: p.thunder, fog: p.fog,
    wind: p.wind, gust: p.wind * 1.4, windDir: 270, temp: p.temp, feels: p.temp, humidity: 55,
    pressure: 1013, uv: 3, isDay: true,
  };
}

/** WMO weather interpretation code -> kind + intensity. */
export function fromCode(code: number): { kind: Kind; intensity: number } {
  switch (code) {
    case 0: return { kind: 'clear', intensity: 0 };
    case 1: return { kind: 'clear', intensity: 0 };
    case 2: return { kind: 'partly', intensity: 0 };
    case 3: return { kind: 'cloudy', intensity: 0 };
    case 45: case 48: return { kind: 'fog', intensity: 0 };
    case 51: return { kind: 'drizzle', intensity: 0.18 };
    case 53: return { kind: 'drizzle', intensity: 0.3 };
    case 55: return { kind: 'drizzle', intensity: 0.45 };
    case 56: case 57: return { kind: 'sleet', intensity: 0.35 };
    case 61: return { kind: 'rain', intensity: 0.38 };
    case 63: return { kind: 'rain', intensity: 0.65 };
    case 65: return { kind: 'rain', intensity: 1 };
    case 66: case 67: return { kind: 'sleet', intensity: 0.6 };
    case 71: return { kind: 'snow', intensity: 0.3 };
    case 73: return { kind: 'snow', intensity: 0.6 };
    case 75: return { kind: 'snow', intensity: 1 };
    case 77: return { kind: 'snow', intensity: 0.35 };
    case 80: return { kind: 'rain', intensity: 0.45 };
    case 81: return { kind: 'rain', intensity: 0.75 };
    case 82: return { kind: 'rain', intensity: 1 };
    case 85: return { kind: 'snow', intensity: 0.5 };
    case 86: return { kind: 'snow', intensity: 0.9 };
    case 95: return { kind: 'storm', intensity: 0.85 };
    case 96: case 99: return { kind: 'hail', intensity: 1 };
    default: return { kind: 'cloudy', intensity: 0 };
  }
}

interface RawCurrent {
  temperature_2m: number; apparent_temperature: number; relative_humidity_2m: number; is_day: number;
  precipitation: number; weather_code: number; cloud_cover: number; wind_speed_10m: number;
  wind_direction_10m: number; wind_gusts_10m: number; surface_pressure: number;
}

export function weatherFromCurrent(c: RawCurrent, uv = 0): Weather {
  const { kind, intensity } = fromCode(c.weather_code);
  const p = PRESETS[kind];
  const cloudCover = clamp((c.cloud_cover ?? 0) / 100);
  let cloud = cloudCover;
  if (kind === 'fog') cloud = Math.max(cloud, 0.7);
  else if (p.precip > 0) cloud = Math.max(cloud, p.cloud * 0.9);
  else if (kind === 'cloudy') cloud = Math.max(cloud, 0.8);
  const precip = p.precip > 0 ? clamp(Math.max(intensity, c.precipitation / 8)) : 0;
  return {
    kind, code: c.weather_code, cloud, precip, ptype: p.ptype, thunder: p.thunder,
    fog: kind === 'fog' ? 1 : p.fog > 0 ? p.fog : (c.relative_humidity_2m > 96 && c.wind_speed_10m < 6 ? 0.35 : 0),
    wind: c.wind_speed_10m, gust: c.wind_gusts_10m, windDir: c.wind_direction_10m,
    temp: c.temperature_2m, feels: c.apparent_temperature, humidity: c.relative_humidity_2m,
    pressure: c.surface_pressure, uv, isDay: c.is_day === 1,
  };
}

// ---- network -------------------------------------------------------------
const API = 'https://api.open-meteo.com/v1/forecast';

export async function fetchForecast(lat: number, lon: number, signal?: AbortSignal): Promise<Forecast> {
  const url =
    `${API}?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}` +
    `&current=temperature_2m,apparent_temperature,relative_humidity_2m,is_day,precipitation,weather_code,cloud_cover,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m` +
    `&hourly=temperature_2m,weather_code,precipitation_probability,is_day&forecast_hours=24` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,uv_index_max,precipitation_probability_max` +
    `&timezone=auto&forecast_days=7&wind_speed_unit=kmh`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`weather ${res.status}`);
  const j = await res.json();
  const uv = j.daily?.uv_index_max?.[0] ?? 0;
  const now = weatherFromCurrent(j.current, uv);
  const hourly: Hour[] = (j.hourly?.time ?? []).map((t: string, i: number) => ({
    hour: parseInt(t.slice(11, 13), 10),
    temp: j.hourly.temperature_2m[i],
    kind: fromCode(j.hourly.weather_code[i]).kind,
    pop: j.hourly.precipitation_probability?.[i] ?? 0,
    isDay: j.hourly.is_day?.[i] === 1,
  }));
  const daily: Day[] = (j.daily?.time ?? []).map((t: string, i: number) => ({
    weekday: new Date(t + 'T12:00:00Z').getUTCDay(),
    kind: fromCode(j.daily.weather_code[i]).kind,
    max: j.daily.temperature_2m_max[i],
    min: j.daily.temperature_2m_min[i],
    uv: j.daily.uv_index_max?.[i] ?? 0,
    pop: j.daily.precipitation_probability_max?.[i] ?? 0,
  }));
  return {
    lat, lon, now, hourly, daily, tz: j.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
    utcOffset: j.utc_offset_seconds ?? 0, fetchedAt: Date.now(),
  };
}

export async function fetchAqi(lat: number, lon: number, signal?: AbortSignal): Promise<number | undefined> {
  try {
    const r = await fetch(
      `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&current=us_aqi`,
      { signal },
    );
    if (!r.ok) return undefined;
    const j = await r.json();
    return typeof j.current?.us_aqi === 'number' ? j.current.us_aqi : undefined;
  } catch {
    return undefined;
  }
}

export interface Place { name: string; lat: number; lon: number; country?: string }

export async function searchPlaces(q: string, signal?: AbortSignal): Promise<Place[]> {
  if (q.trim().length < 2) return [];
  const r = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q.trim())}&count=6&language=en&format=json`,
    { signal },
  );
  if (!r.ok) return [];
  const j = await r.json();
  return (j.results ?? []).map((x: any) => ({
    name: [x.name, x.admin1].filter(Boolean).join(', '),
    country: x.country, lat: x.latitude, lon: x.longitude,
  }));
}

// ---- cache + auto refresh ------------------------------------------------
const CACHE_KEY = 'weatherscape.forecast.v1';
export const REFRESH_MS = 15 * 60 * 1000;

function loadCache(lat: number, lon: number): Forecast | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const f = JSON.parse(raw) as Forecast;
    if (Math.abs(f.lat - lat) < 0.05 && Math.abs(f.lon - lon) < 0.05) return f;
  } catch { /* ignore */ }
  return null;
}

export type Status = 'idle' | 'loading' | 'ok' | 'offline' | 'error';

/** Fetches weather on a slow, battery-friendly schedule and survives sleep/offline. */
export class WeatherService {
  data: Forecast | null = null;
  status: Status = 'idle';
  onChange: () => void = () => {};
  private lat = NaN;
  private lon = NaN;
  private ctrl: AbortController | null = null;
  private timer = 0;
  private lastTick = Date.now();

  start(): void {
    const wake = () => {
      if (!document.hidden && this.isStale()) void this.refresh();
    };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', () => void this.refresh(true));
    window.addEventListener('focus', wake);
    // Detect resume-from-sleep: timers stall, so a big gap means the machine slept.
    this.timer = window.setInterval(() => {
      const now = Date.now();
      const gap = now - this.lastTick;
      this.lastTick = now;
      if (gap > 90_000 || (this.isStale() && !document.hidden)) void this.refresh(gap > 90_000);
    }, 30_000);
  }

  private isStale(): boolean {
    return !this.data || Date.now() - this.data.fetchedAt > REFRESH_MS;
  }

  setLocation(lat: number, lon: number): void {
    if (Math.abs(lat - this.lat) < 1e-4 && Math.abs(lon - this.lon) < 1e-4) return;
    this.lat = lat;
    this.lon = lon;
    const cached = loadCache(lat, lon);
    this.data = cached;
    this.onChange();
    void this.refresh(!cached || Date.now() - cached.fetchedAt > REFRESH_MS);
  }

  async refresh(force = false): Promise<void> {
    if (Number.isNaN(this.lat)) return;
    if (!force && !this.isStale()) return;
    if (!navigator.onLine) {
      this.status = 'offline';
      this.onChange();
      return;
    }
    this.ctrl?.abort();
    const ctrl = (this.ctrl = new AbortController());
    this.status = 'loading';
    this.onChange();
    try {
      const [f, aqi] = await Promise.all([
        fetchForecast(this.lat, this.lon, ctrl.signal),
        fetchAqi(this.lat, this.lon, ctrl.signal),
      ]);
      f.aqi = aqi;
      this.data = f;
      this.status = 'ok';
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(f)); } catch { /* quota */ }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
      this.status = navigator.onLine ? 'error' : 'offline';
    }
    this.onChange();
  }
}
