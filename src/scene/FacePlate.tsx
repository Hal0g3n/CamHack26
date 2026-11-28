import { BufferAttribute, BufferGeometry, CanvasTexture, SRGBColorSpace } from 'three';
import type { FaceAsset } from '../face/FaceSource';
import { themeColours } from './colours';
import { useDisposable } from './useDisposable';

// Plate half-width, half-height, edge depth and bulge, in head units.
const HALF_W = 0.96;
const HALF_H = 1.05;
const EDGE_Z = 0.74;
const BULGE = 0.48;
const CURVE = 0.9; // below 1 keeps the slope finite at the edge
const RINGS = 24;
const SEGMENTS = 64;

/** An ellipsoid cap with front-planar UVs, computed once. */
function createPlateGeometry(): BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const edge = Math.sqrt(1 - CURVE * CURVE);
  for (let ring = 0; ring <= RINGS; ring++) {
    const r = ring / RINGS;
    const z = EDGE_Z + (BULGE * (Math.sqrt(1 - (CURVE * r) ** 2) - edge)) / (1 - edge);
    for (let s = 0; s <= SEGMENTS; s++) {
      const a = (s / SEGMENTS) * 2 * Math.PI;
      const x = r * Math.cos(a) * HALF_W;
      const y = r * Math.sin(a) * HALF_H;
      positions.push(x, y, z);
      uvs.push((x + HALF_W) / (2 * HALF_W), (y + HALF_H) / (2 * HALF_H));
    }
  }
  const row = SEGMENTS + 1;
  for (let ring = 0; ring < RINGS; ring++) {
    for (let s = 0; s < SEGMENTS; s++) {
      const i = ring * row + s;
      indices.push(i, i + row, i + row + 1, i, i + row + 1, i + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  return geometry;
}

function Textured({ face, geometry }: { face: FaceAsset; geometry: BufferGeometry }) {
  const { texture } = useDisposable(() => {
    // Not mirrored. CanvasTexture defaults to mipmaps and clamp-to-edge.
    const texture = new CanvasTexture(face.texture);
    texture.colorSpace = SRGBColorSpace;
    return { texture };
  }, [face]);
  return (
    <mesh geometry={geometry} position-z={0.004} renderOrder={1}>
      {/* Unlit, so skin tones stay true. */}
      <meshBasicMaterial key={texture.uuid} map={texture} transparent toneMapped={false} />
    </mesh>
  );
}

export function FacePlate({ face }: { face: FaceAsset | null }) {
  const { geometry } = useDisposable(() => ({ geometry: createPlateGeometry() }), []);
  return (
    <group>
      <mesh geometry={geometry}>
        <meshBasicMaterial color={face?.skinColour ?? themeColours().cobalt} toneMapped={false} />
      </mesh>
      {face && <Textured face={face} geometry={geometry} />}
    </group>
  );
}
