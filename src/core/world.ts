import { moonIllum, moonPos, seasonBlend, dominantSeason, sunPos, sunTimes, type Season, type SeasonBlend } from './astro';
import { clamp, ease, hex, lerp, mix, luma, smooth, type RGB } from './util';
import { presetWeather, PRESETS, type Forecast, type Kind, type PType, type Weather } from './weather';
import type { Settings } from './settings';
import { FALLBACK, systemTimeZone } from './location';

// ---- sky + light tables, keyed by sun altitude (degrees) ------------------
interface SkyStop { alt: number; top: RGB; mid: RGB; hor: RGB; amb: RGB }
const S = (alt: number, top: string, mid: string, hor: string, amb: RGB): SkyStop =>
  ({ alt, top: hex(top), mid: hex(mid), hor: hex(hor), amb });

const SKY: SkyStop[] = [
  S(-90, '#03040d', '#060a1c', '#0b1233', [0.2, 0.25, 0.42]),
  S(-18, '#03040d', '#060a1c', '#0b1233', [0.2, 0.25, 0.42]),
  S(-12, '#0a1233', '#142450', '#24336a', [0.27, 0.32, 0.5]),
  S(-6, '#1d2f66', '#5a4d8a', '#e8836a', [0.5, 0.45, 0.62]),
  S(-1, '#2f5aa0', '#b4709a', '#ff9a5a', [0.96, 0.7, 0.58]),
  S(3, '#3f78c0', '#d99a96', '#ffbf7a', [1, 0.84, 0.72]),
  S(10, '#3d86d4', '#8cb8e6', '#d9e6f2', [1, 0.95, 0.88]),
  S(25, '#2b7bd6', '#6fb2ee', '#a8d8f8', [1, 1, 1]),
  S(90, '#2b7bd6', '#6fb2ee', '#a8d8f8', [1, 1, 1]),
];

// ---- season palettes -----------------------------------------------------
export interface Pal {
  grass: RGB; grassFar: RGB; hill: RGB; leaf: RGB; leaf2: RGB; crop: RGB;
  leafAmt: number; blossom: number;
}
const P = (g: string, gf: string, h: string, l: string, l2: string, crop: string, leafAmt: number, blossom: number): Pal =>
  ({ grass: hex(g), grassFar: hex(gf), hill: hex(h), leaf: hex(l), leaf2: hex(l2), crop: hex(crop), leafAmt, blossom });

const PALS: Pal[] = [
  P('#7d8868', '#8e9a80', '#6f7f78', '#7a6552', '#6b5848', '#a89a6a', 0.04, 0), // winter
  P('#78c864', '#96cd82', '#78aa78', '#8cd26e', '#f5aac8', '#a6d060', 1, 0.7), // spring
  P('#46a546', '#6eaf64', '#5a9664', '#37963c', '#2a7d32', '#d8b845', 1, 0), // summer
  P('#a0a046', '#b4a55a', '#968250', '#e08c28', '#bc4623', '#c9a23c', 0.88, 0), // autumn
];

function lerpPal(a: Pal, b: Pal, t: number): Pal {
  if (t <= 0) return a;
  const o: any = {};
  for (const k of Object.keys(a) as (keyof Pal)[]) {
    const av = a[k], bv = b[k];
    o[k] = typeof av === 'number' ? lerp(av, bv as number, t) : mix(av as RGB, bv as RGB, t);
  }
  return o as Pal;
}

export interface Col {
  grass: RGB; grassFar: RGB; hill: RGB; leaf: RGB; leaf2: RGB; trunk: RGB; crop: RGB; snow: RGB; pine: RGB;
}

const SNOW: RGB = [238, 244, 252];
const sysOffset = () => -new Date().getTimezoneOffset() * 60;

export class World {
  // place + clock
  lat = FALLBACK.lat;
  lon = FALLBACK.lon;
  tz = systemTimeZone();
  utcOffset = sysOffset();
  date = new Date();
  /** local clock at the viewed place: hours 0..24 and month*100+day */
  localHour = 12;
  localMD = 101;

