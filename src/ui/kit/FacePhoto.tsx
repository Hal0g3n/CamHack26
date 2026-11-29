import { useMemo } from 'react';
import { circularPhotoUrl } from '../../face/compose';
import type { FaceAsset } from '../../face/FaceSource';

/** The player's face as its circular image. */
export function FacePhoto({
  face,
  className = '',
  alt = 'Your face photo',
}: {
  face: FaceAsset;
  className?: string;
  alt?: string;
}) {
  const url = useMemo(() => circularPhotoUrl(face.opaque), [face]);
  return <img src={url} alt={alt} className={`rounded-full border-4 border-ink ${className}`} />;
}
