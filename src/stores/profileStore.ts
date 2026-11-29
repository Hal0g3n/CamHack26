import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** One local player: name, face photo (JPEG data URL), and their own scores. Stays on this device. */
export interface Profile {
  id: string;
  name: string;
  photo: string;
  /** The photo is in the circular layout. Absent on photos saved as squares. */
  circle?: boolean;
  best: number;
  plays: number;
}

/** A goofy "caught" picture, kept for the hall of shame. */
export interface ShameShot {
  who: string; // profile id
  img: string;
  t: number;
}

interface ProfileStore {
  profiles: Profile[];
  currentId: string | null;
  shame: ShameShot[];
  /** The goofy picture from the latest catch, for the results screen. Not saved. */
  lastGoofy: string | null;
  addProfile(name: string): string;
  removeProfile(id: string): void;
  select(id: string): void;
  setPhoto(id: string, photo: string): void;
  /**
   * Counts a finished run. Returns whether it is this player's new best. A run with custom
   * options (`countsForBest` false) is counted as played but never sets a best.
   */
  recordRun(score: number, countsForBest?: boolean): boolean;
  addShame(img: string): void;
  setLastGoofy(img: string | null): void;
}

const MAX_SHAME = 12;
const cleanName = (name: string) => name.trim().slice(0, 18) || 'Player';
const newId = () => crypto.getRandomValues(new Uint32Array(2)).join('-');

export const useProfileStore = create<ProfileStore>()(
  persist(
    (set, get) => ({
      profiles: [],
      currentId: null,
      shame: [],
      lastGoofy: null,
      addProfile(name) {
        const id = newId();
        set(({ profiles }) => ({
          profiles: [...profiles, { id, name: cleanName(name), photo: '', best: 0, plays: 0 }],
          currentId: id,
        }));
        return id;
      },
      removeProfile(id) {
        set(({ profiles, shame, currentId }) => {
          const left = profiles.filter((p) => p.id !== id);
          return {
            profiles: left,
            shame: shame.filter((s) => s.who !== id),
            currentId: currentId === id ? (left[0]?.id ?? null) : currentId,
          };
        });
      },
      select: (id) => set({ currentId: id }),
      setPhoto: (id, photo) =>
        set(({ profiles }) => ({ profiles: profiles.map((p) => (p.id === id ? { ...p, photo, circle: true } : p)) })),
      recordRun(score, countsForBest = true) {
        const { currentId, profiles } = get();
        const me = profiles.find((p) => p.id === currentId);
        if (!me) return false;
        const best = countsForBest && score > me.best;
        set({
          profiles: profiles.map((p) =>
            p.id === me.id ? { ...p, plays: p.plays + 1, best: best ? score : p.best } : p,
          ),
        });
        return best;
      },
      addShame(img) {
        const { currentId } = get();
        if (!currentId) return;
        set(({ shame }) => ({ shame: [...shame, { who: currentId, img, t: Date.now() }].slice(-MAX_SHAME) }));
      },
      setLastGoofy: (img) => set({ lastGoofy: img }),
    }),
    {
      name: 'dontlook.profiles',
      version: 1,
      partialize: ({ profiles, currentId, shame }) => ({ profiles, currentId, shame }),
    },
  ),
);

/** The selected player, if any. */
export const currentProfile = (s: Pick<ProfileStore, 'profiles' | 'currentId'>) =>
  s.profiles.find((p) => p.id === s.currentId) ?? null;