  // astronomy
  sunAlt = 30; sunX = 0.5; sunAz = 0;
  moonAlt = -30; moonX = 0.5; moonPhase = 0.5; moonFraction = 0.5;
  sunrise: Date | null = null;
  sunset: Date | null = null;
  daylight = 1; // 0 night .. 1 day
  night = 0; // 0..1 stars, moon glow
  lamp = 0; // 0..1 how much artificial light is on

  // look
  skyTop: RGB = [43, 123, 214]; skyMid: RGB = [111, 178, 238]; skyHor: RGB = [168, 216, 248];
  ambient: RGB = [1, 1, 1];
  ambientKey = 0;
  season: Season = 'summer';
  seasonBlend: SeasonBlend = { from: 2, to: 2, t: 0 };
  pal: Pal = PALS[2];
  palKey = 0;
  col!: Col;

  // smoothed weather
  kind: Kind = 'clear';
  cloud = 0.1; precip = 0; ptype: PType = 'none'; thunder = 0; fog = 0;
  wind = 9; windDir = 270; windX = 1; temp = 20; feels = 20; humidity = 50;
  snow = 0; wet = 0; storm = 0; gray = 0;
  target: Weather = presetWeather('clear');

  // anim helpers
  fan = 0; // integrated rotation (radians) for wind machines
  private simMs = Date.now();
  private lastMode: string = '';
  private astroAt = 0;
  private astroKey = '';
  private firstWeather = true;

  constructor() {
    this.recolor();
  }

  /** Place the world somewhere; also adopts the place's timezone when known. */
  setPlace(lat: number, lon: number): void {
    this.lat = lat;
    this.lon = lon;
  }

  update(dt: number, nowMs: number, s: Settings, f: Forecast | null): void {
    if (f) {
      this.tz = f.tz;
      this.utcOffset = f.utcOffset;
    } else {
      this.tz = systemTimeZone();
      this.utcOffset = sysOffset();
    }
    const loc = s.location;
    if (loc) {
      this.setPlace(loc.lat, loc.lon);
      // Offline and looking at a far-away place: estimate its clock from longitude.
      if (!f && loc.mode === 'manual') {
        const n = Math.round(loc.lon / 15);
        this.utcOffset = n * 3600;
        this.tz = n === 0 ? 'UTC' : `Etc/GMT${n > 0 ? '-' : '+'}${Math.abs(n)}`;
      }
    }

    // ---- clock ----------------------------------------------------------
    const mode = s.timeMode;
    if (mode !== this.lastMode) { this.simMs = nowMs; this.lastMode = mode; this.astroAt = 0; }
    let ms = nowMs;
    if (mode === 'manual') {
      const off = this.utcOffset * 1000;
      ms = Math.floor((nowMs + off) / 864e5) * 864e5 - off + s.manualHour * 3.6e6;
    } else if (mode === 'lapse') {
      this.simMs += dt * 1000 * s.lapseSpeed;
      ms = this.simMs;
    }
    this.date = new Date(ms);
    const loc2 = new Date(ms + this.utcOffset * 1000);
    this.localHour = loc2.getUTCHours() + loc2.getUTCMinutes() / 60;
    this.localMD = (loc2.getUTCMonth() + 1) * 100 + loc2.getUTCDate();

    // ---- astronomy (throttled unless time is moving fast) ---------------
    const key = `${mode}|${s.manualHour}|${this.lat.toFixed(2)}|${this.lon.toFixed(2)}`;
    if (mode === 'lapse' || nowMs - this.astroAt > 1000 || key !== this.astroKey) {
      this.astroAt = nowMs;
      this.astroKey = key;
      this.updateAstro();
    }

    // ---- weather ---------------------------------------------------------
    this.target = this.buildTarget(s, f);
    this.smoothWeather(dt);

    // ---- derived look ----------------------------------------------------
    this.updateSeason(s);
    this.updateSky();
    this.fan += dt * (this.wind < 3 ? 0.15 : 0.35 + this.wind * 0.06);
  }

