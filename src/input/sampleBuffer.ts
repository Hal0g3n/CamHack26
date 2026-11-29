import type { DirectionSample } from '../engine';

const CAPACITY = 512;

/** Fixed-size ring of frames. Slots are preallocated, so `push` does not allocate. */
export class SampleBuffer {
  private readonly slots: DirectionSample[] = Array.from({ length: CAPACITY }, () => ({
    tMs: 0,
    tracked: false,
    state: 'NEUTRAL',
    ny: undefined,
    np: undefined,
  }));
  private nextIndex = 0;
  private size = 0;

  push(sample: DirectionSample): void {
    const slot = this.slots[this.nextIndex]!;
    slot.tMs = sample.tMs;
    slot.tracked = sample.tracked;
    slot.state = sample.state;
    slot.ny = sample.ny;
    slot.np = sample.np;
    this.nextIndex = (this.nextIndex + 1) % CAPACITY;
    this.size = Math.min(this.size + 1, CAPACITY);
  }

  /** Copies of the frames captured at or after `tMs`, oldest first. */
  since(tMs: number): DirectionSample[] {
    const out: DirectionSample[] = [];
    for (let i = 0; i < this.size; i++) {
      const slot = this.slots[(this.nextIndex - this.size + i + CAPACITY) % CAPACITY]!;
      if (slot.tMs >= tMs) out.push({ ...slot });
    }
    return out;
  }
}
