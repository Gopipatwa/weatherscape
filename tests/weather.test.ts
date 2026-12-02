import { describe, expect, it } from 'vitest';
import { fromCode, presetWeather, weatherFromCurrent } from '../src/core/weather';

const base = {
  temperature_2m: 10, apparent_temperature: 8, relative_humidity_2m: 70, is_day: 1, precipitation: 0,
  weather_code: 0, cloud_cover: 0, wind_speed_10m: 12, wind_direction_10m: 270, wind_gusts_10m: 20, surface_pressure: 1010,
};

describe('weather codes', () => {
  it('maps WMO codes to scene kinds', () => {
    expect(fromCode(0).kind).toBe('clear');
    expect(fromCode(45).kind).toBe('fog');
    expect(fromCode(63)).toEqual({ kind: 'rain', intensity: 0.65 });
    expect(fromCode(75).kind).toBe('snow');
    expect(fromCode(95).kind).toBe('storm');
    expect(fromCode(99).kind).toBe('hail');
    expect(fromCode(12345).kind).toBe('cloudy');
  });
});

describe('live conditions', () => {
  it('uses real cloud cover for clear/partly skies', () => {
    expect(weatherFromCurrent({ ...base, weather_code: 2, cloud_cover: 55 }).cloud).toBeCloseTo(0.55);
  });
  it('forces a dark sky for rain even if cover is reported low', () => {
    const w = weatherFromCurrent({ ...base, weather_code: 63, cloud_cover: 20 });
    expect(w.cloud).toBeGreaterThan(0.8);
    expect(w.ptype).toBe('rain');
    expect(w.precip).toBeGreaterThan(0.6);
  });
  it('flags thunder only for storms', () => {
    expect(weatherFromCurrent({ ...base, weather_code: 95 }).thunder).toBe(true);
    expect(weatherFromCurrent({ ...base, weather_code: 63 }).thunder).toBe(false);
  });
  it('presets are internally consistent', () => {
    expect(presetWeather('snow').ptype).toBe('snow');
    expect(presetWeather('clear').precip).toBe(0);
  });
});
