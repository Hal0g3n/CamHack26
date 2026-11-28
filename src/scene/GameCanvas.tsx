import { Canvas } from '@react-three/fiber';
import { Component, useEffect, useState, type ReactNode } from 'react';
import type { Role } from '../engine';
import type { FaceAsset } from '../face/FaceSource';
import { Arena } from './Arena';
import { CameraShake } from './CameraShake';
import { FacePlate } from './FacePlate';
import { FitCamera } from './FitCamera';
import { createHeadAnimator, type HeadAnimator } from './headAnimator';
import { HeadRig } from './HeadRig';
import { Helmet } from './Helmet';
import { Lights } from './Lights';
import { PointerFinger } from './PointerFinger';
import { DEFAULT_QUALITY, useEffectsEnabled, useQualityStore } from './quality';
import { QualityMonitor } from './QualityMonitor';
import { createShake, type Shake } from './shake';
import { useReducedMotion } from './useReducedMotion';

export interface GameCanvasProps {
  face: FaceAsset | null;
  role?: Role; // the role of the head shown
  showFinger?: boolean;
  confetti?: boolean; // whether a victory may throw confetti
  /** Replaces the drawn sky, floor and rings, behind a transparent canvas. */
  backdrop?: ReactNode;
  /** Connects the animator and shake to whatever drives them. Must be a stable function. */
  drive?: (animator: HeadAnimator, shake: Shake) => () => void;
}

function Unavailable() {
  return (
    <div role="alert" className="flex h-full flex-col items-center justify-center gap-2">
      <p>The 3D view stopped or is not available in this browser.</p>
      <button type="button" className="underline" onClick={() => window.location.reload()}>
        Reload
      </button>
    </div>
  );
}

class WebGlBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <Unavailable /> : this.props.children;
  }
}

export default function GameCanvas({
  face,
  role = 'ATTACKER',
  showFinger = true,
  confetti = true,
  backdrop,
  drive,
}: GameCanvasProps) {
  const reducedMotion = useReducedMotion();
  const [animator] = useState(() => createHeadAnimator());
  const [shake] = useState(createShake);
  const [lost, setLost] = useState(false);
  const maxPixelRatio = useQualityStore((s) => DEFAULT_QUALITY.maxPixelRatio[s.level]);
  const effects = useEffectsEnabled();

  useEffect(() => animator.setReducedMotion(reducedMotion), [animator, reducedMotion]);
  useEffect(() => drive?.(animator, shake), [animator, shake, drive]);

  if (lost) return <Unavailable />;
  return (
    <WebGlBoundary>
      {backdrop}
      <Canvas
        dpr={[1, maxPixelRatio]}
        camera={{ position: [0, 0.2, 6.8], fov: 40 }}
        style={{ background: backdrop ? 'transparent' : 'var(--grad-arena)' }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', () => {
            // Unmounting also releases the context, so only report a loss while still shown.
            if (gl.domElement.isConnected) setLost(true);
          });
        }}
      >
        <FitCamera />
        <Lights />
        <QualityMonitor />
        {!reducedMotion && effects && <CameraShake shake={shake} />}
        <Arena reducedMotion={reducedMotion} sparklesOnly={Boolean(backdrop)} sparkles={effects} />
        <HeadRig
          animator={animator}
          reducedMotion={reducedMotion}
          confetti={confetti}
          head={
            <>
              <Helmet role={role} />
              <FacePlate face={face} />
            </>
          }
          finger={showFinger && <PointerFinger />}
        />
      </Canvas>
    </WebGlBoundary>
  );
}
