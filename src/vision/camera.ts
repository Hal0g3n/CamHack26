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
/** The camera the player picked, reused when the stream is reopened. */
let chosen: string | undefined;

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

/** Why this page cannot use the camera and face tracking at all, known without asking. */
export function cameraSupportProblem(): 'insecure' | 'unsupported' | null {
  if (!window.isSecureContext) return 'insecure';
  if (!navigator.mediaDevices?.getUserMedia || typeof WebAssembly !== 'object') {
    return 'unsupported';
  }
  return null;
}

async function request(deviceId?: string): Promise<MediaStream> {
  const unsupported = cameraSupportProblem();
  if (unsupported) throw new CameraError(unsupported);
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

/** Opens `deviceId`, or else the chosen camera, falling back to the default if it is gone. */
async function requestPreferred(deviceId?: string): Promise<MediaStream> {
  if (deviceId) {
    const stream = await request(deviceId);
    chosen = deviceId;
    return stream;
  }
  try {
    return await request(chosen);
  } catch (error) {
    if (!chosen || !(error instanceof CameraError) || error.problem !== 'not-found') throw error;
    chosen = undefined;
    return request();
  }
}

const stopTracks = (stream: MediaStream) => {
  for (const track of stream.getTracks()) track.stop();
};

/** Returns the shared stream, opening it if needed. */
export function openCamera(deviceId?: string): Promise<MediaStream> {
  if (!current) {
    const opening: Promise<MediaStream> = requestPreferred(deviceId).then(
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

/** Whether the shared stream is open or opening. */
export function isCameraOpen(): boolean {
  return current !== null;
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
