import { moonPhaseName } from '../core/astro';
import { SCENE_IDS, type Settings, type Store } from '../core/settings';
import { KIND_LABEL, KINDS, PRESETS, kindIcon, searchPlaces, type Kind, type Place, type WeatherService } from '../core/weather';
import type { World } from '../core/world';
import type { Governor } from '../core/loop';
import type { Renderer } from '../render/renderer';
import { SCENE_INFO } from '../scenes';
import * as desktop from '../desktop';
import { installDrag } from './drag';

interface Hooks { locate: (force: boolean) => Promise<void> }

const $ = <T extends HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const MOONS = ['🌑', '🌒', '🌓', '🌔', '🌕', '🌖', '🌗', '🌘'];
const SEASON_BTN: [string, string][] = [['auto', 'Auto'], ['spring', '🌸 Spring'], ['summer', '☀️ Summer'], ['autumn', '🍂 Autumn'], ['winter', '❄️ Winter']];
const ELEMENTS: [string, string][] = [
  ['clouds', 'Clouds'], ['sun', 'Sun'], ['moon', 'Moon'], ['stars', 'Stars & aurora'], ['birds', 'Birds & bats'],
  ['lights', 'Building lights'], ['smoke', 'Chimney smoke'], ['wind', 'Wind (fans, sway, flags)'],
  ['life', 'Life (people, cars, animals)'], ['weatherfx', 'Rain / snow / fog'], ['seasonal', 'Leaves, petals, fireflies'],
  ['extras', 'Rainbows, shooting stars'], ['fireworks', 'Fireworks'],
];

export class UI {
  private panel = $<HTMLElement>('#panel');
  private hud = $<HTMLElement>('#hud');
  private toolbar = $<HTMLElement>('#toolbar');
  private toastEl = $<HTMLElement>('#toast');
  private last = new Map<string, string>();
  private fmtKey = '';
  private fmt!: Intl.DateTimeFormat;
  private dateFmt!: Intl.DateTimeFormat;
  private hideTimer = 0;
  private toastTimer = 0;
  private searchTimer = 0;
  private lastSecond = -1;
  private fullscreen = false;

  constructor(
    private store: Store,
    private world: World,
    private weather: WeatherService,
    private renderer: Renderer,
    private governor: Governor,
    private hooks: Hooks,
  ) {
    this.buildHud();
    this.buildToolbar();
    this.buildPanel();
    this.bind();
    installDrag(store, { main: $('.hud-main', this.hud), fc: $('.hud-fc', this.hud) });
    this.applyChrome();
    store.subscribe((s, path) => {
      this.sync();
      if (['hud', 'forecast', 'theme', 'desktop.widget'].includes(path) || path === 'reset') this.applyChrome();
      if (path === 'saved' || path === 'location' || path === 'reset') this.renderSaved();
      this.last.clear();
      this.lastSecond = -1;
    });
    weather.onChange = () => { this.last.clear(); this.lastSecond = -1; };
    this.sync();
    this.renderSaved();
    this.poke();
  }

  // ---------------------------------------------------------------- build
  private buildHud(): void {
    this.hud.innerHTML = `
      <section class="card hud-main"><div class="grip" aria-hidden="true"></div>
        <div class="row between">
          <button class="link" data-act="location" title="Change location">📍 <span data-f="loc">Locating…</span></button>
          <span class="pill" data-f="status"></span>
        </div>
        <div class="clock"><span data-f="clock">--:--</span><span class="date" data-f="date"></span></div>
        <div class="now"><span class="temp" data-f="temp">--°</span>
          <span class="cond"><span class="icon" data-f="icon">⛅</span><span data-f="cond"></span><small data-f="feels"></small></span></div>
        <div class="stats">
          <div><label>Wind</label><b><i class="arrow" data-f="arrow">↑</i><span data-f="wind"></span></b></div>
          <div><label>Humidity</label><b data-f="hum"></b></div>
          <div><label>UV</label><b data-f="uv"></b></div>
          <div><label>Air</label><b data-f="aqi"></b></div>
          <div><label>Pressure</label><b data-f="pres"></b></div>
          <div><label>Clouds</label><b data-f="cloud"></b></div>
          <div><label>Sunrise</label><b data-f="rise"></b></div>
          <div><label>Sunset</label><b data-f="set"></b></div>
          <div class="wide"><label>Moon</label><b data-f="moon"></b></div>
        </div>
      </section>
      <section class="card hud-fc" data-f="fc"><div class="grip" aria-hidden="true"></div>
        <div class="hours" data-f="hours"></div>
        <div class="days" data-f="days"></div>
      </section>`;
  }

