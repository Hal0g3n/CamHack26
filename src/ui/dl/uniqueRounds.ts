import type { UniqueKind } from '../../engine';

/** Banner text for each unique round (GAME_DESIGN §6.1.1). */
export const UNIQUE_TEXT: Record<UniqueKind, { name: string; about: string }> = {
  'MULTI-FINGER': { name: 'MULTI-FINGER', about: 'Two fingers! Dodge them both!' },
  OFFBEAT: { name: 'OFFBEAT', about: 'LOOK will keep you waiting. Hold your nerve!' },
  DESYNC: { name: 'DESYNC', about: "Sound and picture don't match. Watch, don't listen!" },
};
