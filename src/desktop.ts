/**
 * Thin bridge to the Tauri shell. Uses the injected global (no npm dependency), so the same
 * bundle runs unchanged in a plain browser, where every call is a harmless no-op.
 */
interface TauriGlobal {
  core: { invoke: (cmd: string, args?: unknown) => Promise<unknown> };
  window: { getCurrentWindow: () => any };
  dpi: { LogicalSize: new (w: number, h: number) => unknown };
}

const T = (window as unknown as { __TAURI__?: TauriGlobal }).__TAURI__;

export const isDesktop = !!T;

const win = () => T?.window.getCurrentWindow();

async function safe<R>(fn: () => Promise<R> | R): Promise<R | undefined> {
  try { return await fn(); } catch (e) { console.warn('[desktop]', e); return undefined; }
}

export const setAlwaysOnTop = (on: boolean) => safe(() => win()?.setAlwaysOnTop(on));
export const setFullscreen = (on: boolean) => safe(() => win()?.setFullscreen(on));

let normalSize: { w: number; h: number } | null = null;

/** Borderless, small, always-on-top widget window; restores the previous size when turned off. */
export async function setWidget(on: boolean): Promise<void> {
  const w = win();
  if (!w || !T) return;
  await safe(async () => {
    if (on) {
      const s = await w.innerSize();
      const f = await w.scaleFactor();
      normalSize = { w: s.width / f, h: s.height / f };
      await w.setDecorations(false);
      await w.setSize(new T.dpi.LogicalSize(460, 300));
      await w.setAlwaysOnTop(true);
    } else {
      await w.setDecorations(true);
      await w.setSize(new T.dpi.LogicalSize(normalSize?.w ?? 1100, normalSize?.h ?? 700));
    }
  });
}

export const setAutostart = (on: boolean) =>
  safe(() => T?.core.invoke(on ? 'plugin:autostart|enable' : 'plugin:autostart|disable'));

export const isAutostart = async (): Promise<boolean> =>
  Boolean(await safe(() => T?.core.invoke('plugin:autostart|is_enabled')));
