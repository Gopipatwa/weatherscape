# Weatherscape

A living, lightweight weather world for **desktop (Windows, via Tauri)** and **any browser (PWA)**.
Pick a place and a scene; the sky, sun, moon, clouds, wind machines, lights, animals and seasons all follow the *real* time, date and weather there.

## Run it

```bash
npm install
npm run dev          # browser: http://localhost:5173
npm run build        # production web build -> dist/ (also installable as a PWA)
npm test             # unit tests (sun/moon/season math, weather mapping)

# desktop (needs Rust: https://rustup.rs)
npm run icons        # regenerate src-tauri/icons from the generated app-icon.png
npx tauri dev        # desktop app with hot reload
npx tauri build      # NSIS installer in src-tauri/target/release/bundle/
```

## Use it as your desktop wallpaper (Windows, Lively)

```bash
npm run build:wallpaper     # -> Weatherscape-Lively.zip  (+ wallpaper/ folder)
```

1. Install [Lively Wallpaper](https://github.com/rocksdanister/lively) (free, open source; also on the Microsoft Store).
2. Drag `Weatherscape-Lively.zip` into the Lively window (or **+ Add Wallpaper** → pick the zip), then **Set as wallpaper**.
3. Click the ⚙ on the wallpaper card in Lively → **Customize** to change scene, city, time (live or time-lapse), weather, season, fireworks, colour grade, info panel, units and quality.

The wallpaper build is a single classic script, so it runs straight from disk with no server. Lively pauses it when a fullscreen app is running or the battery is low, and the app itself stops rendering while hidden.

## What's alive

| Area | Behaviour |
|---|---|
| Sky | Sun and moon follow their real positions (computed offline). Moon shows its real phase. Dawn, golden hour, dusk, blue hour, night. Stars twinkle, shooting stars, aurora at high latitudes, rainbows after showers. |
| Weather | Live from Open-Meteo: clouds (count/density = real cover, drift = real wind), rain, drizzle, snow, sleet, hail, fog, thunderstorms with lightning, puddle splashes, snow build-up and melt, wet ground. |
| Wind | Windmills, turbines and the water pump spin by wind speed; trees, palms, flags, smoke, leaves and clouds lean with wind direction. |
| Life | Birds/gulls/eagles, bats at dusk, fireflies, villagers, horse cart, hens, cows, tractor, cars, boats, camel caravan. People and workers keep to local daytime hours. |
| Lights | Windows switch on one by one at dusk, go dark at bedtime (a few dim night-lights remain), street lamps, car headlights, lighthouse beam, campfires. |
| Fireworks | Random calm evenings, almost continuous around New Year, or press the 🎆 button / `W`. |
| Seasons | Auto from date and latitude (flips for the southern hemisphere), with smooth cross-fades: blossom, lush summer, falling autumn leaves, snow. |
| Scenes | Village, Urban city, Farmland, Mountain lake, Beach & harbor, Desert. Each is a plug-in module in `src/scenes/`. |

## Customize everything (⚙ or `S`)

Scene · time (live / manual slider / time-lapse up to a day per second) · weather (live / manual presets + sliders) · season · location (search, saved places, auto) ·
per-element toggles, density, animation speed, colour grade · quality (Auto/Eco/Balanced/High) and FPS cap · units, 12/24h, info panel, theme.
Desktop: always on top, borderless **widget mode**, start with Windows, tray icon (show/hide, click-through, quit).

Drag the info cards anywhere (touch: use the grip bar at the top of a card); double-click a card to reset it. In Lively there is an *Info panel position* corner picker.

Keys: `S` settings · `N` next scene · `1`–`6` pick scene · `W` fireworks · `H` info panel · `F` fullscreen.

## Auto-sync with your system

* Uses the system clock and timezone (and re-syncs after sleep).
* Location from the device (falls back to approximate IP location only if device location is denied). Pin a place any time.
* Weather refreshes every 15 min, on reconnect, and after wake; the last forecast is cached for offline use.
* UI follows the system light/dark theme unless overridden.

## Why it is light on battery and RAM

* Everything is drawn procedurally on one Canvas 2D: **no image files, ~110 KB JS (~40 KB gzipped)**.
* The slow-changing background is cached on an offscreen canvas and only redrawn when lighting/season changes.
* 30 FPS by default; **0 CPU while hidden or minimized**; 12 FPS when unfocused; **Eco** (15 FPS, fewer particles) on low battery, reduced-motion, or if frames run slow.
* Pooled typed-array particles, no per-frame allocation, DPR capped, DOM touched once per second.
* Desktop shell is Tauri (system WebView2), not a bundled Chromium.

## Project layout

```
src/core      astro (sun/moon/season), weather (Open-Meteo), world (live state), settings, loop/governor, location
src/render    renderer, sky, clouds, fx (rain/snow/birds/smoke/fog/lightning), fireworks, sprites
src/scenes    kit (shared drawing helpers) + one file per scene
src/ui        HUD, settings panel, styles
src-tauri     desktop shell (tray, widget window, autostart)
tests         vitest unit tests
```

### Adding a scene
Create `src/scenes/<name>.ts` exporting a function that returns a `Scene` (`layout`, `drawStatic`, `drawDynamic`, `drawLights`), register it in `src/scenes/index.ts` and add its id to `SceneId` in `src/core/settings.ts`.

## Data sources

[Open-Meteo](https://open-meteo.com) (weather, geocoding, air quality; free, no API key), BigDataCloud (reverse geocoding name), GeoJS (IP fallback). Nothing else is contacted and no analytics are collected.
