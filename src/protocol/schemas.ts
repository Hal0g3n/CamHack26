// Validates every text frame at both ends. Parsing returns a result and never throws.
import { z } from 'zod';
import { DEFAULT_NET } from './config';
import type { ClientMsg, ServerMsg } from './messages';

// Zod otherwise probes for `eval`, which the Content Security Policy forbids.
z.config({ jitless: true });

const v = z.literal(1);
const seat = z.union([z.literal(0), z.literal(1)]);
const id = z.string().min(1).max(64);
const count = z.int().min(0);
const time = z.number(); // finite
const direction = z.enum(['UP', 'DOWN', 'LEFT', 'RIGHT']);
const name = z.string().max(DEFAULT_NET.nameMaxChars);
const pair = <T extends z.ZodType>(item: T) => z.tuple([item, item]);

const reading = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('DIRECTION'), direction, onsetMs: time }),
  z.object({ kind: z.literal('NEUTRAL'), reason: z.enum(['NO_TURN', 'FALSE_START']) }),
  z.object({
    kind: z.literal('VOID'),
    reason: z.enum(['TRACKING_LOST', 'TAB_HIDDEN', 'SCHEDULE_MISSED']),
  }),
]);

const voidReason = z.enum([
  'TRACKING_LOST',
  'TAB_HIDDEN',
  'SCHEDULE_MISSED',
  'NET_TIMEOUT',
  'DISCONNECT',
  'FALSE_START_WARNING',
]);

const outcome = z.discriminatedUnion('kind', [
  z.object({ kind: z.enum(['HIT', 'SAFE', 'FORFEIT']), lifeLostSeat: seat.nullable() }),
  z.object({
    kind: z.literal('VOID'),
    causes: z.array(z.object({ seat, reason: voidReason })).max(2),
  }),
]);

const overReason = z.enum([
  'LIVES',
  'ROUND_CAP',
  'SUDDEN_DEATH',
  'FORFEIT_LEAVE',
  'FORFEIT_DISCONNECT',
  'FORFEIT_STALL',
  'ABANDONED',
]);

const match = z.object({
  matchId: id,
  mode: z.literal('VERSUS'),
  roundId: count,
  attackerSeat: seat,
  lives: pair(z.int()),
  falseStartWarned: pair(z.boolean()),
  voidConsecutive: pair(count),
  voidTotal: pair(count),
  resolvedRounds: count,
  suddenDeath: z.boolean(),
  score: count,
  dodges: count,
  over: z.object({ winnerSeat: seat.nullable(), reason: overReason }).nullable(),
});

const faceMeta = z.object({
  size: z.union([z.literal(256), z.literal(384), z.literal(512)]),
  mime: z.enum(['image/webp', 'image/jpeg']),
  bytes: z.int().min(1).max(DEFAULT_NET.faceMaxBytes),
});

const seatView = z.object({
  name,
  hasFace: z.boolean(),
  faceAcked: z.boolean(),
  ready: z.boolean(),
  rematch: z.boolean(),
});

const room = z.object({
  code: z.string().length(DEFAULT_NET.roomCodeLength),
  phase: z.enum(['LOBBY', 'IN_MATCH', 'MATCH_OVER']),
  seats: pair(seatView.nullable()),
});

const clientMsg = z.discriminatedUnion('t', [
  z.object({ v, t: z.literal('hello'), name, build: id }),
  z.object({ v, t: z.literal('ping'), id: count, c0: time }),
  z.object({ v, t: z.literal('rtt_report'), rttMs: z.number().min(0) }),
  z.object({ v, t: z.literal('face_meta'), face: faceMeta }),
  z.object({ v, t: z.literal('face_ack') }),
  z.object({ v, t: z.literal('lobby_ready') }),
  z.object({ v, t: z.literal('ready'), matchId: id, roundId: count }),
  z.object({ v, t: z.literal('round_commit'), matchId: id, roundId: count, reading }),
  z.object({ v, t: z.literal('rematch') }),
  z.object({ v, t: z.literal('leave') }),
]) satisfies z.ZodType<ClientMsg>;

const serverMsg = z.discriminatedUnion('t', [
  z.object({ v, t: z.literal('welcome'), seat, room }),
  z.object({ v, t: z.literal('room_state'), room }),
  z.object({ v, t: z.literal('pong'), id: count, c0: time, s: time }),
  z.object({ v, t: z.literal('face_meta'), seat, face: faceMeta }),
  z.object({ v, t: z.literal('match_start'), match }),
  z.object({
    v,
    t: z.literal('round_schedule'),
    matchId: id,
    roundId: count,
    t0Server: time,
    attackerSeat: seat,
  }),
  z.object({ v, t: z.literal('commit_ack'), roundId: count }),
  z.object({
    v,
    t: z.literal('round_result'),
    matchId: id,
    roundId: count,
    readings: pair(reading.nullable()),
    outcome,
    match,
  }),
  z.object({
    v,
    t: z.literal('match_over'),
    winnerSeat: seat.nullable(),
    reason: overReason,
  }),
  z.object({
    v,
    t: z.literal('room_closed'),
    reason: z.enum(['OPPONENT_LEFT', 'OPPONENT_DISCONNECTED']),
  }),
  z.object({
    v,
    t: z.literal('error'),
    code: z.enum([
      'ROOM_FULL',
      'BAD_MESSAGE',
      'VERSION_MISMATCH',
      'FACE_REJECTED',
      'STALE_ROUND',
      'COMMIT_REJECTED',
    ]),
    fatal: z.boolean(),
  }),
]) satisfies z.ZodType<ServerMsg>;

export type ParseResult<T> = { ok: true; msg: T } | { ok: false; error: string };

const encoder = new TextEncoder();

function parse<T>(schema: z.ZodType<T>, text: string): ParseResult<T> {
  // A character is at least one byte, so a long string fails without being encoded.
  const max = DEFAULT_NET.maxTextFrameBytes;
  if (text.length > max || encoder.encode(text).length > max) {
    return { ok: false, error: 'too large' };
  }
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

export const parseClientMsg = (text: string) => parse<ClientMsg>(clientMsg, text);
export const parseServerMsg = (text: string) => parse<ServerMsg>(serverMsg, text);