  private buildToolbar(): void {
    this.toolbar.innerHTML = `
      <button data-act="settings" title="Settings (S)" aria-label="Settings">⚙️</button>
      <button data-act="scene" title="Next scene (N)" aria-label="Next scene">🎬</button>
      <button data-act="fireworks" title="Fireworks (W)" aria-label="Fireworks">🎆</button>
      <button data-act="hud" title="Cycle info panel (H)" aria-label="Toggle info">🪟</button>
      <button data-act="fullscreen" title="Fullscreen (F)" aria-label="Fullscreen">⛶</button>`;
  }

  private seg(key: string, items: [string, string][], num = false): string {
    return `<div class="seg">${items.map(([v, l]) => `<button data-k="${key}" data-v="${v}" ${num ? 'data-t="n"' : ''}>${l}</button>`).join('')}</div>`;
  }

  private range(key: string, min: number, max: number, step: number, out: string): string {
    return `<div class="range"><input type="range" data-k="${key}" min="${min}" max="${max}" step="${step}"><output data-o="${out}"></output></div>`;
  }

  private buildPanel(): void {
    const sceneBtns = SCENE_IDS.map((id) => {
      const i = SCENE_INFO[id];
      return `<button class="scn" data-k="scene" data-v="${id}"><span>${i.icon}</span><b>${i.name}</b><small>${i.blurb}</small></button>`;
    }).join('');
    const kindBtns = KINDS.map((k) => `<button data-act="kind" data-v="${k}">${kindIcon(k)}<small>${KIND_LABEL[k]}</small></button>`).join('');
    const checks = ELEMENTS.map(([k, l]) => `<label class="chk"><input type="checkbox" data-k="elements.${k}"><span>${l}</span></label>`).join('');
    const desk = desktop.isDesktop
      ? `<details open><summary>Desktop</summary>
          <label class="chk"><input type="checkbox" data-k="desktop.alwaysOnTop"><span>Always on top</span></label>
          <label class="chk"><input type="checkbox" data-k="desktop.widget"><span>Widget mode (small, borderless)</span></label>
          <label class="chk"><input type="checkbox" data-k="desktop.autostart"><span>Start with Windows</span></label>
        </details>` : '';

    this.panel.innerHTML = `
      <header><h2>Weatherscape</h2><button data-act="close" aria-label="Close settings">✕</button></header>
      <div class="scroll">
      <details open><summary>Scene</summary><div class="grid2">${sceneBtns}</div></details>

      <details open><summary>Time of day</summary>
        ${this.seg('timeMode', [['live', '🔄 Live (system)'], ['manual', 'Manual'], ['lapse', '⏩ Time-lapse']])}
        <div class="only-manual"><label class="lbl">Hour</label>${this.range('manualHour', 0, 24, 0.05, 'manualHour')}</div>
        <div class="only-lapse"><label class="lbl">Speed</label>
          ${this.seg('lapseSpeed', [['60', '1 min/s'], ['600', '10 min/s'], ['3600', '1 h/s'], ['43200', '12 h/s'], ['86400', '1 day/s']], true)}</div>
        <p class="hint" data-f="timehint"></p>
      </details>

      <details open><summary>Weather</summary>
        ${this.seg('weatherMode', [['live', '📡 Live'], ['manual', 'Manual']])}
        <div class="only-wmanual">
          <div class="kinds">${kindBtns}</div>
          <label class="lbl">Cloud cover</label>${this.range('manualCloud', 0, 1, 0.01, 'manualCloud')}
          <label class="lbl">Wind</label>${this.range('manualWind', 0, 90, 1, 'manualWind')}
          <label class="lbl">Temperature</label>${this.range('manualTemp', -30, 48, 1, 'manualTemp')}
        </div>
      </details>

      <details><summary>Season</summary>${this.seg('season', SEASON_BTN)}<p class="hint">Auto follows the date and flips for the southern hemisphere.</p></details>

      <details><summary>Location</summary>
        <div class="row"><input type="search" id="q" placeholder="Search a city…" autocomplete="off"></div>
        <div id="results" class="results"></div>
        <div class="row gap"><button class="btn" data-act="locate">📍 Use my location</button><button class="btn" data-act="save">☆ Save this place</button></div>
        <div id="saved" class="chips"></div>
      </details>

      <details><summary>Elements &amp; look</summary>
        <div class="checks">${checks}</div>
        <label class="lbl">Density</label>${this.range('density', 0.2, 1.5, 0.05, 'density')}
        <label class="lbl">Animation speed</label>${this.range('speed', 0.25, 2, 0.05, 'speed')}
        <label class="lbl">Colour grade</label>
        ${this.seg('grade', [['none', 'None'], ['warm', 'Warm'], ['cool', 'Cool'], ['dream', 'Dream'], ['mono', 'Mono']])}
      </details>

      <details><summary>Performance</summary>
        ${this.seg('quality', [['auto', 'Auto'], ['eco', 'Eco'], ['balanced', 'Balanced'], ['high', 'High']])}
        <label class="lbl">Frame rate</label>
        ${this.seg('fps', [['0', 'Preset'], ['10', '10'], ['15', '15'], ['30', '30'], ['60', '60']], true)}
        <p class="hint" data-f="perf"></p>
      </details>

      <details><summary>Display</summary>
        <label class="lbl">Temperature</label>${this.seg('units.temp', [['C', '°C'], ['F', '°F']])}
        <label class="lbl">Wind speed</label>${this.seg('units.wind', [['kmh', 'km/h'], ['mph', 'mph'], ['ms', 'm/s']])}
        <label class="lbl">Clock</label>${this.seg('clock24', [['false', '12-hour'], ['true', '24-hour']])}
        <label class="lbl">Info panel</label>${this.seg('hud', [['full', 'Full'], ['compact', 'Compact'], ['off', 'Off']])}
        <label class="chk"><input type="checkbox" data-k="forecast"><span>Show forecast</span></label>
        <div class="row gap"><button class="btn" data-act="resetlayout">Reset panel positions</button></div>
        <p class="hint">Drag the info cards anywhere (touch: use the grip bar). Double-click a card to reset it.</p>
        <label class="lbl">Theme</label>${this.seg('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']])}
      </details>
      ${desk}
      <div class="row gap foot"><button class="btn" data-act="reset">Reset all</button>
        <span class="hint">Keys: S settings · N scene · W fireworks · H info · F fullscreen</span></div>
      </div>`;
  }

