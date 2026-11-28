// Particles: dizzy stars, dodge sparkle and victory confetti.
import { useFrame } from '@react-three/fiber';
import { useRef, type RefObject } from 'react';
import type { Group } from 'three';
import { themeColours } from './colours';
import type { HeadPose } from './headAnimator';
import { useEffectsEnabled } from './quality';

const STAR_COUNT = 5;
const SPARKLE_COUNT = 8;
const CONFETTI_COUNT = 40;

/** Shows what the animator's latest pose asks for, every frame, through refs. */
export function Effects({
  pose,
  reducedMotion,
  confetti: allowConfetti,
}: {
  pose: RefObject<HeadPose | null>;
  reducedMotion: boolean;
  confetti: boolean;
}) {
  const starsRef = useRef<Group>(null);
  const sparkleRef = useRef<Group>(null);
  const confettiRef = useRef<Group>(null);
  const colour = themeColours();
  // On slow devices only the dizzy stars stay: they show a state.
  const extras = useEffectsEnabled();

  useFrame(({ clock }) => {
    const p = pose.current;
    if (!p) return;
    const t = reducedMotion ? 0 : clock.elapsedTime; // stars and sparkles do not spin
    if (starsRef.current) {
      starsRef.current.visible = p.stars;
      starsRef.current.rotation.y = t * 3;
    }
    if (sparkleRef.current) {
      sparkleRef.current.visible = extras && p.sparkle;
      sparkleRef.current.rotation.z = t * 2;
    }
    const confetti = confettiRef.current;
    if (confetti) {
      confetti.visible = extras && allowConfetti && !reducedMotion && p.confetti;
      if (confetti.visible) {
        confetti.children.forEach((piece, i) => {
          piece.position.y = 2.6 - ((t * 1.4 + i * 0.37) % 5);
          piece.rotation.set(t * 3 + i, t * 2, i);
        });
      }
    }
  });

  return (
    <>
      <group ref={starsRef} visible={false} position-y={1.85}>
        {Array.from({ length: STAR_COUNT }, (_, i) => {
          const a = (i / STAR_COUNT) * 2 * Math.PI;
          return (
            <mesh key={i} position={[Math.cos(a), 0, Math.sin(a)]}>
              <octahedronGeometry args={[0.15]} />
              <meshBasicMaterial color={colour.gold} />
            </mesh>
          );
        })}
      </group>

      <group ref={sparkleRef} visible={false} position-z={1}>
        {Array.from({ length: SPARKLE_COUNT }, (_, i) => {
          const a = (i / SPARKLE_COUNT) * 2 * Math.PI;
          return (
            <mesh
              key={i}
              position={[1.8 * Math.cos(a), 1.6 * Math.sin(a), 0]}
              scale={i % 2 ? 1 : 0.6}
            >
              <octahedronGeometry args={[0.15]} />
              <meshBasicMaterial color={colour.gold} />
            </mesh>
          );
        })}
      </group>

      <group ref={confettiRef} visible={false}>
        {Array.from({ length: CONFETTI_COUNT }, (_, i) => (
          <mesh key={i} position={[((i * 1.61) % 6) - 3, 0, ((i * 0.77) % 2) - 0.5]}>
            <planeGeometry args={[0.1, 0.16]} />
            <meshBasicMaterial color={i % 3 ? colour.gold : colour.white} side={2} />
          </mesh>
        ))}
      </group>
    </>
  );
}
