// Glossy floor disc, floating rings and sparkles. The gradient sky is CSS behind the canvas.
import { Sparkles } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group } from 'three';
import { themeColours } from './colours';

const RINGS = [
  { at: [-3.4, 1.2, -2.5], size: 0.6 },
  { at: [3.6, 1.6, -3], size: 0.8 },
  { at: [2.8, -0.9, -2], size: 0.35 },
] as const;

export function Arena({
  reducedMotion,
  sparklesOnly,
  sparkles,
}: {
  reducedMotion: boolean;
  sparklesOnly: boolean; // over the AR backdrop: no floor or rings
  sparkles: boolean; // off on slow devices
}) {
  const rings = useRef<Group>(null);
  const colour = themeColours();
  useFrame((_, delta) => {
    if (reducedMotion) return;
    for (const ring of rings.current?.children ?? []) {
      ring.rotation.x += delta * 0.3;
      ring.rotation.y += delta * 0.5;
    }
  });
  return (
    <group>
      <mesh visible={!sparklesOnly} position-y={-2.1} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[3, 64]} />
        <meshStandardMaterial color={colour.cyan} roughness={0.15} metalness={0.3} />
      </mesh>
      <group ref={rings} visible={!sparklesOnly}>
        {RINGS.map(({ at, size }, i) => (
          <mesh key={i} position={[...at]} rotation={[0.8, 0.4 * i, 0]}>
            <torusGeometry args={[size, size * 0.16, 12, 40]} />
            <meshStandardMaterial color={colour.gold} roughness={0.3} />
          </mesh>
        ))}
      </group>
      {sparkles && (
        <Sparkles
          count={30}
          scale={[8, 4, 3]}
          size={3}
          speed={reducedMotion ? 0 : 0.4}
          color={colour.white}
        />
      )}
    </group>
  );
}