  private updateAstro(): void {
    const sp = sunPos(this.date, this.lat, this.lon);
    const mp = moonPos(this.date, this.lat, this.lon);
    const mi = moonIllum(this.date);
    this.sunAlt = sp.alt;
    this.moonAlt = mp.alt;
    const face = this.lat >= 0 ? 0 : Math.PI;
    const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
    this.sunAz = sp.az;
    this.sunX = clamp(0.5 + wrap(sp.az - face) / (150 * (Math.PI / 180)) * 0.5, -0.1, 1.1);
    this.moonX = clamp(0.5 + wrap(mp.az - face) / (150 * (Math.PI / 180)) * 0.5, -0.1, 1.1);
    this.moonPhase = mi.phase;
    this.moonFraction = mi.fraction;
    const t = sunTimes(this.date, this.lat, this.lon);
    this.sunrise = t.sunrise;
    this.sunset = t.sunset;
  }

  private buildTarget(s: Settings, f: Forecast | null): Weather {
    if (s.weatherMode === 'manual') {
      const p = PRESETS[s.manualKind];
      const w = presetWeather(s.manualKind);
      w.cloud = s.manualCloud;
      w.wind = s.manualWind;
      w.gust = s.manualWind * 1.4;
      w.temp = w.feels = s.manualTemp;
      w.ptype = p.ptype === 'rain' && s.manualTemp < 0 ? 'snow' : p.ptype;
      return w;
    }
    return f?.now ?? presetWeather('clear');
  }

  private smoothWeather(dt: number): void {
    const T = this.target;
    const k = this.firstWeather ? 1 : ease(dt, 0.7);
    this.firstWeather = false;
    this.kind = T.kind;
    this.cloud = lerp(this.cloud, T.cloud, k);
    this.fog = lerp(this.fog, T.fog, k);
    this.wind = lerp(this.wind, T.wind, k);
    this.temp = lerp(this.temp, T.temp, k);
    this.feels = lerp(this.feels, T.feels, k);
    this.humidity = T.humidity;
    // wind direction: shortest-arc smoothing
    let dd = ((T.windDir - this.windDir + 540) % 360) - 180;
    this.windDir = (this.windDir + dd * k + 360) % 360;
    this.windX = Math.sin((this.windDir * Math.PI) / 180) * (this.lat >= 0 ? 1 : -1);
    this.thunder = lerp(this.thunder, T.thunder ? 1 : 0, k);
    // precipitation type changes go through zero so rain visibly turns into snow
    let target = T.precip;
    if (T.ptype !== this.ptype) {
      target = 0;
      if (this.precip < 0.03) { this.ptype = T.ptype; this.precip = 0; }
    }
    this.precip = lerp(this.precip, target, k * 1.3);
    if (this.precip < 0.01 && T.ptype === 'none') this.ptype = 'none';
    this.storm = clamp(this.thunder * 0.8 + (this.wind > 30 ? (this.wind - 30) / 40 : 0));
    this.gray = clamp(this.cloud * 0.5 + this.precip * 0.4 + this.fog * 0.3 + this.storm * 0.3);

    // slow surface state: snow cover and wet ground
    const snowing = this.ptype === 'snow' || this.ptype === 'sleet';
    const snowTarget = snowing && this.precip > 0.05 ? 1 : this.temp <= 0 ? 0.85 : this.temp > 3 ? 0 : this.snow;
    this.snow = lerp(this.snow, snowTarget, ease(dt, snowTarget > this.snow ? 0.02 : 0.004));
    const wetTarget = this.ptype === 'rain' || this.ptype === 'hail' ? clamp(this.precip * 1.4) : this.fog > 0.5 ? 0.3 : 0;
    this.wet = lerp(this.wet, wetTarget, ease(dt, wetTarget > this.wet ? 0.15 : 0.01));
  }