  // ---------------------------------------------------------------- events
  private bind(): void {
    const onAct = (e: Event) => {
      const el = (e.target as HTMLElement).closest('[data-act],[data-k]') as HTMLElement | null;
      if (!el) return;
      const act = el.dataset.act;
      if (act) return this.act(act, el);
      if (el.tagName === 'BUTTON' && el.dataset.k) {
        const k = el.dataset.k;
        let v: unknown = el.dataset.v;
        if (el.dataset.t === 'n') v = Number(v);
        if (v === 'true') v = true;
        if (v === 'false') v = false;
        this.setKey(k, v);
      }
    };
    document.addEventListener('click', onAct);
    this.panel.addEventListener('input', (e) => {
      const el = e.target as HTMLInputElement;
      if (el.id === 'q') return this.onSearch(el.value);
      if (!el.dataset.k) return;
      this.setKey(el.dataset.k, el.type === 'checkbox' ? el.checked : el.type === 'range' ? Number(el.value) : el.value);
    });

    window.addEventListener('keydown', (e) => {
      if ((e.target as HTMLElement).tagName === 'INPUT' && (e.target as HTMLInputElement).type === 'search') {
        if (e.key === 'Escape') (e.target as HTMLElement).blur();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 's') this.togglePanel();
      else if (k === 'escape') this.togglePanel(false);
      else if (k === 'n') this.act('scene');
      else if (k === 'w') this.act('fireworks');
      else if (k === 'h') this.act('hud');
      else if (k === 'f') this.act('fullscreen');
      else if (k >= '1' && k <= '6') this.store.set('scene', SCENE_IDS[Number(k) - 1]);
    });
    // toolbar fades away when idle (nice for wallpaper / widget use)
    for (const ev of ['mousemove', 'pointerdown', 'touchstart', 'keydown']) window.addEventListener(ev, () => this.poke(), { passive: true });
  }

  private poke(): void {
    document.body.classList.remove('idle');
    clearTimeout(this.hideTimer);
    this.hideTimer = window.setTimeout(() => {
      if (this.panel.hidden) document.body.classList.add('idle');
    }, 4500);
  }

