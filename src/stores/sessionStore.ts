import { create } from 'zustand';
import type { MatchMode } from '../engine';
import type { FaceAsset } from '../face/FaceSource';

export type Screen =
  | 'title'
  | 'settings'
  | 'endlessStart'
  | 'faceCapture'
  | 'calibration'
  | 'practice'
  | 'match'
  | 'results';

interface SessionStore {
  screen: Screen;
  mode: MatchMode;
  ownFace: FaceAsset | null;
  /** Head tracking has a neutral and tested thresholds in this session. */
  calibrated: boolean;
  goTo(screen: Screen): void;
  /** Replaces the face and disposes the old one. */
  setOwnFace(face: FaceAsset): void;
  setCalibrated(): void;
}

export const useSessionStore = create<SessionStore>()((set) => ({
  screen: 'title',
  mode: 'ENDLESS',
  ownFace: null,
  calibrated: false,
  goTo: (screen) => set({ screen }),
  setOwnFace: (face) =>
    set(({ ownFace }) => {
      if (ownFace !== face) ownFace?.dispose();
      return { ownFace: face };
    }),
  setCalibrated: () => set({ calibrated: true }),
}));
