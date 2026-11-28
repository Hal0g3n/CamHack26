// An original cartoon glove built from primitives. At rest it points at the viewer (+Z).
import { CapsuleGeometry, CylinderGeometry, SphereGeometry } from 'three';
import { themeColours } from './colours';
import { Outlined } from './Outlined';
import { useDisposable } from './useDisposable';

function createGeometries() {
  return {
    ball: new SphereGeometry(1, 24, 16),
    index: new CapsuleGeometry(0.13, 0.55, 6, 16).rotateX(Math.PI / 2),
    thumb: new CapsuleGeometry(0.11, 0.22, 6, 12).rotateX(Math.PI / 2),
    cuff: new CylinderGeometry(0.3, 0.34, 0.24, 24).rotateX(Math.PI / 2),
  };
}

export function PointerFinger() {
  const g = useDisposable(createGeometries, []);
  const colour = themeColours();
  const white = <meshStandardMaterial color={colour.white} roughness={0.5} />;
  return (
    <group>
      <Outlined geometry={g.ball} scale={[0.33, 0.3, 0.34]} grow={1.1}>
        {white}
      </Outlined>
      <Outlined geometry={g.index} position={[0, 0.16, 0.55]} grow={1.14}>
        {white}
      </Outlined>
      {[0, -0.19].map((y, i) => (
        <Outlined
          key={i}
          geometry={g.ball}
          position={[0.04, y - 0.02, 0.27]}
          scale={0.13}
          grow={1.18}
        >
          {white}
        </Outlined>
      ))}
      <Outlined geometry={g.thumb} position={[-0.27, 0.07, 0.18]} rotation-y={0.35} grow={1.15}>
        {white}
      </Outlined>
      <Outlined geometry={g.cuff} position-z={-0.38} grow={1.1}>
        <meshStandardMaterial color={colour.tangerine} />
      </Outlined>
    </group>
  );
}