  private setKey(k: string, v: unknown): void {
    const s = this.store.get();
    // entering manual mode starts from what you are currently seeing
    if (k === 'timeMode' && v === 'manual') this.store.set('manualHour', Math.round(this.world.localHour * 20) / 20);
    if (k === 'weatherMode' && v === 'manual') {
      const w = this.world;
      this.store.patch({ manualKind: w.kind, manualCloud: Math.round(w.cloud * 100) / 100, manualWind: Math.round(w.wind), manualTemp: Math.round(w.temp) }, 'manualinit');
    }
    this.store.set(k, v);
    void s;
    if (k === 'desktop.alwaysOnTop') void desktop.setAlwaysOnTop(Boolean(v));
    if (k === 'desktop.widget') void desktop.setWidget(Boolean(v));
    if (k === 'desktop.autostart') void desktop.setAutostart(Boolean(v));
  }

  private act(a: string, el?: HTMLElement): void {
    const s = this.store.get();
    switch (a) {
      case 'settings': this.togglePanel(); break;
      case 'close': this.togglePanel(false); break;
      case 'location': this.togglePanel(true); this.panel.querySelectorAll('details')[3]?.setAttribute('open', ''); $('#q').focus(); break;
      case 'scene': this.store.set('scene', SCENE_IDS[(SCENE_IDS.indexOf(s.scene) + 1) % SCENE_IDS.length]); this.toast(SCENE_INFO[this.store.get().scene].name); break;
      case 'fireworks':
        this.renderer.fireworks.launchShow(10);
        if (!s.elements.fireworks) this.store.set('elements.fireworks', true);
        this.toast(this.world.night < 0.5 ? 'Fireworks launched — best seen after dark 🎆' : '🎆');
        break;
      case 'hud': this.store.set('hud', s.hud === 'full' ? 'compact' : s.hud === 'compact' ? 'off' : 'full'); break;
      case 'fullscreen': this.toggleFullscreen(); break;
      case 'kind': {
        const k = el!.dataset.v as Kind;
        const p = PRESETS[k];
        this.store.patch({ weatherMode: 'manual', manualKind: k, manualCloud: p.cloud, manualWind: p.wind, manualTemp: p.temp }, 'manualkind');
        break;
      }
      case 'locate': this.toast('Finding your location…'); void this.hooks.locate(true).then(() => this.toast('Location updated')); break;
      case 'save': {
        const l = s.location;
        if (!l) return;
        const saved = s.saved.some((p) => p.name === l.name) ? s.saved.filter((p) => p.name !== l.name) : [...s.saved, { name: l.name, lat: l.lat, lon: l.lon }];
        this.store.set('saved', saved);
        break;
      }
      case 'pick': {
        const p = JSON.parse(el!.dataset.p!) as Place;
        this.store.set('location', { ...p, mode: 'manual', updatedAt: Date.now() });
        $<HTMLInputElement>('#q').value = '';
        $('#results').innerHTML = '';
        break;
      }
      case 'resetlayout': this.store.set('layout.main', null); this.store.set('layout.fc', null); break;
      case 'unsave': this.store.set('saved', s.saved.filter((p) => p.name !== el!.dataset.v)); break;
      case 'reset': if (confirm('Reset all Weatherscape settings?')) { this.store.reset(); void this.hooks.locate(true); } break;
    }
  }

  private togglePanel(open?: boolean): void {
    const want = open ?? this.panel.hidden;
    this.panel.hidden = !want;
    document.body.classList.toggle('panel-open', want);
    if (want) this.poke();
  }

  private async toggleFullscreen(): Promise<void> {
    this.fullscreen = !this.fullscreen;
    if (desktop.isDesktop) return void desktop.setFullscreen(this.fullscreen);
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { /* not allowed */ }
  }

  private onSearch(q: string): void {
    clearTimeout(this.searchTimer);
    const box = $('#results');
    if (q.trim().length < 2) { box.innerHTML = ''; return; }
    this.searchTimer = window.setTimeout(async () => {
      try {
        const res = await searchPlaces(q);
        box.innerHTML = res.length
          ? res.map((p) => `<button data-act="pick" data-p='${JSON.stringify(p).replace(/'/g, '&#39;')}'>${p.name}<small>${p.country ?? ''}</small></button>`).join('')
          : '<p class="hint">No matches.</p>';
      } catch { box.innerHTML = '<p class="hint">Search needs a connection.</p>'; }
    }, 350);
  }

