import { Environment, Lightformer } from '@react-three/drei';
import { themeColours } from './colours';

/** Bright key, cyan rim, soft fill and a small generated environment (no downloads). */
export function Lights() {
  const colour = themeColours();
  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight position={[3, 4, 5]} intensity={2} />
      <directionalLight position={[-4, 2, -3]} intensity={3} color={colour.cyan} />
      <Environment resolution={64} frames={1}>
        <Lightformer intensity={2} position={[0, 4, 3]} scale={[6, 2, 1]} />
        <Lightformer intensity={1} position={[-5, 0, 2]} scale={[2, 4, 1]} color={colour.cyan} />
      </Environment>
    </>
  );
}
