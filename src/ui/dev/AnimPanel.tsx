// Dev-only animation panel (?dev=anim). Never part of the production bundle.
import { useCallback, useRef, useState } from 'react';
import { DIRECTIONS, type Direction, type Role } from '../../engine';
import type { FaceAsset } from '../../face/FaceSource';
import GameCanvas from '../../scene/GameCanvas';
import type { Clip, HeadAnimator } from '../../scene/headAnimator';
import { useSettingsStore } from '../../stores/settingsStore';

const PLAIN: Clip[] = [
  'idle',
  'windup',
  'impact',
  'dizzy',
  'smug',
  'dodge',
  'miss',
  'ko',
  'victory',
];

export default function AnimPanel({ face }: { face: FaceAsset | null }) {
  const animator = useRef<HeadAnimator | null>(null);
  const drive = useCallback((a: HeadAnimator) => {
    animator.current = a;
    return () => {
      animator.current = null;
    };
  }, []);
  const [role, setRole] = useState<Role>('ATTACKER');
  const reducedMotion = useSettingsStore((s) => s.reducedMotion);
  const setReducedMotion = useSettingsStore((s) => s.setReducedMotion);
  const button = (label: string, onClick: () => void) => (
    <button
      key={label}
      type="button"
      className="rounded border-2 border-ink px-3 py-1"
      onClick={onClick}
    >
      {label}
    </button>
  );
  const aimed = (clip: 'point' | 'snap') =>
    DIRECTIONS.map((d: Direction) =>
      button(`${clip} ${d}`, () => animator.current?.trigger(clip, d)),
    );

  return (
    <main className="min-h-dvh bg-white p-4 font-body font-bold text-ink">
      <div className="h-96">
        <GameCanvas face={face} role={role} drive={drive} />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {PLAIN.map((clip) => button(clip, () => animator.current?.trigger(clip)))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">{aimed('point')}</div>
      <div className="mt-3 flex flex-wrap gap-2">{aimed('snap')}</div>
      <div className="mt-3 flex flex-wrap gap-2">
        {button(`role: ${role}`, () => setRole(role === 'ATTACKER' ? 'DEFENDER' : 'ATTACKER'))}
        {button(`reduced motion: ${reducedMotion ?? 'system'}`, () =>
          setReducedMotion(reducedMotion === true ? false : true),
        )}
        {button('follow system', () => setReducedMotion(null))}
      </div>
    </main>
  );
}
