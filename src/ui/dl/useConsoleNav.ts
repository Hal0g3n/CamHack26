import { useEffect, useRef } from 'react';
import { blip } from './blip';

type Dir = 'left' | 'right' | 'up' | 'down';
const ARROWS: Record<string, Dir> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
};

// Items under an open menu (marked `inert`) are skipped.
const navItems = () =>
  Array.from(document.querySelectorAll<HTMLElement>('[data-nav]')).filter(
    (e) => !(e as HTMLButtonElement).disabled && e.offsetParent !== null && !e.closest('[inert]'),
  );

/** Moves focus to the nearest item in that direction, like a console menu. */
function move(dir: Dir) {
  const items = navItems();
  if (!items.length) return;
  const active = document.activeElement as HTMLElement | null;
  if (!active || !items.includes(active)) {
    items[0]?.focus();
    blip('move');
    return;
  }
  const r = active.getBoundingClientRect();
  const ax = r.left + r.width / 2;
  const ay = r.top + r.height / 2;
  const across = dir === 'left' || dir === 'right';
  let best: HTMLElement | null = null;
  let bestScore = Infinity;
  for (const e of items) {
    if (e === active) continue;
    const q = e.getBoundingClientRect();
    const dx = q.left + q.width / 2 - ax;
    const dy = q.top + q.height / 2 - ay;
    const ok = { left: dx < -8, right: dx > 8, up: dy < -8, down: dy > 8 }[dir];
    if (!ok) continue;
    const score =
      (across ? Math.abs(dx) : Math.abs(dy)) +
      (across ? Math.abs(dy) : Math.abs(dx)) * 2.5 +
      (q.top + q.left) * 0.01;
    if (score < bestScore) {
      bestScore = score;
      best = e;
    }
  }
  if (best) {
    best.focus();
    best.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    blip('move');
  } else blip('bump');
}

/**
 * Arrow keys / Enter / Esc and a gamepad (D-pad or stick, A, B) for the menu screens.
 * Elements with `data-nav` are focusable stops; `data-first` gets focus first.
 * An element handles left/right itself by calling `preventDefault()` in its own onKeyDown.
 */
export function useConsoleNav(onBack?: () => void) {
  const back = useRef(onBack);
  useEffect(() => {
    back.current = onBack;
  });

  useEffect(() => {
    const focusFirst = window.setTimeout(() => {
      const active = document.activeElement as HTMLElement | null;
      if (active?.dataset.nav !== undefined) return;
      const first = document.querySelector<HTMLElement>('[data-first]') ?? navItems()[0];
      first?.focus();
    }, 40);

    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const target = e.target as HTMLElement;
      const inInput = target.tagName === 'INPUT';
      const dir = ARROWS[e.key];
      if (dir) {
        if (inInput && (dir === 'left' || dir === 'right')) return;
        e.preventDefault();
        move(dir);
        return;
      }
      if (e.key === 'Escape' || (e.key === 'Backspace' && !inInput)) {
        if (!back.current) return;
        e.preventDefault();
        blip('back');
        back.current();
        return;
      }
      if (e.key === 'Enter' && inInput) {
        e.preventDefault();
        move('down');
      }
    };
    const onHover = (e: MouseEvent) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-nav]');
      const active = document.activeElement as HTMLElement | null;
      if (t && active !== t && active?.tagName !== 'INPUT' && t.tagName !== 'INPUT') {
        t.focus({ preventScroll: true });
      }
    };
    const onClick = (e: MouseEvent) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('button[data-nav]');
      if (t && t.dataset.opt === undefined) blip('select');
    };

    // Gamepad: D-pad or left stick moves, A selects, B goes back.
    const prev: Record<string, boolean> = {};
    let raf = 0;
    const poll = () => {
      raf = requestAnimationFrame(poll);
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      for (const g of pads) {
        if (!g) continue;
        const b = (i: number) => Boolean(g.buttons[i]?.pressed);
        const ax = g.axes[0] ?? 0;
        const ay = g.axes[1] ?? 0;
        const state: Record<string, boolean> = {
          ArrowUp: b(12) || ay < -0.6,
          ArrowDown: b(13) || ay > 0.6,
          ArrowLeft: b(14) || ax < -0.6,
          ArrowRight: b(15) || ax > 0.6,
          a: b(0) || b(9),
          b: b(1),
        };
        for (const k of Object.keys(state)) {
          if (state[k] && !prev[k]) {
            const active = (document.activeElement as HTMLElement | null) ?? document.body;
            if (ARROWS[k]) active.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
            else if (k === 'a' && active !== document.body) active.click();
            else if (k === 'b' && back.current) {
              blip('back');
              back.current();
            }
          }
          prev[k] = Boolean(state[k]);
        }
      }
    };
    raf = requestAnimationFrame(poll);

    window.addEventListener('keydown', onKey);
    document.addEventListener('mouseover', onHover);
    document.addEventListener('click', onClick);
    return () => {
      window.clearTimeout(focusFirst);
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mouseover', onHover);
      document.removeEventListener('click', onClick);
    };
  }, []);
}
