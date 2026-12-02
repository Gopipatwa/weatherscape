import type { Quality, Store } from './settings';

export interface Profile { fps: number; dprCap: number; density: number; label: string }

const PROFILES: Record<Exclude<Quality, 'auto'>, Profile> = {
  eco: { fps: 15, dprCap: 1, density: 0.45, label: 'Eco' },
  balanced: { fps: 30, dprCap: 1.25, density: 0.85, label: 'Balanced' },
  high: { fps: 60, dprCap: 2, density: 1.15, label: 'High' },
};

interface BatteryLike { charging: boolean; level: number; addEventListener: (e: string, f: () => void) => void }

/**
 * Chooses how hard to render. In "auto" it backs off by itself: on low battery, when the
 * window is not focused, or when frames are taking too long.
 */
export class Governor {
  private battery: BatteryLike | null = null;
  private focused = true;
  private reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private slow = 0; // 0..2 steps down chosen by the frame-time watchdog
  private ema = 0;
  private sinceCheck = 0;

  constructor(private store: Store) {
    window.addEventListener('focus', () => (this.focused = true));
    window.addEventListener('blur', () => (this.focused = false));
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (e) => (this.reducedMotion = e.matches));
    (navigator as any).getBattery?.().then((b: BatteryLike) => (this.battery = b)).catch(() => {});
  }

  get lowPower(): boolean {
    const b = this.battery;
    return !!b && !b.charging && b.level <= 0.25;
  }

  profile(): Profile {
    const s = this.store.get();
    let p: Profile;
    if (s.quality === 'auto') {
      let name: Exclude<Quality, 'auto'> = 'balanced';
      if (this.lowPower || this.reducedMotion) name = 'eco';
      else if (this.slow >= 1) name = 'eco';
      p = { ...PROFILES[name] };
      if (!this.focused) p.fps = Math.min(p.fps, 12); // background window: barely tick
    } else {
      p = { ...PROFILES[s.quality] };
    }
    if (s.fps > 0) p.fps = s.fps;
    return p;
  }

  /** Feed the measured cost (ms) of each frame; demotes quality if consistently too slow. */
  report(costMs: number, fps: number): void {
    this.ema = this.ema ? this.ema * 0.95 + costMs * 0.05 : costMs;
    this.sinceCheck++;
    if (this.sinceCheck > fps * 3) {
      this.sinceCheck = 0;
      if (this.ema > (1000 / fps) * 0.6) this.slow = Math.min(2, this.slow + 1);
    }
  }
}

/** requestAnimationFrame loop that caps FPS and sleeps completely while the page is hidden. */
export class Loop {
  private raf = 0;
  private last = 0;
  private running = false;

  constructor(
    private tick: (dt: number, now: number) => void,
    private fps: () => number,
  ) {
    document.addEventListener('visibilitychange', () => (document.hidden ? this.stop() : this.start()));
  }

  start(): void {
    if (this.running || document.hidden) return;
    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  private frame = (ts: number): void => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.frame);
    const interval = 1000 / this.fps();
    const elapsed = ts - this.last;
    if (elapsed < interval - 2) return;
    this.last = ts;
    this.tick(Math.min(elapsed, 250) / 1000, Date.now());
  };
}
