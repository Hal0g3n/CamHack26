import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useState } from 'react';
import type { Shake } from './shake';

/** Moves the camera around its resting place. Leave it out for reduced motion. */
export function CameraShake({ shake }: { shake: Shake }) {
  const camera = useThree((s) => s.camera);
  const [rest] = useState(() => ({ x: camera.position.x, y: camera.position.y }));
  // It can be removed during a shake, so put the camera back.
  useEffect(
    () => () => {
      camera.position.x = rest.x;
      camera.position.y = rest.y;
    },
    [camera, rest],
  );
  useFrame(({ camera }, delta) => {
    const offset = shake.update(delta * 1000);
    camera.position.x = rest.x + offset.x;
    camera.position.y = rest.y + offset.y;
  });
  return null;
}
