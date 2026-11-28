import { useEffect, useRef } from 'react';

/** Moves focus to a new screen or panel, so keyboard and screen reader users follow it. */
export function useFocusOnMount<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => ref.current?.focus(), []);
  return ref;
}
