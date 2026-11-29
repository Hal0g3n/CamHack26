import { create } from 'zustand';
import type { MatchMode } from '../engine';
import type { FaceAsset } from '../face/FaceSource';

export type Screen =
  | 'title' // the "Press start" title screen
  | 'home'
  | 'options'
  | 'players'
  | 'newPlayer'
  | 'scores'
  | 'shame' // Hall of Shame
  | 'settings'
  | 'about'
  | 'endlessStart'
  | 'faceCapture'
  | 'calibration'
  | 'practice'
  | 'match'
  | 'results'
  | 'online'
  | 'lobby'
  | 'versus'
  | 'versusResults'
  | 'battleLobby' // battle royale room, before and between battles
  | 'battle';

interface SessionStore {
  screen: Screen;
  mode: MatchMode;
  ownFace: FaceAsset | null;
  /** Head tracking has a neutral and tested thresholds in this session. */
  calibrated: boolean;
  goTo(screen: Screen): void;
  setMode(mode: MatchMode): void;
  /** Replaces the face and disposes the old one. */
  setOwnFace(face: FaceAsset): void;
  setCalibrated(): void;
}

// An invite link (`?room=CODE`) opens the Online screen.
const invited = new URLSearchParams(window.location.search).has('room');

export const useSessionStore = create<SessionStore>()((set) => ({
  screen: invited ? 'online' : 'title',
  mode: invited ? 'VERSUS' : 'ENDLESS',
  ownFace: null,
  calibrated: false,
  goTo: (screen) => set({ screen }),
  setMode: (mode) => set({ mode }),
  setOwnFace: (face) =>
    set(({ ownFace }) => {
      if (ownFace !== face) ownFace?.dispose();
      return { ownFace: face };
    }),
  setCalibrated: () => set({ calibrated: true }),
}));
