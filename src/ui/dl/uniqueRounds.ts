import type { UniqueKind } from '../../engine';

/** Banner text for each unique round (GAME_DESIGN §6.1.1). */
export const UNIQUE_TEXT: Record<UniqueKind, { name: string; about: string }> = {
  'MULTI-FINGER': { name: 'MULTI-FINGER', about: 'Dodge them BOTH!' },
  OFFBEAT: { name: 'OFFBEAT', about: 'WAIT for it!' },
  DESYNC: { name: 'DESYNC', about: "WATCH, don't listen!" },
};
