import { lazy, Suspense } from 'react';
import type { GameCanvasProps } from '../scene/GameCanvas';
import { ErrorBoundary, ReloadMessage } from '../ui/ErrorBoundary';

// Loaded later, so the title screen does not wait for three.js.
const GameCanvas = lazy(() => import('../scene/GameCanvas'));

export type SceneProps = GameCanvasProps & { className?: string };

export function Scene({ className = 'h-72', ...props }: SceneProps) {
  return (
    <div className={`relative w-full overflow-hidden rounded-panel ${className}`}>
      {/* The game can go on without the 3D view. */}
      <ErrorBoundary fallback={<ReloadMessage text="The 3D view did not load." />}>
        <Suspense fallback={null}>
          <GameCanvas {...props} />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}
