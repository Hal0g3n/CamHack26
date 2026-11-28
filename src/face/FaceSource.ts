/** A captured face in the canonical layout (ARCHITECTURE §5.5). */
export interface FaceAsset {
  /** Opaque: everything outside the oval is flat skin colour. The only canvas that may be sent. */
  readonly opaque: HTMLCanvasElement;
  /** Feathered oval in alpha; becomes the helmet texture. */
  readonly texture: HTMLCanvasElement;
  /** Face oval as an ordered loop in 0–1 canvas coordinates. */
  readonly oval: readonly (readonly [number, number])[];
  /** CSS colour of the backing behind the plate. */
  readonly skinColour: string;
  dispose(): void;
}

export interface FaceSource {
  capture(): Promise<FaceAsset>;
}
