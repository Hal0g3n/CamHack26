import { lazy, Suspense } from 'react';
import type { GameCanvasProps } from '../scene/GameCanvas';

// Loaded later, so the title screen does not wait for three.js.
const GameCanvas = lazy(() => import('../scene/GameCanvas'));

export type SceneProps = GameCanvasProps & { className?: string };

export function Scene({ className = 'h-72', ...props }: SceneProps) {
  return (
    <div
      className={`relative w-full overflow-hidden rounded-panel ${className}`}
      aria-hidden="true"
    >
      <Suspense fallback={null}>
        <GameCanvas {...props} />
      </Suspense>
    </div>
  );
}
