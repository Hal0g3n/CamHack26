import { useEffect } from 'react';
import type { WebcamHeadTracker } from '../input/webcam/WebcamHeadTracker';
import { useMatchStore } from '../stores/matchStore';

/** Drift correction runs during `READY` only. */
export function useDriftInReady(tracker: WebcamHeadTracker | null) {
  useEffect(() => {
    if (!tracker) return;
    const apply = (phase: string) => tracker.setDriftEnabled(phase === 'READY');
    apply(useMatchStore.getState().phase);
    const off = useMatchStore.subscribe((s) => apply(s.phase));
    return () => {
      off();
      tracker.setDriftEnabled(false);
    };
  }, [tracker]);
}
