import { useEffect, useRef } from 'react';
import { useReducedMotion } from '../useReducedMotion';

const PROP = `<svg viewBox="0 0 80 34" aria-hidden="true"><rect x="37" y="12" width="6" height="22" rx="2" fill="#1d1a39"/><g class="blades"><ellipse cx="22" cy="12" rx="19" ry="5.5" fill="#ff4f6d" stroke="#1d1a39" stroke-width="3"/><ellipse cx="58" cy="12" rx="19" ry="5.5" fill="#2ec4b6" stroke="#1d1a39" stroke-width="3"/></g><circle cx="40" cy="12" r="6" fill="#ffd23f" stroke="#1d1a39" stroke-width="3"/></svg>`;

interface Head {
  el: HTMLDivElement;
  s: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ph: number;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/**
 * Players' faces with little spinning propellers, drifting behind the menus.
 * Built straight in the DOM, so React does not re-render every frame.
 */
export function FloatingHeads({
  photos,
  count = 7,
  inside = false,
}: {
  photos: readonly string[];
  count?: number;
  /** Drift inside the parent box (which must be positioned) instead of the whole window. */
  inside?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const still = useReducedMotion();
  useEffect(() => {
    const box = ref.current;
    if (!box || photos.length === 0) return;
    const area = () => (inside ? { w: box.clientWidth, h: box.clientHeight } : { w: window.innerWidth, h: window.innerHeight });
    const { w: W, h: H } = area();
    const heads: Head[] = Array.from({ length: count }, (_, i) => {
      const el = document.createElement('div');
      const s = rand(64, 104);
      el.className = 'dl-fh';
      el.style.width = `${s}px`;
      el.innerHTML = PROP;
      const svg = el.querySelector('svg');
      if (svg) svg.style.width = `${s * 0.78}px`;
      const img = document.createElement('img');
      img.src = photos[i % photos.length] ?? '';
      img.alt = '';
      img.style.width = `${s}px`;
      img.style.height = `${s}px`;
      el.appendChild(img);
      box.appendChild(el);
      const speed = rand(18, 38);
      const a = rand(0, Math.PI * 2);
      return { el, s, x: rand(0, W - s), y: rand(0, H - s * 1.4), vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, ph: rand(0, 6.28) };
    });
    let raf = 0;
    if (still) {
      for (const h of heads) h.el.style.transform = `translate(${h.x}px,${h.y}px)`;
    } else {
      let last = performance.now();
      const step = (t: number) => {
        raf = requestAnimationFrame(step);
        const dt = Math.min(0.05, (t - last) / 1000);
        const { w, h: hgt } = area();
        last = t;
        for (const h of heads) {
          h.x += h.vx * dt;
          h.y += h.vy * dt;
          const tall = h.s * 1.45;
          if (h.x < -10) { h.x = -10; h.vx = Math.abs(h.vx); }
          if (h.x > w - h.s + 10) { h.x = w - h.s + 10; h.vx = -Math.abs(h.vx); }
          if (h.y < -10) { h.y = -10; h.vy = Math.abs(h.vy); }
          if (h.y > hgt - tall) { h.y = hgt - tall; h.vy = -Math.abs(h.vy); }
          const bob = Math.sin(t / 600 + h.ph) * 8;
          const tilt = Math.sin(t / 900 + h.ph) * 9 + h.vx * 0.12;
          h.el.style.transform = `translate(${h.x}px,${h.y + bob}px) rotate(${tilt}deg)`;
        }
      };
      raf = requestAnimationFrame(step);
    }
    return () => {
      cancelAnimationFrame(raf);
      box.replaceChildren();
    };
  }, [photos, count, still, inside]);
  return <div ref={ref} className={inside ? 'dl-floaters inside' : 'dl-floaters'} aria-hidden="true" />;
}
