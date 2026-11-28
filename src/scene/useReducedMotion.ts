import { useSyncExternalStore } from 'react';
import { useSettingsStore } from '../stores/settingsStore';

const QUERY = '(prefers-reduced-motion: reduce)';

function subscribe(onChange: () => void) {
  const media = window.matchMedia(QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

/** The saved override, or the operating system's preference. */
export function useReducedMotion(): boolean {
  const system = useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches);
  return useSettingsStore((s) => s.reducedMotion) ?? system;
}
