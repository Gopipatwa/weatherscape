import type { Place } from './weather';

export const FALLBACK: Place = { name: 'London', lat: 51.5072, lon: -0.1276, country: 'United Kingdom' };

function geolocate(timeout = 8000): Promise<{ lat: number; lon: number }> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('unsupported'));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }),
      reject,
      { timeout, maximumAge: 3600_000, enableHighAccuracy: false },
    );
  });
}

async function reverseName(lat: number, lon: number): Promise<string | undefined> {
  try {
    const r = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`,
    );
    if (!r.ok) return undefined;
    const j = await r.json();
    return j.city || j.locality || j.principalSubdivision || undefined;
  } catch {
    return undefined;
  }
}

async function ipLocate(): Promise<Place | undefined> {
  try {
    const r = await fetch('https://get.geojs.io/v1/ip/geo.json');
    if (!r.ok) return undefined;
    const j = await r.json();
    const lat = parseFloat(j.latitude), lon = parseFloat(j.longitude);
    if (Number.isNaN(lat) || Number.isNaN(lon)) return undefined;
    return { name: j.city || j.region || 'My location', country: j.country, lat, lon };
  } catch {
    return undefined;
  }
}

/** Device location first (precise), then approximate IP location. */
export async function detectLocation(): Promise<Place | undefined> {
  try {
    const p = await geolocate();
    const name = (await reverseName(p.lat, p.lon)) ?? 'My location';
    return { name, lat: p.lat, lon: p.lon };
  } catch {
    return ipLocate();
  }
}

export const systemTimeZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone;
