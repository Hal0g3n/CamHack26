// Battle royale messages and their checks (docs/MULTIPLAYER.md §11). Rooms use their own PeerJS ID
// prefix, so a battle code never reaches a Duel room. Parsing returns a result and never throws.
import { z } from 'zod';
import {
  DEFAULT_BATTLE,
  SOLO_CHOICES,
  type Direction,
  type RoundReading,
  type SoloOptions,
  type UniqueRound,
} from '../engine';
import { DEFAULT_NET } from './config';

// Zod otherwise probes for `eval`, which the Content Security Policy forbids.
z.config({ jitless: true });

export const BATTLE_BUILD = 'battle-3'; // 3: solo's rounds and settings
export const BATTLE_PEER_PREFIX = `${DEFAULT_NET.peerIdPrefix}br-`;
/** A face thumbnail is a small JPEG data URL (about 128 px). */
export const THUMB_MAX_CHARS = 40_000;
/** Frames carry thumbnails, so they may be larger than Duel frames. */
const MAX_FRAME_CHARS = 64_000;

export interface BattlePlayerView {
  seat: number;
  name: string;
  lives: number;
  alive: boolean;
  /** This player's thumbnail has been sent. */
  hasThumb: boolean;
}

export interface BattleRoomView {
  code: string;
  phase: 'LOBBY' | 'IN_MATCH' | 'MATCH_OVER';
  players: BattlePlayerView[];
  /** The settings of the battle being played, or of the last one: the same choices as solo. */
  options: SoloOptions;
  /** The last battle's winner, shown in the lobby. */
  winnerSeat: number | null;
}

export interface BattleOutcomeView {
  seat: number;
  reading: RoundReading | null;
  caught: boolean;
  livesAfter: number;
}

export type BattleClientBody =
  | { t: 'hello'; name: string; build: string }
  | { t: 'thumb'; thumb: string }
  | { t: 'ping'; id: number; c0: number }
  | { t: 'rtt_report'; rttMs: number }
  | { t: 'start'; options: SoloOptions } // host's own player only
  | { t: 'ready'; battleId: string; roundId: number }
  | { t: 'round_commit'; battleId: string; roundId: number; reading: RoundReading }
  | { t: 'leave' };

export type BattleServerBody =
  | { t: 'welcome'; seat: number; room: BattleRoomView }
  | { t: 'room_state'; room: BattleRoomView }
  | { t: 'thumb'; seat: number; thumb: string }
  | { t: 'pong'; id: number; c0: number; s: number }
  | { t: 'battle_start'; battleId: string; room: BattleRoomView }
  | {
      t: 'round_schedule';
      battleId: string;
      roundId: number;
      t0Server: number;
      beatMs: number;
      /** The finger, sent ahead so every player sees it start before LOOK (owner's decision). */
      arrow: Direction;
      unique: UniqueRound | null;
      /** A "Faster!" banner plays first. */
      speedUp: boolean;
    }
  | {
      t: 'round_result';
      battleId: string;
      roundId: number;
      arrow: Direction;
      /** MULTI-FINGER's second finger. */
      second: Direction | null;
      outcomes: BattleOutcomeView[];
      saved: boolean;
      room: BattleRoomView;
    }
  | { t: 'battle_over'; battleId: string; winnerSeat: number | null; room: BattleRoomView }
  | { t: 'room_closed'; reason: 'HOST_LEFT' }
  | { t: 'error'; code: 'ROOM_FULL' | 'IN_PROGRESS' | 'VERSION_MISMATCH' | 'BAD_MESSAGE'; fatal: boolean };

type Versioned<T> = T extends unknown ? T & { v: 1 } : never;
export type BattleClientMsg = Versioned<BattleClientBody>;
export type BattleServerMsg = Versioned<BattleServerBody>;

const v = z.literal(1);
const seat = z.int().min(0).max(DEFAULT_BATTLE.maxPlayers - 1);
const id = z.string().min(1).max(64);
const count = z.int().min(0);
const time = z.number();
const name = z.string().max(DEFAULT_NET.nameMaxChars);
const direction = z.enum(['UP', 'DOWN', 'LEFT', 'RIGHT']);
/** Only a JPEG data URL, so a thumbnail can never be markup or a link. */
const thumb = z
  .string()
  .max(THUMB_MAX_CHARS)
  .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/);

/** One of the listed choices, as in the solo settings. */
const oneOf = <T extends number>(choices: readonly T[]) =>
  z.custom<T>((value) => choices.includes(value as T));
