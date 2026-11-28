import { useFrame } from '@react-three/fiber';
import { useState } from 'react';
import { createFrameMonitor, stepQualityDown } from './quality';

/** Watches the frame time of the canvas it is in. */
export function QualityMonitor() {
  const [monitor] = useState(() => createFrameMonitor());
  useFrame((_, delta) => {
    if (monitor(delta * 1000)) stepQualityDown();
  });
  return null;
}
