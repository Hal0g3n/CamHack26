import type { UniqueKind } from '../../engine';

/** Banner text for each unique round (GAME_DESIGN §6.1.1). */
export const UNIQUE_TEXT: Record<UniqueKind, { name: string; about: string }> = {
  LAG: { name: 'LAG', about: 'Your camera is running a second late. Trust your neck, not the screen!' },
  LIAR: { name: 'LIAR', about: "I'll shout a direction. It's a lie. Only the finger tells the truth!" },
  OFFBEAT: { name: 'OFFBEAT', about: 'The last CHAM will keep you waiting. Hold your nerve!' },
  DESYNC: { name: 'DESYNC', about: "Sound and picture don't match. Watch, don't listen!" },
};
