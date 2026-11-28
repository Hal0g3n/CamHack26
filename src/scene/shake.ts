// A short, decaying camera shake. Pure state: `CameraShake` applies it every frame.
const DURATION_MS = 350;
const AMPLITUDE = 0.18; // scene units

export interface Shake {
  shake(): void;
  /** The offset after another `dtMs`; zero when at rest. */
  update(dtMs: number): { x: number; y: number };
}

export function createShake(): Shake {
  let leftMs = 0;
  const offset = { x: 0, y: 0 };
  return {
    shake() {
      leftMs = DURATION_MS;
    },
    update(dtMs) {
      leftMs = Math.max(leftMs - dtMs, 0);
      const strength = AMPLITUDE * (leftMs / DURATION_MS);
      offset.x = strength * Math.sin(leftMs / 14);
      offset.y = strength * Math.sin(leftMs / 11);
      return offset;
    },
  };
}
