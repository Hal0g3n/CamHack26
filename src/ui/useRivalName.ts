import { useOnlineStore } from '../stores/onlineStore';
import { rivalName } from './describe';

export const useRivalName = () =>
  useOnlineStore((s) => rivalName(s.room?.seats[s.mySeat === 0 ? 1 : 0]?.name));
