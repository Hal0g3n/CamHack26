import { useThree } from '@react-three/fiber';
import { useLayoutEffect } from 'react';
import { PerspectiveCamera } from 'three';

const NEAREST_Z = 6.8;
// Half the width that must stay in view: the finger reaches this far when it points right.
const HALF_WIDTH = 3.15;

/** Pulls the camera back in a narrow view, so the finger is never cut off. */
export function FitCamera() {
  const get = useThree((s) => s.get);
  const aspect = useThree((s) => s.size.width / s.size.height);
  useLayoutEffect(() => {
    const { camera } = get();
    if (!(camera instanceof PerspectiveCamera) || !(aspect > 0)) return;
    const halfAngle = (camera.fov * Math.PI) / 360;
    camera.position.z = Math.max(NEAREST_Z, HALF_WIDTH / (Math.tan(halfAngle) * aspect));
  }, [get, aspect]);
  return null;
}
