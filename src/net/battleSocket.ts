// A player's end of a battle royale room: checked host messages in, messages out.
import { DEFAULT_NET } from '../protocol/config';
import {
  parseBattleServerMsg,
  type BattleClientBody,
  type BattleServerMsg,
} from '../protocol/battle';
import type { Link } from '../protocol/messages';

export interface BattleSocket {
  send(msg: BattleClientBody): void;
  onMessage(cb: (msg: BattleServerMsg) => void): () => void;
  /** The connection ended, or sent too much invalid input. */
  onClose(cb: () => void): () => void;
  close(): void;
}

export function createBattleSocket(link: Link): BattleSocket {
  const messages = new Set<(msg: BattleServerMsg) => void>();
  const closes = new Set<() => void>();
  let invalid = 0;
  let ended = false;
  const lost = () => {
    if (ended) return;
    ended = true;
    for (const cb of [...closes]) cb();
  };
  link.onClose(lost);
  link.onFrame((frame) => {
    if (ended || typeof frame !== 'string') return;
    const parsed = parseBattleServerMsg(frame);
    if (parsed.ok) {
      for (const cb of [...messages]) cb(parsed.msg);
      return;
    }
    console.warn('Invalid message from the host:', parsed.error);
    invalid += 1;
    if (invalid >= DEFAULT_NET.maxInvalidMessages) {
      link.close();
      lost();
    }
  });
  const subscribe = <T>(set: Set<T>, cb: T) => {
    set.add(cb);
    return () => void set.delete(cb);
  };
  return {
    send(msg) {
      if (!ended) link.send(JSON.stringify({ v: 1, ...msg }));
    },
    onMessage: (cb) => subscribe(messages, cb),
    onClose: (cb) => subscribe(closes, cb),
    close() {
      ended = true;
      link.close();
    },
  };
}
