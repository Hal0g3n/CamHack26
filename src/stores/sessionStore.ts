import { create } from 'zustand';
import type { MatchMode } from '../engine';

export type Screen = 'title' | 'endlessStart' | 'practice' | 'match' | 'results';

interface SessionStore {
  screen: Screen;
  mode: MatchMode;
  goTo(screen: Screen): void;
}

export const useSessionStore = create<SessionStore>()((set) => ({
  screen: 'title',
  mode: 'ENDLESS',
  goTo: (screen) => set({ screen }),
}));
