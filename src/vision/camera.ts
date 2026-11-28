// One shared camera stream. Video never leaves the device.

export type CameraProblem =
  'insecure' | 'unsupported' | 'denied' | 'not-found' | 'in-use' | 'unknown';

export class CameraError extends Error {
  readonly problem: CameraProblem;
  constructor(problem: CameraProblem, cause?: unknown) {
    super(`Camera unavailable: ${problem}`, { cause });
    this.name = 'CameraError';
    this.problem = problem;
  }
}

const CONSTRAINTS = {
  width: { ideal: 640 },
  height: { ideal: 480 },
  frameRate: { ideal: 30 },
} as const;

let current: Promise<MediaStream> | null = null;

function toCameraError(error: unknown): CameraError {
  const name = error instanceof DOMException ? error.name : '';
  const problems: Record<string, CameraProblem> = {
    NotAllowedError: 'denied',
    SecurityError: 'denied',
    NotFoundError: 'not-found',
    OverconstrainedError: 'not-found',
    NotReadableError: 'in-use',
    AbortError: 'in-use',
  };
  return new CameraError(problems[name] ?? 'unknown', error);
}

async function request(deviceId?: string): Promise<MediaStream> {
  if (!window.isSecureContext) throw new CameraError('insecure');
  if (!navigator.mediaDevices?.getUserMedia) throw new CameraError('unsupported');
  try {
    return await navigator.mediaDevices.getUserMedia({
      video: {
        ...CONSTRAINTS,
        ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: 'user' } }),
      },
      audio: false,
    });
  } catch (error) {
    throw toCameraError(error);
  }
}

const stopTracks = (stream: MediaStream) => {
  for (const track of stream.getTracks()) track.stop();
};

/** Returns the shared stream, opening it if needed. */
export function openCamera(deviceId?: string): Promise<MediaStream> {
  if (!current) {
    const opening: Promise<MediaStream> = request(deviceId).then(
      (stream) => {
        // stopCamera() may have run while the permission prompt was open.
        if (current !== opening) {
          stopTracks(stream);
          throw new DOMException('Camera was closed', 'AbortError');
        }
        return stream;
      },
      (error: unknown) => {
        if (current === opening) current = null;
        throw error;
      },
    );
    current = opening;
  }
  return current;
}

export function stopCamera(): void {
  const closing = current;
  current = null;
  closing?.then(stopTracks, () => {});
}

export async function listCameras(): Promise<MediaDeviceInfo[]> {
  const devices = (await navigator.mediaDevices?.enumerateDevices()) ?? [];
  return devices.filter((d) => d.kind === 'videoinput' && d.deviceId);
}
