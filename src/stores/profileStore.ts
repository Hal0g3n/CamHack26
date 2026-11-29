import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Direction } from '../engine';
import { deleteShameImages, putShameImage } from './shameImages';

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

/** What the player did when caught: a direction (in sync), a freeze or a false start. */
export type ShameLook = Direction | 'FROZE' | 'EARLY';

/** A "caught in sync" wanted poster in the Hall of Shame. The picture is in IndexedDB. */
export interface ShameShot {
  id: string;
  who: string; // profile id
  t: number;
  looked: ShameLook | null; // null: an older picture with no details
  pointed: Direction | null;
  round: number | null;
  /** When the turn started, after "LOOK!". */
  reactionMs: number | null;
  /** The unique round it happened in (MULTI-FINGER, DESYNC…), if any. */
  tag: string | null;
  /** The mean line under WANTED (older posters have none: "for being in sync"). */
  charge?: string | null;
  /** A jab from the numbers, on the dark strip. */
  quip?: string | null;
  /** A rare poster: just the photo with a propeller cap, or no edits at all. */
  rare?: 'cap' | 'plain' | null;
  pinned?: boolean;
  /** Version 1 kept the picture here; it moves to IndexedDB on start-up. */
  img?: string;
}

export type ShameDetails = Pick<
  ShameShot,
  'looked' | 'pointed' | 'round' | 'reactionMs' | 'tag' | 'charge' | 'quip' | 'rare'
>;

/** Each player keeps their newest posters plus the ones they pin. */
export const SHAME_PER_PLAYER = 8;
export const SHAME_PINNED_MAX = 8;

interface ProfileStore {
  profiles: Profile[];
  currentId: string | null;
  shame: ShameShot[];
  /** The goofy picture from the latest catch, for the results screen. Not saved. */
  lastGoofy: string | null;
  /** The poster of the latest catch (its picture is `lastGoofy`). Not saved. */
  lastShotId: string | null;
  /** The lined-up face the latest picture was made from, for Remix. Not saved. */
  lastBase: string | null;
  addProfile(name: string): string;
  removeProfile(id: string): void;
  select(id: string): void;
  setPhoto(id: string, photo: string): void;
  /**
   * Counts a finished run. Returns whether it is this player's new best. A run with custom
   * options (`countsForBest` false) is counted as played but never sets a best.
   */
  recordRun(score: number, countsForBest?: boolean): boolean;
  /** Pins a new poster for the selected player. Returns its id. */
  addShame(img: string, details?: Partial<ShameDetails>): string | null;
  /** Replaces a poster's picture (Remix). */
  replaceShameImage(id: string, img: string): void;
  togglePin(id: string): void;
  removeShame(id: string): void;
  setLastGoofy(img: string | null, shotId?: string | null, base?: string | null): void;
}

/** Keeps every pinned poster (up to the cap) and each player's newest unpinned ones. */
function trim(shame: ShameShot[], who: string): { keep: ShameShot[]; drop: string[] } {
  const mine = shame.filter((s) => s.who === who).sort((a, b) => b.t - a.t);
  const pinned = mine.filter((s) => s.pinned).slice(0, SHAME_PINNED_MAX);
  const loose = mine.filter((s) => !pinned.includes(s)).slice(0, SHAME_PER_PLAYER);
  const kept = new Set([...pinned, ...loose]);
  const drop = mine.filter((s) => !kept.has(s)).map((s) => s.id);
  return { keep: shame.filter((s) => s.who !== who || kept.has(s)), drop };
}
const cleanName = (name: string) => name.trim().slice(0, 18) || 'Player';
const newId = () => crypto.getRandomValues(new Uint32Array(2)).join('-');

export const useProfileStore = create<ProfileStore>()(
  persist(
    (set, get) => ({
      profiles: [],
      currentId: null,
      shame: [],
      lastGoofy: null,
      lastShotId: null,
      lastBase: null,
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
          void deleteShameImages(shame.filter((s) => s.who === id).map((s) => s.id));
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
      addShame(img, details = {}) {
        const { currentId, shame } = get();
        if (!currentId) return null;
        const id = newId();
        void putShameImage(id, img);
        const shot: ShameShot = {
          id,
          who: currentId,
          t: Date.now(),
          looked: details.looked ?? null,
          pointed: details.pointed ?? null,
          round: details.round ?? null,
          reactionMs: details.reactionMs ?? null,
          tag: details.tag ?? null,
          charge: details.charge ?? null,
          quip: details.quip ?? null,
          rare: details.rare ?? null,
        };
        const { keep, drop } = trim([...shame, shot], currentId);
        void deleteShameImages(drop);
        set({ shame: keep });
        return id;
      },
      replaceShameImage(id, img) {
        void putShameImage(id, img);
        set(({ shame }) => ({ shame: [...shame] })); // walls showing it reload
      },
      togglePin(id) {
        const { shame } = get();
        const shot = shame.find((s) => s.id === id);
        if (!shot) return;
        const pinnedCount = shame.filter((s) => s.who === shot.who && s.pinned).length;
        if (!shot.pinned && pinnedCount >= SHAME_PINNED_MAX) return;
        const next = shame.map((s) => (s.id === id ? { ...s, pinned: !s.pinned } : s));
        const { keep, drop } = trim(next, shot.who);
        void deleteShameImages(drop);
        set({ shame: keep });
      },
      removeShame(id) {
        void deleteShameImages([id]);
        set(({ shame }) => ({ shame: shame.filter((s) => s.id !== id) }));
      },
      setLastGoofy: (img, shotId = null, base = null) => set({ lastGoofy: img, lastShotId: shotId, lastBase: base }),
    }),
    {
      name: 'dontlook.profiles',
      version: 2,
      partialize: ({ profiles, currentId, shame }) => ({ profiles, currentId, shame }),
      // Version 1 posters had no id or details; their pictures move to IndexedDB on start-up.
      migrate: (stored, version) => {
        const state = (stored ?? {}) as { shame?: Partial<ShameShot>[] };
        if (version < 2 && Array.isArray(state.shame)) {
          state.shame = state.shame.map((s) => ({
            id: newId(),
            who: s.who ?? '',
            t: s.t ?? Date.now(),
            looked: null,
            pointed: null,
            round: null,
            reactionMs: null,
            tag: null,
            img: s.img,
          }));
        }
        return state as never;
      },
    },
  ),
);

/** The selected player, if any. */
export const currentProfile = (s: Pick<ProfileStore, 'profiles' | 'currentId'>) =>
  s.profiles.find((p) => p.id === s.currentId) ?? null;

/** Moves version 1 pictures out of localStorage into IndexedDB. Run once on start-up. */
export async function moveOldShamePictures() {
  const { shame } = useProfileStore.getState();
  const old = shame.filter((s) => typeof s.img === 'string');
  if (!old.length) return;
  await Promise.all(old.map((s) => putShameImage(s.id, s.img!)));
  useProfileStore.setState(({ shame: now }) => ({
    shame: now.map((s) => {
      if (!s.img) return s;
      const moved = { ...s };
      delete moved.img;
      return moved;
    }),
  }));
}
