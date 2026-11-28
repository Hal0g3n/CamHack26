export interface Clock {
  now(): number; // performance.now() domain
}

export interface Scheduler {
  /** Runs `cb` once the clock reaches `tMs`. Returns a cancel function. */
  at(tMs: number, cb: () => void): () => void;
}

export const performanceClock: Clock = { now: () => performance.now() };

export const timeoutScheduler: Scheduler = {
  at(tMs, cb) {
    let id: ReturnType<typeof setTimeout>;
    const arm = () => {
      id = setTimeout(
        () => {
          // setTimeout can fire slightly early.
          if (performance.now() < tMs) arm();
          else cb();
        },
        Math.max(0, tMs - performance.now()),
      );
    };
    arm();
    return () => clearTimeout(id);
  },
};