  private updateSeason(s: Settings): void {
    let b = seasonBlend(this.date, this.lat);
    if (s.season !== 'auto') {
      const i = ['winter', 'spring', 'summer', 'autumn'].indexOf(s.season);
      b = { from: i, to: i, t: 0 };
    }
    this.seasonBlend = b;
    this.season = dominantSeason(b);
    const q = Math.round(b.t * 24);
    const k = b.from * 1000 + b.to * 100 + q + Math.round(this.snow * 20) * 100000 + Math.round(this.wet * 10) * 10000000;
    if (k !== this.palKey) {
      this.palKey = k;
      this.pal = lerpPal(PALS[b.from], PALS[b.to], q / 24);
      this.recolor();
    }
  }

  private recolor(): void {
    const p = this.pal;
    const snow = this.snow * 0.92;
    const dark = 1 - this.wet * 0.16;
    const g = (c: RGB, sn = snow): RGB => {
      const m = mix(c, SNOW, sn);
      return [m[0] * dark, m[1] * dark, m[2] * dark];
    };
    this.col = {
      grass: g(p.grass), grassFar: g(p.grassFar), hill: g(p.hill, snow * 0.8), leaf: mix(p.leaf, SNOW, snow * 0.5),
      leaf2: mix(p.leaf2, SNOW, snow * 0.5), trunk: hex('#5c4030'), crop: g(p.crop), snow: SNOW,
      pine: mix(hex('#2a6648'), SNOW, snow * 0.45),
    };
  }

  private updateSky(): void {
    const alt = this.sunAlt;
    let i = 0;
    while (i < SKY.length - 2 && alt > SKY[i + 1].alt) i++;
    const a = SKY[i], b = SKY[i + 1];
    const t = clamp((alt - a.alt) / (b.alt - a.alt));
    let top = mix(a.top, b.top, t), mid = mix(a.mid, b.mid, t), hor = mix(a.hor, b.hor, t);
    let amb = mix(a.amb, b.amb, t);

    this.daylight = smooth(-6, 8, alt);
    this.night = 1 - smooth(-14, -3, alt);

    // weather greys + darkens the whole sky
    const g = this.gray;
    const grayify = (c: RGB, dim: number): RGB => {
      const l = luma(c) * dim;
      return mix(c, [l, l * 1.02, l * 1.08], clamp(g * 0.85));
    };
    const dim = 1 - this.storm * 0.35 - this.precip * 0.12;
    top = grayify(top, dim * 0.92);
    mid = grayify(mid, dim);
    hor = grayify(hor, dim * 1.02);
    // fog turns the horizon milky
    const fogc: RGB = [190 * (0.25 + 0.75 * this.daylight), 196 * (0.25 + 0.75 * this.daylight), 205 * (0.3 + 0.7 * this.daylight)];
    top = mix(top, fogc, this.fog * 0.45);
    mid = mix(mid, fogc, this.fog * 0.6);
    hor = mix(hor, fogc, this.fog * 0.75);
    this.skyTop = top; this.skyMid = mid; this.skyHor = hor;

    // moonlight lifts the night ambient a little
    const moonUp = smooth(-2, 10, this.moonAlt) * this.moonFraction * this.night;
    amb = [amb[0] + moonUp * 0.07, amb[1] + moonUp * 0.09, amb[2] + moonUp * 0.12];
    const al = luma([amb[0] * 255, amb[1] * 255, amb[2] * 255]) / 255;
    const flat = 1 - g * 0.22 - this.storm * 0.18;
    amb = mix(amb, [al, al, al * 1.03], g * 0.55);
    this.ambient = [clamp(amb[0] * flat), clamp(amb[1] * flat), clamp(amb[2] * flat)];
    const q = (v: number) => Math.round(v * 40);
    this.ambientKey = (q(this.ambient[0]) * 41 + q(this.ambient[1])) * 41 + q(this.ambient[2]);

    // artificial lights: on from dusk, earlier when it is gloomy
    this.lamp = clamp(1 - smooth(-6, 4, alt) + (this.gray > 0.55 ? (this.gray - 0.55) * 1.1 * this.daylight : 0));
  }
}
