// The online referee. It runs in the host's browser and is the only code that resolves an online
// round (docs/MULTIPLAYER.md §3, §5, §6 and §8). It never reveals a reading before both commits
// or the deadline.
import {
  VERSUS_TIMING,
  createMatch,
  createRng,
  endMatch,
  resolveRound,
  type MatchOver,
  type MatchState,
  type RoundReading,
  type Seat,
  type SeatPair,
} from '../engine';
import { DEFAULT_NET } from '../protocol/config';
import { checkFaceBytes } from '../protocol/faceCheck';
import type {
  ClientMsg,
  ErrorCode,
  FaceMeta,
  Frame,
  Link,
  MatchSnapshot,
  RoomView,
  SeatView,
  ServerBody,
} from '../protocol/messages';
import { parseClientMsg } from '../protocol/schemas';
import type { Clock, Scheduler } from './clock';

const SEATS = [0, 1] as const;
const other = (seat: Seat): Seat => (seat === 0 ? 1 : 0);

interface Connection {
  link: Link;
  seat: Seat | null; // set by `hello`
  invalid: number;
  gone: boolean;
  off: (() => void)[];
}

interface Player {
  conn: Connection;
  name: string;
  face: { meta: FaceMeta; bytes: ArrayBuffer } | null;
  pendingFace: FaceMeta | null;
  faceAcked: boolean; // this player has decoded the opponent's face
  lobbyReady: boolean;
  rematch: boolean;
  rttMs: number;
}

interface OpenRound {
  roundId: number;
  t0Ms: number;
  readings: SeatPair<RoundReading | null>;
  /** A seat is done once it has committed, even if the commit was rejected. */
  done: SeatPair<boolean>;
  cancelDeadline: () => void;
}

