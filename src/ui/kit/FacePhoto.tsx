import { useMemo } from 'react';
import { circularPhotoUrl } from '../../face/compose';
import type { FaceAsset } from '../../face/FaceSource';

/** The player's face as its circular image. */
export function FacePhoto({ face, className = '' }: { face: FaceAsset; className?: string }) {
  const url = useMemo(() => circularPhotoUrl(face.opaque), [face]);
  return <img src={url} alt="Your face photo" className={`rounded-full border-4 border-ink ${className}`} />;
}
