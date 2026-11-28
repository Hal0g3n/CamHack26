import type { ThreeElements } from '@react-three/fiber';
import type { ReactNode } from 'react';
import { BackSide, type BufferGeometry } from 'three';
import { themeColours } from './colours';

/** A mesh with an inverted-hull Ink outline. `children` is the surface material. */
export function Outlined({
  geometry,
  children,
  grow = 1.05,
  ...props
}: Omit<ThreeElements['group'], 'children'> & {
  geometry: BufferGeometry;
  children: ReactNode;
  grow?: number;
}) {
  return (
    <group {...props}>
      <mesh geometry={geometry}>{children}</mesh>
      <mesh geometry={geometry} scale={grow}>
        <meshBasicMaterial color={themeColours().ink} side={BackSide} />
      </mesh>
    </group>
  );
}
