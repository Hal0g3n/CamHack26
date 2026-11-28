// The only place that maps a direction to a rotation (ARCHITECTURE §4). It is the same for every
// head and finger, so a direction always appears on the same side of the screen.
import type { Direction } from '../engine';

export interface Rotation {
  x: number;
  y: number;
}

const radians = (degrees: number) => (degrees * Math.PI) / 180;

function rotationTable(yawDeg: number, pitchDeg: number): Record<Direction, Rotation> {
  return {
    LEFT: { x: 0, y: radians(-yawDeg) },
    RIGHT: { x: 0, y: radians(yawDeg) },
    UP: { x: radians(-pitchDeg), y: 0 },
    DOWN: { x: radians(pitchDeg), y: 0 },
  };
}

const HEAD = rotationTable(35, 25);
const FINGER = rotationTable(60, 45);

export const directionToRotation = (dir: Direction): Rotation => HEAD[dir];
export const directionToFingerRotation = (dir: Direction): Rotation => FINGER[dir];
