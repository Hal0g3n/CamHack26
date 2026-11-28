import { create } from 'zustand';
import type { MatchMode } from '../engine';
import type { FaceAsset } from '../face/FaceSource';

export type Screen = 'title' | 'endlessStart' | 'faceCapture' | 'practice' | 'match' | 'results';

interface SessionStore {
  screen: Screen;
  mode: MatchMode;
  ownFace: FaceAsset | null;
  goTo(screen: Screen): void;
  /** Replaces the face and disposes the old one. */
  setOwnFace(face: FaceAsset): void;
}

export const useSessionStore = create<SessionStore>()((set) => ({
  screen: 'title',
  mode: 'ENDLESS',
  ownFace: null,
  goTo: (screen) => set({ screen }),
  setOwnFace: (face) =>
    set(({ ownFace }) => {
      if (ownFace !== face) ownFace?.dispose();
      return { ownFace: face };
    }),
}));
