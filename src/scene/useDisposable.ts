import { useEffect, useMemo, type DependencyList } from 'react';

/** Builds Three.js resources that R3F does not own, and disposes them on change or unmount. */
export function useDisposable<T extends Record<string, { dispose(): void }>>(
  create: () => T,
  deps: DependencyList,
): T {
  // The caller lists the dependencies.
  // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/use-memo
  const resources = useMemo(create, deps);
  useEffect(
    () => () => {
      for (const resource of Object.values(resources)) resource.dispose();
    },
    [resources],
  );
  return resources;
}
