// NTP-style estimate of the referee's clock (docs/MULTIPLAYER.md §4).
import type { Clock, Scheduler } from '../match/clock';
import { DEFAULT_NET } from '../protocol/config';
/** The part of a socket that clock sync uses. Duel and battle sockets both have it. */
export interface PingSocket {
  send(msg: { t: 'ping'; id: number; c0: number } | { t: 'rtt_report'; rttMs: number }): void;
  onMessage(cb: (msg: { t: string; id?: number; s?: number }) => void): () => void;
}

interface Sample {
  atMs: number;
  rttMs: number;
  offsetMs: number; // serverTime ≈ clientTime + offsetMs
}

export type ClockSync = ReturnType<typeof createClockSync>;

export function createClockSync(socket: PingSocket, clock: Clock, scheduler: Scheduler) {
  let samples: Sample[] = [];
  let best: Sample | null = null;
  let nextId = 0;
  const pending = new Map<number, { c0: number; report: boolean }>();
  const listeners = new Set<(rttMs: number) => void>();
  let cancels: (() => void)[] = [];

  /** The lowest-RTT sample still recent enough. The last one is kept if all have expired. */
  const refresh = () => {
    const oldest = clock.now() - DEFAULT_NET.syncMaxAgeMs;
    samples = samples.filter((s) => s.atMs >= oldest).slice(-DEFAULT_NET.syncWindowSize);
    for (const [i, sample] of samples.entries()) {
      if (i === 0 || sample.rttMs < best!.rttMs) best = sample;
    }
  };

  const ping = (report: boolean) => {
    const id = nextId++;
    const c0 = clock.now();
    pending.set(id, { c0, report });
    socket.send({ t: 'ping', id, c0 });
  };

  // Heartbeats keep both ends hearing each other. Their pongs are not samples.
  let cancelHeartbeat = () => {};
  const heartbeat = () => {
    socket.send({ t: 'ping', id: nextId++, c0: clock.now() });
    cancelHeartbeat = scheduler.at(clock.now() + DEFAULT_NET.heartbeatMs, heartbeat);
  };

  const off = socket.onMessage((msg) => {
    if (msg.t !== 'pong' || msg.id === undefined || msg.s === undefined) return;
    const sent = pending.get(msg.id);
    if (!sent) return;
    pending.delete(msg.id);
    const c1 = clock.now();
    samples.push({ atMs: c1, rttMs: c1 - sent.c0, offsetMs: msg.s - (sent.c0 + c1) / 2 });
    refresh();
    if (sent.report && best) {
      socket.send({ t: 'rtt_report', rttMs: best.rttMs });
      for (const cb of [...listeners]) cb(best.rttMs);
    }
  });

  return {
    /** Takes `count` samples, then reports the best recent round trip. */
    sample(count: number) {
      const startMs = clock.now();
      for (let i = 0; i < count; i++) {
        cancels.push(
          scheduler.at(startMs + i * DEFAULT_NET.syncJoinIntervalMs, () => ping(i === count - 1)),
        );
      }
    },
    startHeartbeat() {
      cancelHeartbeat();
      heartbeat();
    },
    /** Read once per round, so it never changes during one. */
    offsetMs() {
      refresh();
      return best?.offsetMs ?? 0;
    },
    onRtt(cb: (rttMs: number) => void) {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    },
    stop() {
      for (const cancel of cancels) cancel();
      cancels = [];
      cancelHeartbeat();
      pending.clear();
      off();
    },
  };
}
