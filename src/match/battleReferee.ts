// The battle royale referee. It runs in the host's browser and is the only code that resolves a
// battle round (docs/MULTIPLAYER.md §11). Rounds are planned as in solo (`createRoundPlanner`).
// The finger is fixed when the round is scheduled and sent with the schedule, so every player can
// see it start before LOOK (owner's decision: cheating is not a concern).
import {
  DEFAULT_BATTLE,
  DEFAULT_SOLO,
  DIRECTIONS,
  UNIQUE_KINDS,
  battleArrow,
  createRng,
  createRoundPlanner,
  knockOut,
  newBattle,
  battleOver,
  resolveBattleRound,
  soloConfig,
  type BattlePlayerState,
  type Direction,
  type RoundReading,
  type SoloOptions,
  type TimingConfig,
} from '../engine';
import {
  BATTLE_BUILD,
  parseBattleClientMsg,
  type BattleClientMsg,
  type BattleRoomView,
  type BattleServerBody,
} from '../protocol/battle';
import { DEFAULT_NET } from '../protocol/config';
import type { Frame, Link } from '../protocol/messages';
import type { Clock, Scheduler } from './clock';

interface Connection {
  link: Link;
  seat: number | null; // set by `hello`
  invalid: number;
  gone: boolean;
  off: (() => void)[];
}

interface Player {
  conn: Connection;
  seat: number;
  name: string;
  thumb: string | null;
  rttMs: number;
}

interface OpenRound {
  roundId: number;
  t0Ms: number;
  timing: TimingConfig;
  arrow: Direction;
  /** MULTI-FINGER's second finger. */
  second: Direction | null;
  readings: Map<number, RoundReading>;
  done: Set<number>;
  cancelDeadline: () => void;
}

