import { useFrame } from '@react-three/fiber';
import { useRef, type ReactNode } from 'react';
import type { Group, Mesh, MeshBasicMaterial } from 'three';
import { themeColours } from './colours';
import { Effects } from './Effects';
import type { HeadAnimator, HeadPose } from './headAnimator';

const FINGER_AT = [2.15, -0.55, 0.5] as const;

/** Applies the animator's pose every frame through refs, with no React state. */
export function HeadRig({
  animator,
  head,
  finger,
  reducedMotion,
  confetti,
}: {
  animator: HeadAnimator;
  head: ReactNode;
  finger: ReactNode;
  reducedMotion: boolean;
  confetti: boolean;
}) {
  const poseRef = useRef<HeadPose>(null);
  const headRef = useRef<Group>(null);
  const fingerRef = useRef<Group>(null);
  const flashRef = useRef<Mesh>(null);
  const colour = themeColours();

  useFrame((_, delta) => {
    const pose = animator.update(delta * 1000);
    poseRef.current = pose;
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

      <Effects pose={poseRef} reducedMotion={reducedMotion} confetti={confetti} />
    </>
  );
}