  private renderSaved(): void {
    const s = this.store.get();
    const box = $('#saved');
    box.innerHTML = s.saved
      .map((p) => `<span class="chip"><button data-act="pick" data-p='${JSON.stringify(p).replace(/'/g, '&#39;')}'>${p.name}</button><button data-act="unsave" data-v="${p.name}" aria-label="Remove">✕</button></span>`)
      .join('');
    const star = this.panel.querySelector('[data-act="save"]');
    if (star && s.location) star.textContent = s.saved.some((p) => p.name === s.location!.name) ? '★ Saved' : '☆ Save this place';
  }

  /** Reflect settings into the controls. */
  private sync(): void {
    const s = this.store.get();
    const get = (k: string): unknown => k.split('.').reduce((o: any, p) => o?.[p], s);
    this.panel.querySelectorAll<HTMLElement>('[data-k]').forEach((el) => {
      const v = get(el.dataset.k!);
      if (el instanceof HTMLInputElement) {
        if (el.type === 'checkbox') el.checked = Boolean(v);
        else if (el.value !== String(v)) el.value = String(v);
      } else if (el.tagName === 'BUTTON') {
        el.classList.toggle('on', String(v) === el.dataset.v);
      }
    });
    this.panel.querySelectorAll<HTMLElement>('[data-act="kind"]').forEach((el) => el.classList.toggle('on', s.weatherMode === 'manual' && s.manualKind === el.dataset.v));
    const fmt = (k: string) => {
      switch (k) {
        case 'manualHour': { const h = Math.floor(s.manualHour), m = Math.round((s.manualHour - h) * 60) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; }
        case 'manualCloud': return Math.round(s.manualCloud * 100) + '%';
        case 'manualWind': return this.wind(s.manualWind, s);
        case 'manualTemp': return this.temp(s.manualTemp, s);
        case 'density': return Math.round(s.density * 100) + '%';
        case 'speed': return s.speed.toFixed(2) + '×';
      }
      return '';
    };
    this.panel.querySelectorAll<HTMLElement>('[data-o]').forEach((el) => (el.textContent = fmt(el.dataset.o!)));
    this.panel.dataset.time = s.timeMode;
    this.panel.dataset.wmode = s.weatherMode;
    this.setText(this.panel, 'timehint', s.timeMode === 'live' ? 'Following your system clock and timezone.' : s.timeMode === 'lapse' ? 'Watch whole days, seasons and weather cycles pass.' : 'Drag to pick any hour of the day.');
  }

  private applyChrome(): void {
    const s = this.store.get();
    document.body.dataset.hud = s.hud;
    document.body.classList.toggle('no-forecast', !s.forecast);
    document.body.classList.toggle('widget', s.desktop.widget);
    $('.hud-main').toggleAttribute('data-tauri-drag-region', s.desktop.widget); // widget mode: drag the window itself
    document.documentElement.classList.toggle('widget', s.desktop.widget);
    if (s.theme === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.dataset.theme = s.theme;
  }

  toast(msg: string): void {
    this.toastEl.textContent = msg;
    this.toastEl.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('show'), 2200);
  }

  // ---------------------------------------------------------------- formatting
  private temp(c: number, s: Settings = this.store.get()): string {
    return Math.round(s.units.temp === 'F' ? (c * 9) / 5 + 32 : c) + '°';
  }
  private wind(kmh: number, s: Settings = this.store.get()): string {
    return s.units.wind === 'mph' ? Math.round(kmh * 0.621) + ' mph' : s.units.wind === 'ms' ? (kmh / 3.6).toFixed(1) + ' m/s' : Math.round(kmh) + ' km/h';
  }
  private time(d: Date | null): string {
    return d ? this.fmt.format(d) : '—';
  }
  private hourLabel(h: number): string {
    if (this.store.get().clock24) return String(h).padStart(2, '0');
    return (h % 12 || 12) + (h < 12 ? 'a' : 'p');
  }

  private setText(root: ParentNode, f: string, v: string): void {
    const key = (root === this.panel ? 'p:' : '') + f;
    if (this.last.get(key) === v) return;
    this.last.set(key, v);
    const el = root.querySelector(`[data-f="${f}"]`);
    if (el) el.textContent = v;
  }

  private setHtml(f: string, v: string): void {
    if (this.last.get('h:' + f) === v) return;
    this.last.set('h:' + f, v);
    $(`[data-f="${f}"]`, this.hud).innerHTML = v;
  }

