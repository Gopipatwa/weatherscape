import type { Store } from '../core/settings';

const MARGIN = 12;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

type Key = 'main' | 'fc';
let topZ = 3; // the card you grab comes to the front

/**
 * Makes the info cards draggable. Positions are stored as fractions of the free space, so they
 * survive window resizes; double-click a card to snap it back to its default spot.
 * Mouse: drag from anywhere on the card. Touch / pen: drag from the grip bar (so the hourly
 * strip can still be scrolled with a finger).
 */
export function installDrag(store: Store, cards: Record<Key, HTMLElement>): { apply: () => void } {
  const keys: Key[] = ['main', 'fc'];

  function apply(): void {
    const L = store.get().layout;
    for (const k of keys) {
      const el = cards[k];
      const p = L[k];
      for (const prop of ['left', 'top', 'right', 'bottom', 'width']) el.style.removeProperty(prop);
      if (!p) continue;
      if (p.w) el.style.width = Math.min(p.w, window.innerWidth - MARGIN * 2) + 'px';
      const w = el.offsetWidth, h = el.offsetHeight;
      if (!w || !h) continue; // hidden
      const freeX = Math.max(0, window.innerWidth - w - MARGIN * 2);
      const freeY = Math.max(0, window.innerHeight - h - MARGIN * 2);
      el.style.left = MARGIN + clamp(p.x, 0, 1) * freeX + 'px';
      el.style.top = MARGIN + clamp(p.y, 0, 1) * freeY + 'px';
      el.style.right = 'auto';
      el.style.bottom = 'auto';
    }
  }

  for (const k of keys) {
    const el = cards[k];
    let drag: { id: number; sx: number; sy: number; left: number; top: number; w: number; h: number; moved: boolean } | null = null;
    let justDragged = false;

    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || drag) return;
      if (document.body.classList.contains('widget')) return; // widget mode: the window itself is dragged
      const t = e.target as HTMLElement;
      if (t.closest('button, input, select, a, .hours')) return;
      if (e.pointerType !== 'mouse' && !t.closest('.grip')) return;
      el.style.zIndex = String(++topZ);
      const r = el.getBoundingClientRect();
      drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, left: r.left, top: r.top, w: r.width, h: r.height, moved: false };
      el.setPointerCapture(e.pointerId);
    });

    el.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (!drag.moved && Math.hypot(dx, dy) < 4) return;
      if (!drag.moved) {
        drag.moved = true;
        el.classList.add('dragging');
        el.style.width = drag.w + 'px';
        el.style.right = 'auto';
        el.style.bottom = 'auto';
      }
      el.style.left = clamp(drag.left + dx, MARGIN, Math.max(MARGIN, window.innerWidth - drag.w - MARGIN)) + 'px';
      el.style.top = clamp(drag.top + dy, MARGIN, Math.max(MARGIN, window.innerHeight - drag.h - MARGIN)) + 'px';
    });

    const end = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag;
      drag = null;
      el.classList.remove('dragging');
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
      if (!d.moved) return;
      justDragged = true;
      setTimeout(() => (justDragged = false), 0);
      const left = parseFloat(el.style.left), top = parseFloat(el.style.top);
      const freeX = window.innerWidth - d.w - MARGIN * 2, freeY = window.innerHeight - d.h - MARGIN * 2;
      store.set(`layout.${k}`, {
        x: freeX > 0 ? clamp((left - MARGIN) / freeX, 0, 1) : 0,
        y: freeY > 0 ? clamp((top - MARGIN) / freeY, 0, 1) : 0,
        w: Math.round(d.w),
      });
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);

    // a drag must not also trigger the button under the pointer
    el.addEventListener('click', (e) => { if (justDragged) { e.stopPropagation(); e.preventDefault(); } }, true);

    el.addEventListener('dblclick', (e) => {
      if ((e.target as HTMLElement).closest('button, input, select, a')) return;
      store.set(`layout.${k}`, null);
    });
  }

  window.addEventListener('resize', apply);
  store.subscribe((_s, path) => {
    if (path.startsWith('layout') || path === 'hud' || path === 'forecast' || path === 'reset' || path === 'desktop.widget') apply();
  });
  requestAnimationFrame(apply);
  return { apply };
}
