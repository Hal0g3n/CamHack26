import type { DirectionState } from '../../engine';

/** Writes a `DirectionArrow` straight to the DOM, only when something changes. */
export function setDirectionArrow(
  element: HTMLElement,
  direction: DirectionState | null,
  label: string = direction ?? '',
): void {
  const dir = direction ?? 'NONE';
  if (element.dataset.dir !== dir) element.dataset.dir = dir;
  const text = element.querySelector('[data-label]');
  if (text && text.textContent !== label) text.textContent = label;
}