export function createReferee({
  code,
  clock,
  scheduler,
  seed,
}: {
  code: string;
  clock: Clock;
  scheduler: Scheduler;
  seed: number;
}) {
  const rng = createRng(seed);
  const connections = new Set<Connection>();
  const players: [Player | null, Player | null] = [null, null];
  let phase: RoomView['phase'] = 'LOBBY';
  let closed = false;
  let match: MatchState | null = null;
  let matchCount = 0;
  let matchId = '';
  let round: OpenRound | null = null;
  let ready: SeatPair<boolean> = [false, false];
  let cancelReadyLimit = () => {};

  const send = (conn: Connection, body: ServerBody) =>
    conn.link.send(JSON.stringify({ v: 1, ...body }));
  const broadcast = (body: ServerBody) => {
    for (const player of players) if (player) send(player.conn, body);
  };

  const seatView = (seat: Seat): SeatView | null => {
    const p = players[seat];
    return (
      p && {
        name: p.name,
        hasFace: p.face !== null,
        faceAcked: p.faceAcked,
        ready: p.lobbyReady,
        rematch: p.rematch,
      }
    );
  };
  const room = (): RoomView => ({ code, phase, seats: [seatView(0), seatView(1)] });
  const broadcastRoom = () => broadcast({ t: 'room_state', room: room() });

  const snapshot = (state: MatchState): MatchSnapshot => ({ ...state, matchId });

  const stopTimers = () => {
    cancelReadyLimit();
    round?.cancelDeadline();
    round = null;
  };

  const release = (conn: Connection) => {
    conn.gone = true;
    connections.delete(conn);
    for (const off of conn.off) off();
    conn.link.close();
  };

  const sendFace = (to: Player, from: Seat) => {
    const face = players[from]?.face;
    if (!face) return;
    send(to.conn, { t: 'face_meta', seat: from, face: face.meta });
    to.conn.link.send(face.bytes);
  };

  /** Ends the match outside a round result: leave, ready limit or drop. */
  const finish = (over: MatchOver) => {
    if (!match) return;
    stopTimers();
    match = endMatch(match, over);
    phase = 'MATCH_OVER';
    broadcast({ t: 'match_over', winnerSeat: over.winnerSeat, reason: over.reason });
  };

  const closeRoom = (left: boolean) => {
    closed = true;
    stopTimers();
    broadcast({ t: 'room_closed', reason: left ? 'OPPONENT_LEFT' : 'OPPONENT_DISCONNECTED' });
    for (const conn of [...connections]) release(conn);
    players[0] = players[1] = null;
  };

  /** A connection ends: `left` for the Leave button, otherwise it dropped. */
  const drop = (conn: Connection, left: boolean) => {
    if (conn.gone) return;
    const seat = conn.seat;
    release(conn);
    if (seat === null || closed) return;
    players[seat] = null;
    if (phase === 'LOBBY') {
      if (seat === 0) {
        closeRoom(left);
        return;
      }
      // The host keeps the room for a new guest.
      const host = players[0];
      if (host) host.faceAcked = host.lobbyReady = false;
      broadcastRoom();
      return;
    }
    if (phase === 'IN_MATCH') {
      finish(
        left
          ? { winnerSeat: other(seat), reason: 'FORFEIT_LEAVE' }
          : { winnerSeat: null, reason: 'ABANDONED' },
      );
    }
    closeRoom(left);
  };

  const reject = (conn: Connection, error: ErrorCode, fatal: boolean) => {
    send(conn, { t: 'error', code: error, fatal });
    if (fatal) drop(conn, false);
  };

  /** Counts towards closing the connection. */
  const invalid = (conn: Connection, error: ErrorCode = 'BAD_MESSAGE') => {
    conn.invalid += 1;
    reject(conn, error, conn.invalid >= DEFAULT_NET.maxInvalidMessages);
  };

  const onReadyLimit = () => {
    if (phase !== 'IN_MATCH' || round) return;
    const unready = SEATS.filter((seat) => !ready[seat]);
    const [first] = unready;
    if (first === undefined) return;
    finish(
      unready.length === 2
        ? { winnerSeat: null, reason: 'ABANDONED' }
        : { winnerSeat: other(first), reason: 'FORFEIT_STALL' },
    );
    broadcastRoom();
  };

  const armReadyLimit = () => {
    cancelReadyLimit();
    ready = [false, false];
    cancelReadyLimit = scheduler.at(clock.now() + DEFAULT_NET.readyForfeitMs, onReadyLimit);
  };

  const startMatch = () => {
    stopTimers();
    matchCount += 1;
    matchId = `${code}-${matchCount}`;
    match = createMatch('VERSUS', rng.next() < 0.5 ? 0 : 1);
    phase = 'IN_MATCH';
    for (const p of players) if (p) p.lobbyReady = p.rematch = false;
    broadcastRoom();
    broadcast({ t: 'match_start', match: snapshot(match) });
    armReadyLimit();
  };

  const resolve = () => {
    const open = round;
    if (!open || !match) return;
    stopTimers();
    // A missing commit stays `null`, which the engine reads as `NET_TIMEOUT`.
    const { state, outcome } = resolveRound(match, open.readings);
    match = state;
    if (state.over) phase = 'MATCH_OVER';
    else armReadyLimit();
    broadcast({
      t: 'round_result',
      matchId,
      roundId: open.roundId,
      readings: open.readings,
      outcome,
      match: snapshot(state),
    });
    if (state.over) broadcastRoom();
  };

  const scheduleRound = () => {
    if (!match) return;
    cancelReadyLimit();
    const [min, max] = DEFAULT_NET.maxOneWayClampMs;
    const maxRtt = Math.max(0, ...players.map((p) => p?.rttMs ?? 0));
    const maxOneWay = Math.min(Math.max(maxRtt / 2, min), max);
    const t0Ms =
      clock.now() +
      VERSUS_TIMING.roundIntroMs +
      2 * VERSUS_TIMING.beatMs +
      maxOneWay +
      DEFAULT_NET.scheduleMarginMs;
    round = {
      roundId: match.roundId,
      t0Ms,
      readings: [null, null],
      done: [false, false],
      cancelDeadline: scheduler.at(t0Ms + VERSUS_TIMING.serverCommitDeadlineMs, resolve),
    };
    broadcast({
      t: 'round_schedule',
      matchId,
      roundId: match.roundId,
      t0Server: t0Ms,
      attackerSeat: match.attackerSeat,
    });
  };

  const plausible = (reading: RoundReading, t0Ms: number) => {
    if (reading.kind === 'VOID') return true;
    if (clock.now() < t0Ms + DEFAULT_NET.commitEarlyMarginMs) return false;
    if (reading.kind !== 'DIRECTION') return true;
    const { earlyGraceMs, windowMs } = VERSUS_TIMING;
    return reading.onsetMs >= -earlyGraceMs && reading.onsetMs <= windowMs;
  };

  const commit = (conn: Connection, seat: Seat, msg: ClientMsg & { t: 'round_commit' }) => {
    if (!round || msg.matchId !== matchId || msg.roundId !== round.roundId) {
      reject(conn, 'STALE_ROUND', false);
      return;
    }
    const ack = () => send(conn, { t: 'commit_ack', roundId: msg.roundId });
    if (round.done[seat]) {
      // Parsing gives a fixed key order, so equal readings give equal text.
      if (JSON.stringify(round.readings[seat]) === JSON.stringify(msg.reading)) ack();
      else reject(conn, 'COMMIT_REJECTED', false);
      return;
    }
    round.done[seat] = true;
    if (!plausible(msg.reading, round.t0Ms)) {
      reject(conn, 'COMMIT_REJECTED', false); // counts as missing at the deadline
      return;
    }
    round.readings[seat] = msg.reading;
    ack();
    if (round.readings[0] && round.readings[1]) resolve();
  };

  const hello = (conn: Connection, msg: ClientMsg & { t: 'hello' }) => {
    if (msg.build !== DEFAULT_NET.protocolBuild) {
      reject(conn, 'VERSION_MISMATCH', true);
      return;
    }
    const seat = SEATS.find((s) => !players[s]);
    if (closed || seat === undefined) {
      reject(conn, 'ROOM_FULL', true);
      return;
    }
    conn.seat = seat;
    const player: Player = {
      conn,
      name: msg.name.trim(),
      face: null,
      pendingFace: null,
      faceAcked: false,
      lobbyReady: false,
      rematch: false,
      rttMs: 0,
    };
    players[seat] = player;
    send(conn, { t: 'welcome', seat, room: room() });
    broadcastRoom();
    sendFace(player, other(seat));
  };

  const onMessage = (conn: Connection, msg: ClientMsg) => {
    if (msg.t === 'hello') {
      if (conn.seat === null) hello(conn, msg);
      else invalid(conn);
      return;
    }
    const seat = conn.seat;
    const player = seat === null ? null : players[seat];
    if (seat === null || !player) {
      invalid(conn);
      return;
    }
    const opponent = players[other(seat)];
    switch (msg.t) {
      case 'ping':
        send(conn, { t: 'pong', id: msg.id, c0: msg.c0, s: clock.now() });
        break;
      case 'rtt_report':
        player.rttMs = msg.rttMs;
        break;
      case 'face_meta':
        if (phase !== 'LOBBY' || player.pendingFace) invalid(conn, 'FACE_REJECTED');
        else player.pendingFace = msg.face;
        break;
      case 'face_ack':
        if (!opponent?.face) break; // the opponent left meanwhile
        player.faceAcked = true;
        broadcastRoom();
        break;
      case 'lobby_ready':
        // Ignored unless both faces are here: the guest may just have left.
        if (phase !== 'LOBBY' || !opponent || !player.face || !player.faceAcked) break;
        player.lobbyReady = true;
        if (opponent.lobbyReady) startMatch();
        else broadcastRoom();
        break;
      case 'ready':
        if (
          phase !== 'IN_MATCH' ||
          round ||
          msg.matchId !== matchId ||
          msg.roundId !== match?.roundId
        ) {
          reject(conn, 'STALE_ROUND', false);
          break;
        }
        ready[seat] = true;
        if (ready[0] && ready[1]) scheduleRound();
        break;
      case 'round_commit':
        commit(conn, seat, msg);
        break;
      case 'rematch':
        if (phase !== 'MATCH_OVER' || !opponent) break;
        player.rematch = true;
        if (opponent.rematch) startMatch();
        else broadcastRoom();
        break;
      case 'leave':
        drop(conn, true);
        break;
    }
  };

  const onBinary = (conn: Connection, bytes: ArrayBuffer) => {
    const seat = conn.seat;
    const player = seat === null ? null : players[seat];
    const meta = player?.pendingFace;
    if (seat === null || !player || !meta) {
      invalid(conn);
      return;
    }
    player.pendingFace = null;
    if (phase !== 'LOBBY' || !checkFaceBytes(new Uint8Array(bytes), meta)) {
      invalid(conn, 'FACE_REJECTED');
      return;
    }
    player.face = { meta, bytes };
    const opponent = players[other(seat)];
    if (opponent) {
      opponent.faceAcked = opponent.lobbyReady = false;
      sendFace(opponent, seat);
    }
    broadcastRoom();
  };

  const onFrame = (conn: Connection, frame: Frame) => {
    if (conn.gone) return;
    if (typeof frame !== 'string') {
      onBinary(conn, frame);
      return;
    }
    const parsed = parseClientMsg(frame);
    if (parsed.ok) onMessage(conn, parsed.msg);
    else invalid(conn);
  };

  return {
    /** Takes a new connection. It gets a seat when it says hello. */
    connect(link: Link) {
      const conn: Connection = { link, seat: null, invalid: 0, gone: false, off: [] };
      connections.add(conn);
      conn.off = [link.onFrame((f) => onFrame(conn, f)), link.onClose(() => drop(conn, false))];
    },
    /** Tears the room down without telling anyone anything more. */
    close() {
      closed = true;
      stopTimers();
      for (const conn of [...connections]) release(conn);
    },
  };
}
