import { describe, expect, it } from 'vitest';
import { dominantSeason, moonIllum, moonPhaseName, seasonBlend, sunPos, sunTimes } from '../src/core/astro';

const utc = (s: string) => new Date(s + 'Z');

describe('sun', () => {
  it('is nearly overhead at the equator on the equinox at solar noon', () => {
    expect(sunPos(utc('2026-03-20T12:00:00'), 0, 0).alt).toBeGreaterThan(85);
  });
  it('is below the horizon at local midnight', () => {
    expect(sunPos(utc('2026-06-21T00:00:00'), 51.5, 0).alt).toBeLessThan(-10);
  });
  it('gives London sunrise/sunset close to the known June solstice times', () => {
    const t = sunTimes(utc('2026-06-21T12:00:00'), 51.5074, -0.1278);
    const mins = (d: Date) => d.getUTCHours() * 60 + d.getUTCMinutes();
    expect(Math.abs(mins(t.sunrise!) - (3 * 60 + 43))).toBeLessThan(6);
    expect(Math.abs(mins(t.sunset!) - (20 * 60 + 21))).toBeLessThan(6);
  });
  it('reports polar night / midnight sun as null times', () => {
    expect(sunTimes(utc('2026-12-21T12:00:00'), 78.2, 15.6).sunrise).toBeNull();
    expect(sunTimes(utc('2026-06-21T12:00:00'), 78.2, 15.6).sunset).toBeNull();
  });
});

describe('moon', () => {
  it('is new on 2024-01-11 and full on 2024-01-25', () => {
    expect(moonIllum(utc('2024-01-11T11:57:00')).fraction).toBeLessThan(0.03);
    expect(moonIllum(utc('2024-01-25T17:54:00')).fraction).toBeGreaterThan(0.97);
  });
  it('waxes before full and wanes after', () => {
    expect(moonIllum(utc('2024-01-20T00:00:00')).phase).toBeLessThan(0.5);
    expect(moonIllum(utc('2024-01-30T00:00:00')).phase).toBeGreaterThan(0.5);
  });
  it('names phases', () => {
    expect(moonPhaseName(0.5)).toBe('Full moon');
    expect(moonPhaseName(0)).toBe('New moon');
  });
});

describe('seasons', () => {
  it('follows the northern hemisphere calendar', () => {
    expect(dominantSeason(seasonBlend(utc('2026-07-15T00:00:00'), 45))).toBe('summer');
    expect(dominantSeason(seasonBlend(utc('2026-01-15T00:00:00'), 45))).toBe('winter');
    expect(dominantSeason(seasonBlend(utc('2026-10-15T00:00:00'), 45))).toBe('autumn');
    expect(dominantSeason(seasonBlend(utc('2026-04-25T00:00:00'), 45))).toBe('spring');
  });
  it('flips for the southern hemisphere', () => {
    expect(dominantSeason(seasonBlend(utc('2026-07-15T00:00:00'), -33))).toBe('winter');
    expect(dominantSeason(seasonBlend(utc('2026-01-15T00:00:00'), -33))).toBe('summer');
  });
  it('stays warm in the tropics', () => {
    expect(dominantSeason(seasonBlend(utc('2026-01-15T00:00:00'), 5))).toBe('summer');
  });
  it('cross-fades smoothly around a boundary', () => {
    const b = seasonBlend(utc('2026-03-20T00:00:00'), 45); // ~day 79: winter -> spring
    expect(b.t).toBeGreaterThan(0.2);
    expect(b.t).toBeLessThan(0.8);
  });
});
