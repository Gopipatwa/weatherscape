/**
 * Offline astronomy: sun + moon position, moon phase, sunrise/sunset and season.
 * Based on the well-known low-precision formulas (Meeus / SunCalc style).
 * No network needed, so day/night is always correct for any place and any date.
 */
const rad = Math.PI / 180;
const DAY_MS = 86400000;
const J1970 = 2440588;
const J2000 = 2451545;
const E = rad * 23.4397; // obliquity of the Earth

const toJulian = (d: Date) => d.valueOf() / DAY_MS - 0.5 + J1970;
const fromJulian = (j: number) => new Date((j + 0.5 - J1970) * DAY_MS);
const toDays = (d: Date) => toJulian(d) - J2000;

const rightAscension = (l: number, b: number) =>
  Math.atan2(Math.sin(l) * Math.cos(E) - Math.tan(b) * Math.sin(E), Math.cos(l));
const declination = (l: number, b: number) =>
  Math.asin(Math.sin(b) * Math.cos(E) + Math.cos(b) * Math.sin(E) * Math.sin(l));
const azimuth = (H: number, phi: number, dec: number) =>
  Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi));
const altitude = (H: number, phi: number, dec: number) =>
  Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
const siderealTime = (d: number, lw: number) => rad * (280.16 + 360.9856235 * d) - lw;

const solarMeanAnomaly = (d: number) => rad * (357.5291 + 0.98560028 * d);
function eclipticLongitude(M: number) {
  const C = rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
  return M + C + rad * 102.9372 + Math.PI;
}
function sunCoords(d: number) {
  const L = eclipticLongitude(solarMeanAnomaly(d));
  return { dec: declination(L, 0), ra: rightAscension(L, 0) };
}

export interface BodyPos {
  /** altitude above the horizon in degrees */
  alt: number;
  /** azimuth in radians measured from south, positive towards west */
  az: number;
}

export function sunPos(date: Date, lat: number, lon: number): BodyPos {
  const lw = rad * -lon, phi = rad * lat, d = toDays(date);
  const c = sunCoords(d);
  const H = siderealTime(d, lw) - c.ra;
  return { alt: altitude(H, phi, c.dec) / rad, az: azimuth(H, phi, c.dec) };
}

function moonCoords(d: number) {
  const L = rad * (218.316 + 13.176396 * d);
  const M = rad * (134.963 + 13.064993 * d);
  const F = rad * (93.272 + 13.22935 * d);
  const l = L + rad * 6.289 * Math.sin(M);
  const b = rad * 5.128 * Math.sin(F);
  return { ra: rightAscension(l, b), dec: declination(l, b), dist: 385001 - 20905 * Math.cos(M) };
}

export function moonPos(date: Date, lat: number, lon: number): BodyPos {
  const lw = rad * -lon, phi = rad * lat, d = toDays(date);
  const c = moonCoords(d);
  const H = siderealTime(d, lw) - c.ra;
  return { alt: altitude(H, phi, c.dec) / rad, az: azimuth(H, phi, c.dec) };
}

export interface MoonIllum {
  /** illuminated fraction 0..1 */
  fraction: number;
  /** 0 = new, 0.25 = first quarter, 0.5 = full, 0.75 = last quarter */
  phase: number;
}

export function moonIllum(date: Date): MoonIllum {
  const d = toDays(date);
  const s = sunCoords(d), m = moonCoords(d);
  const sdist = 149598000;
  const phi = Math.acos(
    Math.sin(s.dec) * Math.sin(m.dec) + Math.cos(s.dec) * Math.cos(m.dec) * Math.cos(s.ra - m.ra),
  );
  const inc = Math.atan2(sdist * Math.sin(phi), m.dist - sdist * Math.cos(phi));
  const angle = Math.atan2(
    Math.cos(s.dec) * Math.sin(s.ra - m.ra),
    Math.sin(s.dec) * Math.cos(m.dec) - Math.cos(s.dec) * Math.sin(m.dec) * Math.cos(s.ra - m.ra),
  );
  return {
    fraction: (1 + Math.cos(inc)) / 2,
    phase: 0.5 + (0.5 * inc * (angle < 0 ? -1 : 1)) / Math.PI,
  };
}

export function moonPhaseName(phase: number): string {
  const p = ((phase % 1) + 1) % 1;
  if (p < 0.03 || p > 0.97) return 'New moon';
  if (p < 0.22) return 'Waxing crescent';
  if (p < 0.28) return 'First quarter';
  if (p < 0.47) return 'Waxing gibbous';
  if (p < 0.53) return 'Full moon';
  if (p < 0.72) return 'Waning gibbous';
  if (p < 0.78) return 'Last quarter';
  return 'Waning crescent';
}

const J0 = 0.0009;
export interface SunTimes {
  sunrise: Date | null;
  sunset: Date | null;
  noon: Date;
}

export function sunTimes(date: Date, lat: number, lon: number): SunTimes {
  const lw = rad * -lon, phi = rad * lat, d = toDays(date);
  const n = Math.round(d - J0 - lw / (2 * Math.PI));
  const ds = J0 + lw / (2 * Math.PI) + n;
  const M = solarMeanAnomaly(ds);
  const L = eclipticLongitude(M);
  const dec = declination(L, 0);
  const noon = J2000 + ds + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
  const h = -0.833 * rad;
  const cosw = (Math.sin(h) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec));
  if (cosw > 1 || cosw < -1) return { sunrise: null, sunset: null, noon: fromJulian(noon) };
  const w = Math.acos(cosw);
  const a = J0 + (w + lw) / (2 * Math.PI) + n;
  const set = J2000 + a + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
  return { sunrise: fromJulian(noon - (set - noon)), sunset: fromJulian(set), noon: fromJulian(noon) };
}

// ---- seasons -------------------------------------------------------------
export type Season = 'winter' | 'spring' | 'summer' | 'autumn';
export const SEASONS: Season[] = ['winter', 'spring', 'summer', 'autumn'];

export function dayOfYear(date: Date): number {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  return Math.floor((date.getTime() - start) / DAY_MS);
}

export interface SeasonBlend {
  from: number; // index into SEASONS
  to: number;
  /** 0..1 progress of the cross-fade from -> to (0 most of the year) */
  t: number;
}

const BOUNDS = [355, 79, 172, 265]; // start day-of-year of winter, spring, summer, autumn (north)
const FADE = 12; // days on each side of a boundary

/** Continuous season position, flipped automatically for the southern hemisphere. */
export function seasonBlend(date: Date, lat: number): SeasonBlend {
  if (Math.abs(lat) < 12) return { from: 2, to: 2, t: 0 };
  let d = dayOfYear(date);
  if (lat < 0) d = (d + 182.6) % 365;
  for (let i = 0; i < 4; i++) {
    let diff = d - BOUNDS[i];
    if (diff > 182.5) diff -= 365;
    if (diff < -182.5) diff += 365;
    if (Math.abs(diff) < FADE) {
      const x = (diff + FADE) / (2 * FADE);
      return { from: (i + 3) % 4, to: i, t: x * x * (3 - 2 * x) };
    }
  }
  // inside a season
  let idx = 0;
  if (d >= 79 && d < 172) idx = 1;
  else if (d >= 172 && d < 265) idx = 2;
  else if (d >= 265 && d < 355) idx = 3;
  return { from: idx, to: idx, t: 0 };
}

export const dominantSeason = (b: SeasonBlend): Season => SEASONS[b.t > 0.5 ? b.to : b.from];
