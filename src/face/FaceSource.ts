/** A captured face in the canonical layout (ARCHITECTURE §5.5). */
export interface FaceAsset {
  /** The face with hair and some background. The helmet texture, and the only canvas sent. */
  readonly opaque: HTMLCanvasElement;
  /** CSS colour of the face's mean skin tone. */
  readonly skinColour: string;
  dispose(): void;
}

export interface FaceSource {
  capture(): Promise<FaceAsset>;
}
