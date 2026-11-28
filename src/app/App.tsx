import { Canvas, useFrame } from '@react-three/fiber';
import { lazy, Suspense, useRef } from 'react';
import type { Mesh } from 'three';

const StylePage = import.meta.env.DEV ? lazy(() => import('../ui/dev/StylePage')) : null;

function SpinningCube() {
  const mesh = useRef<Mesh>(null);
  useFrame((_, delta) => {
    if (!mesh.current) return;
    mesh.current.rotation.x += delta * 0.6;
    mesh.current.rotation.y += delta;
  });
  return (
    <mesh ref={mesh}>
      <boxGeometry args={[2, 2, 2]} />
      <meshNormalMaterial />
    </mesh>
  );
}

export function App() {
  if (StylePage && new URLSearchParams(window.location.search).get('dev') === 'style') {
    return (
      <Suspense fallback={null}>
        <StylePage />
      </Suspense>
    );
  }

  return (
    <main className="flex h-dvh flex-col bg-cobalt text-white">
      <h1 className="p-4 text-center font-display text-5xl">Look Away!</h1>
      <div className="min-h-0 flex-1">
        <Canvas dpr={[1, 2]}>
          <SpinningCube />
        </Canvas>
      </div>
    </main>
  );
}
