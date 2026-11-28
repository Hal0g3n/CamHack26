import { useFrame } from '@react-three/fiber';
import { useRef, type ReactNode } from 'react';
import type { Group, Mesh, MeshBasicMaterial } from 'three';
import { themeColours } from './colours';
import type { HeadAnimator } from './headAnimator';

const FINGER_AT = [2.15, -0.55, 0.5] as const;
const STAR_COUNT = 5;
const CONFETTI_COUNT = 40;

/** Applies the animator's pose every frame through refs, with no React state. */
export function HeadRig({
  animator,
  head,
  finger,
}: {
  animator: HeadAnimator;
  head: ReactNode;
  finger: ReactNode;
}) {
  const headRef = useRef<Group>(null);
  const fingerRef = useRef<Group>(null);
  const flashRef = useRef<Mesh>(null);
  const starsRef = useRef<Group>(null);
  const sparkleRef = useRef<Group>(null);
  const confettiRef = useRef<Group>(null);
  const colour = themeColours();

  useFrame(({ clock }, delta) => {
    const pose = animator.update(delta * 1000);
    const t = clock.elapsedTime;
    const h = headRef.current;
    if (h) {
      h.position.set(pose.head.x, pose.head.y, pose.head.z);
      h.rotation.set(pose.head.rx, pose.head.ry, pose.head.rz);
      h.scale.set(pose.scale.x, pose.scale.y, pose.scale.z);
    }
    const f = fingerRef.current;
    if (f) {
      f.position.y = FINGER_AT[1] + pose.finger.y;
      f.rotation.set(pose.finger.rx, pose.finger.ry, 0);
    }
    const flash = flashRef.current;
    if (flash) {
      flash.visible = pose.flash > 0;
      (flash.material as MeshBasicMaterial).opacity = 0.35 * pose.flash;
    }
    if (starsRef.current) {
      starsRef.current.visible = pose.stars;
      starsRef.current.rotation.y = t * 3;
    }
    if (sparkleRef.current) {
      sparkleRef.current.visible = pose.sparkle;
      sparkleRef.current.rotation.z = t * 2;
    }
    const confetti = confettiRef.current;
    if (confetti) {
      confetti.visible = pose.confetti;
      if (pose.confetti) {
        confetti.children.forEach((piece, i) => {
          piece.position.y = 2.6 - ((t * 1.4 + i * 0.37) % 5);
          piece.rotation.set(t * 3 + i, t * 2, i);
        });
      }
    }
  });

  return (
    <>
      <group ref={headRef}>
        {head}
        <mesh ref={flashRef} visible={false} scale={1.45}>
          <sphereGeometry args={[1, 24, 16]} />
          <meshBasicMaterial color={colour.magenta} transparent depthWrite={false} />
        </mesh>
      </group>

      <group ref={fingerRef} position={[...FINGER_AT]}>
        {finger}
      </group>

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
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * 2 * Math.PI;
          return (
            <mesh key={i} position={[1.8 * Math.cos(a), 1.6 * Math.sin(a), 0]}>
              <octahedronGeometry args={[0.12]} />
              <meshBasicMaterial color={i % 2 ? colour.gold : colour.lime} />
            </mesh>
          );
        })}
      </group>

      <group ref={confettiRef} visible={false}>
        {Array.from({ length: CONFETTI_COUNT }, (_, i) => (
          <mesh key={i} position={[((i * 1.61) % 6) - 3, 0, ((i * 0.77) % 2) - 0.5]}>
            <planeGeometry args={[0.1, 0.16]} />
            <meshBasicMaterial
              color={[colour.gold, colour.lime, colour.tangerine, colour.cyan][i % 4]}
              side={2}
            />
          </mesh>
        ))}
      </group>
    </>
  );
}