export function createBattleReferee({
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
  const players = new Map<number, Player>();
  let phase: BattleRoomView['phase'] = 'LOBBY';
  let closed = false;
  let battle: BattlePlayerState[] = [];
  let battleCount = 0;
  let battleId = '';
  let roundNo = 0; // rounds scheduled in this battle
  let round: OpenRound | null = null;
  let ready = new Set<number>();
  let winnerSeat: number | null = null;
  // The host's settings for the battle, and the planner they set up.
  let options: SoloOptions = DEFAULT_SOLO;
  let allowed: readonly Direction[] = DIRECTIONS;
  let planner = createRoundPlanner({ seed, kinds: [] });
  let cancelReadyLimit = () => {};

  const send = (conn: Connection, body: BattleServerBody) =>
    conn.link.send(JSON.stringify({ v: 1, ...body }));
  const broadcast = (body: BattleServerBody) => {
    for (const p of players.values()) send(p.conn, body);
  };

  const room = (): BattleRoomView => ({
    code,
    phase,
    winnerSeat,
    options,
    players: [...players.values()]
      .sort((a, b) => a.seat - b.seat)
      .map((p) => {
        const state = battle.find((b) => b.seat === p.seat);
        return {
          seat: p.seat,
          name: p.name,
          lives: state?.lives ?? options.lives,
          // A player who joined during a battle watches it.
          alive: phase === 'LOBBY' ? true : (state?.alive ?? false),
          hasThumb: p.thumb !== null,
        };
      }),
  });
  const broadcastRoom = () => broadcast({ t: 'room_state', room: room() });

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

  const aliveSeats = () => battle.filter((b) => b.alive && players.has(b.seat)).map((b) => b.seat);

  const endBattle = (winner: number | null) => {
    stopTimers();
    phase = 'MATCH_OVER';
    winnerSeat = winner;
    broadcast({ t: 'battle_over', battleId, winnerSeat: winner, room: room() });
    // Back to the lobby: the host can start another battle.
    phase = 'LOBBY';
    battle = [];
    broadcastRoom();
  };

  const scheduleRound = () => {
    if (phase !== 'IN_MATCH' || round) return;
    cancelReadyLimit();
    roundNo += 1;
    // Every battle round resolves, so each one counts towards its batch.
    const plan = planner.next(roundNo - 1, () => battleArrow(rng, allowed));
    const [min, max] = DEFAULT_NET.maxOneWayClampMs;
    const maxRtt = Math.max(0, ...[...players.values()].map((p) => p.rttMs));
    const maxOneWay = Math.min(Math.max(maxRtt / 2, min), max);
    const t0Ms = clock.now() + maxOneWay + DEFAULT_NET.scheduleMarginMs + plan.countInMs;
    round = {
      roundId: roundNo,
      t0Ms,
      timing: plan.timing,
      arrow: plan.direction, // fixed now, without any of this round's input
      second: plan.unique?.kind === 'MULTI-FINGER' ? plan.unique.second : null,
      readings: new Map(),
      done: new Set(),
      cancelDeadline: scheduler.at(t0Ms + plan.timing.serverCommitDeadlineMs, () => resolve()),
    };
    broadcast({
      t: 'round_schedule',
      battleId,
      roundId: roundNo,
      t0Server: t0Ms,
      beatMs: plan.timing.beatMs,
      arrow: plan.direction,
      unique: plan.unique,
      speedUp: plan.speedUp,
    });
  };

  /** Waits for every player still in to hold neutral, but not for ever. */
  const awaitReady = () => {
    ready = new Set();
    cancelReadyLimit();
    cancelReadyLimit = scheduler.at(clock.now() + DEFAULT_BATTLE.readyLimitMs, scheduleRound);
  };

  const resolve = () => {
    const open = round;
    if (!open || phase !== 'IN_MATCH') return;
    round = null;
    open.cancelDeadline();
    const result = resolveBattleRound(battle, open.arrow, open.readings, open.second, allowed);
    battle = result.players;
    broadcast({
      t: 'round_result',
      battleId,
      roundId: open.roundId,
      arrow: open.arrow,
      second: open.second,
      outcomes: result.outcomes,
      saved: result.saved,
      room: room(),
    });
    if (result.over) endBattle(result.over.winnerSeat);
    else awaitReady();
  };

  const startBattle = (chosen: SoloOptions) => {
    if (phase !== 'LOBBY' || players.size < DEFAULT_BATTLE.minPlayers) return;
    stopTimers();
    battleCount += 1;
    battleId = `${code}-${battleCount}`;
    options = chosen;
    const { rules, timing } = soloConfig(options);
    allowed = options.directions === 2 ? (['LEFT', 'RIGHT'] as const) : DIRECTIONS;
    battle = newBattle([...players.keys()], rules.startingLives);
    // A new seed for each battle, so a rematch has new unique-round positions.
    planner = createRoundPlanner({
      seed: Math.floor(rng.next() * 2 ** 32),
      rules,
      timing,
      allowed,
      kinds: options.unique ? UNIQUE_KINDS : [],
    });
    roundNo = 0;
    winnerSeat = null;
    phase = 'IN_MATCH';
    broadcast({ t: 'battle_start', battleId, room: room() });
    awaitReady();
  };

  const closeRoom = () => {
    closed = true;
    stopTimers();
    broadcast({ t: 'room_closed', reason: 'HOST_LEFT' });
    for (const conn of [...connections]) release(conn);
    players.clear();
  };

  /** A connection ends, by Leave or by dropping. A player who goes mid-battle is out. */
  const drop = (conn: Connection) => {
    if (conn.gone) return;
    const seat = conn.seat;
    release(conn);
    if (seat === null || closed) return;
    if (seat === 0) {
      closeRoom(); // the room lives in the host's page
      return;
    }
    players.delete(seat);
    if (phase === 'IN_MATCH') {
      battle = knockOut(battle, seat);
      const over = battleOver(battle.filter((b) => players.has(b.seat)));
      if (over) {
        endBattle(over.winnerSeat);
        return;
      }
      // The round may only have been waiting for this player.
      if (round && aliveSeats().every((s) => round!.done.has(s))) resolve();
      else if (!round && aliveSeats().every((s) => ready.has(s))) scheduleRound();
    }
    broadcastRoom();
  };

  const reject = (conn: Connection, code: 'ROOM_FULL' | 'IN_PROGRESS' | 'VERSION_MISMATCH' | 'BAD_MESSAGE', fatal: boolean) => {
    send(conn, { t: 'error', code, fatal });
    if (fatal) drop(conn);
  };

  const invalid = (conn: Connection) => {
    conn.invalid += 1;
    reject(conn, 'BAD_MESSAGE', conn.invalid >= DEFAULT_NET.maxInvalidMessages);
  };

  const plausible = (reading: RoundReading, { t0Ms, timing }: OpenRound) => {
    if (reading.kind === 'VOID') return true;
    if (clock.now() < t0Ms + DEFAULT_NET.commitEarlyMarginMs) return false;
    if (reading.kind !== 'DIRECTION') return true;
    const { earlyGraceMs, windowMs } = timing;
    return reading.onsetMs >= -earlyGraceMs && reading.onsetMs <= windowMs;
  };

  const hello = (conn: Connection, msg: BattleClientMsg & { t: 'hello' }) => {
    if (msg.build !== BATTLE_BUILD) {
      reject(conn, 'VERSION_MISMATCH', true);
      return;
    }
    // The host's own player always connects first, over the loopback, and takes seat 0.
    let seat = 0;
    while (players.has(seat)) seat += 1;
    if (closed || seat >= DEFAULT_BATTLE.maxPlayers) {
      reject(conn, 'ROOM_FULL', true);
      return;
    }
    conn.seat = seat;
    const player: Player = { conn, seat, name: msg.name.trim(), thumb: null, rttMs: 0 };
    players.set(seat, player);
    send(conn, { t: 'welcome', seat, room: room() });
    // Everyone else's thumbnail, so the newcomer can show their faces.
    for (const other of players.values()) {
      if (other.seat !== seat && other.thumb) send(conn, { t: 'thumb', seat: other.seat, thumb: other.thumb });
    }
    broadcastRoom();
  };

  const onMessage = (conn: Connection, msg: BattleClientMsg) => {
    if (msg.t === 'hello') {
      if (conn.seat === null) hello(conn, msg);
      else invalid(conn);
      return;
    }
    const seat = conn.seat;
    const player = seat === null ? undefined : players.get(seat);
    if (seat === null || !player) {
      invalid(conn);
      return;
    }
    switch (msg.t) {
      case 'ping':
        send(conn, { t: 'pong', id: msg.id, c0: msg.c0, s: clock.now() });
        break;
      case 'rtt_report':
        player.rttMs = msg.rttMs;
        break;
      case 'thumb':
        if (player.thumb) break; // one snapshot per player (privacy)
        player.thumb = msg.thumb;
        for (const other of players.values()) {
          if (other.seat !== seat) send(other.conn, { t: 'thumb', seat, thumb: msg.thumb });
        }
        broadcastRoom();
        break;
      case 'start':
        if (seat === 0) startBattle(msg.options);
        break;
      case 'ready':
        if (phase !== 'IN_MATCH' || round || msg.battleId !== battleId || msg.roundId !== roundNo + 1) break;
        ready.add(seat);
        if (aliveSeats().every((s) => ready.has(s))) scheduleRound();
        break;
      case 'round_commit': {
        const open = round;
        if (!open || msg.battleId !== battleId || msg.roundId !== open.roundId || open.done.has(seat)) break;
        if (!aliveSeats().includes(seat)) break; // spectators do not play
        open.done.add(seat);
        // An implausible commit counts as missing, which is caught.
        if (plausible(msg.reading, open)) open.readings.set(seat, msg.reading);
        if (aliveSeats().every((s) => open.done.has(s))) resolve();
        break;
      }
      case 'leave':
        drop(conn);
        break;
    }
  };

  const onFrame = (conn: Connection, frame: Frame) => {
    if (conn.gone) return;
    if (typeof frame !== 'string') {
      invalid(conn);
      return;
    }
    const parsed = parseBattleClientMsg(frame);
    if (parsed.ok) onMessage(conn, parsed.msg);
    else invalid(conn);
  };

  return {
    /** Takes a new connection. It gets a seat when it says hello. */
    connect(link: Link) {
      const conn: Connection = { link, seat: null, invalid: 0, gone: false, off: [] };
      connections.add(conn);
      conn.off = [link.onFrame((f) => onFrame(conn, f)), link.onClose(() => drop(conn))];
    },
    close() {
      closed = true;
      stopTimers();
      for (const conn of [...connections]) release(conn);
    },
  };
}