  /** Called every frame; only touches the DOM once a second (or when something changed). */
  tick(now: number): void {
    const sec = Math.floor(now / 1000);
    if (sec === this.lastSecond) return;
    this.lastSecond = sec;
    const s = this.store.get();
    const w = this.world;
    const f = this.weather.data;
    const key = w.tz + s.clock24;
    if (key !== this.fmtKey) {
      this.fmtKey = key;
      this.fmt = new Intl.DateTimeFormat(undefined, { timeZone: w.tz, hour: 'numeric', minute: '2-digit', hour12: !s.clock24 });
      this.dateFmt = new Intl.DateTimeFormat(undefined, { timeZone: w.tz, weekday: 'long', month: 'short', day: 'numeric' });
    }
    if (s.hud === 'off') {
      this.setText(this.panel, 'perf', this.perfText());
      return;
    }
    const h = this.hud;
    this.setText(h, 'loc', s.location?.name ?? 'Locating…');
    this.setText(h, 'clock', this.fmt.format(w.date));
    this.setText(h, 'date', this.dateFmt.format(w.date) + (s.timeMode !== 'live' ? ' · ' + (s.timeMode === 'lapse' ? 'time-lapse' : 'manual') : ''));
    const T = w.target;
    this.setText(h, 'temp', this.temp(w.temp, s));
    this.setText(h, 'icon', kindIcon(T.kind, w.daylight > 0.3));
    this.setText(h, 'cond', KIND_LABEL[T.kind]);
    this.setText(h, 'feels', 'feels ' + this.temp(w.feels, s));
    this.setText(h, 'wind', this.wind(w.wind, s) + ' ' + COMPASS[Math.round(w.windDir / 45) % 8]);
    const arrow = $('[data-f="arrow"]', h);
    arrow.style.transform = `rotate(${Math.round(w.windDir + 180)}deg)`;
    this.setText(h, 'hum', Math.round(w.humidity) + '%');
    const uv = T.uv ?? 0;
    this.setText(h, 'uv', uv.toFixed(0) + ' · ' + (uv <= 2 ? 'Low' : uv <= 5 ? 'Mid' : uv <= 7 ? 'High' : uv <= 10 ? 'Very high' : 'Extreme'));
    const aqi = f?.aqi;
    this.setText(h, 'aqi', aqi === undefined ? '—' : aqi + ' · ' + (aqi <= 50 ? 'Good' : aqi <= 100 ? 'Fair' : aqi <= 150 ? 'Poor' : 'Bad'));
    this.setText(h, 'pres', Math.round(T.pressure) + ' hPa');
    this.setText(h, 'cloud', Math.round(w.cloud * 100) + '%');
    this.setText(h, 'rise', this.time(w.sunrise));
    this.setText(h, 'set', this.time(w.sunset));
    this.setText(h, 'moon', `${MOONS[Math.round(w.moonPhase * 8) % 8]} ${moonPhaseName(w.moonPhase)} · ${Math.round(w.moonFraction * 100)}%`);

    const st = this.weather.status;
    let status = '● Live';
    if (s.weatherMode === 'manual') status = '✎ Manual weather';
    else if (st === 'loading' && !f) status = '… Loading';
    else if (st === 'offline') status = '○ Offline · cached';
    else if (st === 'error') status = '! Retrying · cached';
    else if (f) { const m = Math.round((Date.now() - f.fetchedAt) / 60000); status = '● Live · ' + (m < 1 ? 'just now' : m + ' min ago'); }
    this.setText(h, 'status', status);

    if (s.forecast && f) {
      this.setHtml('hours', f.hourly.slice(0, 24).map((x, i) =>
        `<div><small>${i === 0 ? 'Now' : this.hourLabel(x.hour)}</small><span>${kindIcon(x.kind, x.isDay)}</span><b>${this.temp(x.temp, s)}</b>${x.pop > 20 ? `<em>${x.pop}%</em>` : '<em></em>'}</div>`).join(''));
      this.setHtml('days', f.daily.map((d, i) =>
        `<div><small>${i === 0 ? 'Today' : WD[d.weekday]}</small><span>${kindIcon(d.kind)}</span><b>${this.temp(d.max, s)}</b><i>${this.temp(d.min, s)}</i></div>`).join(''));
    }
    this.setText(this.panel, 'perf', this.perfText());
  }

  private perfText(): string {
    if (this.panel.hidden) return '';
    const p = this.governor.profile();
    const r = this.renderer.size;
    return `Now: ${p.label} · ${p.fps} fps · ${r.w}×${r.h} @${r.dpr.toFixed(2)}×${this.governor.lowPower ? ' · low battery' : ''}. Rendering stops entirely while hidden.`;
  }
}