const options = z.object({
  lives: oneOf<number>(SOLO_CHOICES.lives),
  speed: z.enum(['chill', 'normal', 'fast']),
  directions: oneOf<2 | 4>(SOLO_CHOICES.directions),
  unique: z.boolean(),
});
const maxLives = Math.max(...SOLO_CHOICES.lives);

const uniqueRound = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('MULTI-FINGER'), second: direction }),
  z.object({ kind: z.literal('OFFBEAT'), pauseMs: z.int().min(0).max(5000) }),
  z.object({ kind: z.literal('DESYNC') }),
]);

const reading = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('DIRECTION'), direction, onsetMs: time }),
  z.object({ kind: z.literal('NEUTRAL'), reason: z.enum(['NO_TURN', 'FALSE_START']) }),
  z.object({
    kind: z.literal('VOID'),
    reason: z.enum(['TRACKING_LOST', 'TAB_HIDDEN', 'SCHEDULE_MISSED']),
  }),
]);

const playerView = z.object({
  seat,
  name,
  lives: z.int().min(0).max(maxLives),
  alive: z.boolean(),
  hasThumb: z.boolean(),
});

const room = z.object({
  code: z.string().length(DEFAULT_NET.roomCodeLength),
  phase: z.enum(['LOBBY', 'IN_MATCH', 'MATCH_OVER']),
  players: z.array(playerView).max(DEFAULT_BATTLE.maxPlayers),
  options,
  winnerSeat: seat.nullable(),
});

const clientMsg = z.discriminatedUnion('t', [
  z.object({ v, t: z.literal('hello'), name, build: id }),
  z.object({ v, t: z.literal('thumb'), thumb }),
  z.object({ v, t: z.literal('ping'), id: count, c0: time }),
  z.object({ v, t: z.literal('rtt_report'), rttMs: z.number().min(0) }),
  z.object({ v, t: z.literal('start'), options }),
  z.object({ v, t: z.literal('ready'), battleId: id, roundId: count }),
  z.object({ v, t: z.literal('round_commit'), battleId: id, roundId: count, reading }),
  z.object({ v, t: z.literal('leave') }),
]) satisfies z.ZodType<BattleClientMsg>;

const serverMsg = z.discriminatedUnion('t', [
  z.object({ v, t: z.literal('welcome'), seat, room }),
  z.object({ v, t: z.literal('room_state'), room }),
  z.object({ v, t: z.literal('thumb'), seat, thumb }),
  z.object({ v, t: z.literal('pong'), id: count, c0: time, s: time }),
  z.object({ v, t: z.literal('battle_start'), battleId: id, room }),
  z.object({
    v,
    t: z.literal('round_schedule'),
    battleId: id,
    roundId: count,
    t0Server: time,
    beatMs: z.int().min(200).max(2000),
    arrow: direction,
    unique: uniqueRound.nullable(),
    speedUp: z.boolean(),
  }),
  z.object({
    v,
    t: z.literal('round_result'),
    battleId: id,
    roundId: count,
    arrow: direction,
    second: direction.nullable(),
    outcomes: z
      .array(z.object({ seat, reading: reading.nullable(), caught: z.boolean(), livesAfter: count }))
      .max(DEFAULT_BATTLE.maxPlayers),
    saved: z.boolean(),
    room,
  }),
  z.object({ v, t: z.literal('battle_over'), battleId: id, winnerSeat: seat.nullable(), room }),
  z.object({ v, t: z.literal('room_closed'), reason: z.literal('HOST_LEFT') }),
  z.object({
    v,
    t: z.literal('error'),
    code: z.enum(['ROOM_FULL', 'IN_PROGRESS', 'VERSION_MISMATCH', 'BAD_MESSAGE']),
    fatal: z.boolean(),
  }),
]) satisfies z.ZodType<BattleServerMsg>;

export type BattleParse<T> = { ok: true; msg: T } | { ok: false; error: string };

function parse<T>(schema: z.ZodType<T>, text: string): BattleParse<T> {
  if (text.length > MAX_FRAME_CHARS) return { ok: false, error: 'too large' };
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'not JSON' };
  }
  const result = schema.safeParse(data);
  return result.success
    ? { ok: true, msg: result.data }
    : { ok: false, error: result.error.issues[0]?.message ?? 'invalid' };
}

export const parseBattleClientMsg = (text: string) => parse<BattleClientMsg>(clientMsg, text);
export const parseBattleServerMsg = (text: string) => parse<BattleServerMsg>(serverMsg, text);
