import { CylinderGeometry, SphereGeometry, TorusGeometry, ConeGeometry } from 'three';
import type { Role } from '../engine';
import { themeColours } from './colours';
import { Outlined } from './Outlined';
import { useDisposable } from './useDisposable';

const RADIUS = 1.3;
const OPENING = 0.88; // polar angle of the front opening, radians
const STRETCH_Y = 1.08;

function createGeometries() {
  const shell = new SphereGeometry(RADIUS, 48, 32, 0, 2 * Math.PI, OPENING, Math.PI - OPENING);
  shell.rotateX(Math.PI / 2); // the hole faces +Z
  shell.scale(1, STRETCH_Y, 1);
  const rim = new TorusGeometry(RADIUS * Math.sin(OPENING), 0.08, 12, 64);
  rim.scale(1, STRETCH_Y, 1);
  const ear = new CylinderGeometry(0.38, 0.38, 0.3, 24);
  ear.rotateZ(Math.PI / 2);
  return {
    shell,
    rim,
    ear,
    stalk: new CylinderGeometry(0.04, 0.04, 0.45, 8),
    bobble: new SphereGeometry(0.14, 16, 12),
    // Crest icons: a point for the Attacker, a shield for the Defender.
    arrow: new ConeGeometry(0.17, 0.36, 4),
    shield: new CylinderGeometry(0.22, 0.12, 0.12, 6).rotateX(Math.PI / 2),
  };
}

function Gloss({ color }: { color: string }) {
  return (
    <meshPhysicalMaterial color={color} roughness={0.3} clearcoat={1} clearcoatRoughness={0.1} />
  );
}

/** The toy helmet around the face plate. The accent and crest follow the role. */
export function Helmet({ role }: { role: Role }) {
  const g = useDisposable(createGeometries, []);
  const colour = themeColours();
  const accent = role === 'ATTACKER' ? colour.tangerine : colour.lime;
  const crestZ = RADIUS * Math.cos(OPENING);
  const rimY = RADIUS * Math.sin(OPENING) * STRETCH_Y;
  return (
    <group>
      <Outlined geometry={g.shell} grow={1.035}>
        <Gloss color={colour.sky} />
      </Outlined>
      <mesh geometry={g.rim} position-z={crestZ}>
        <Gloss color={accent} />
      </mesh>
      {[-1, 1].map((side) => (
        <Outlined key={side} geometry={g.ear} position-x={side * (RADIUS + 0.05)} grow={1.08}>
          <Gloss color={accent} />
        </Outlined>
      ))}
      <group position-y={RADIUS * STRETCH_Y + 0.2}>
        <mesh geometry={g.stalk}>
          <meshStandardMaterial color={colour.white} />
        </mesh>
        <Outlined geometry={g.bobble} position-y={0.28} grow={1.18}>
          <Gloss color={accent} />
        </Outlined>
      </group>
      <Outlined
        geometry={role === 'ATTACKER' ? g.arrow : g.shield}
        position={[0, rimY + 0.12, crestZ + 0.12]}
        grow={1.15}
      >
        <Gloss color={colour.gold} />
      </Outlined>
    </group>
  );
}
