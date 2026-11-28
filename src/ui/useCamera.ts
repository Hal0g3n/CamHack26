import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CameraError,
  cameraSupportProblem,
  isCameraOpen,
  listCameras,
  openCamera,
  stopCamera,
} from '../vision/camera';
import { loadFaceLandmarker, type LoadedFaceLandmarker } from '../vision/faceLandmarker';
import type { CameraStatus } from './screens/CameraPermissionScreen';

export type CameraState =
  CameraStatus | { step: 'live'; stream: MediaStream; loaded: LoadedFaceLandmarker };

/**
 * Opens the camera and loads face tracking on request, or at once if the camera is already open.
 * The stream is shared and outlives the screen: the app shell closes it.
 */
export function useCamera() {
  // A page that can never use the camera says so before asking for it.
  const [state, setState] = useState<CameraState>(() => {
    const problem = cameraSupportProblem();
    return problem ? { step: 'camera-failed', problem } : { step: 'explain' };
  });
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const attempt = useRef(0);

  const start = useCallback(async (deviceId?: string) => {
    const mine = ++attempt.current;
    const stale = () => attempt.current !== mine;
    if (deviceId) stopCamera(); // switching cameras
    setState({ step: 'loading', message: 'Waiting for the camera…' });
    let stream: MediaStream;
    try {
      stream = await openCamera(deviceId);
    } catch (error) {
      if (stale()) return;
      const problem = error instanceof CameraError ? error.problem : 'unknown';
      const found = await listCameras().catch(() => []);
      if (stale()) return;
      setCameras(found);
      setState({ step: 'camera-failed', problem });
      return;
    }
    if (stale()) return;
    stream.getVideoTracks()[0]?.addEventListener('ended', () => {
      if (stale()) return;
      stopCamera();
      void listCameras().then(setCameras);
      setState({ step: 'camera-failed', problem: 'unplugged' });
    });
    setState({ step: 'loading', message: 'Loading face tracking…' });
    try {
      const loaded = await loadFaceLandmarker();
      if (!stale()) setState({ step: 'live', stream, loaded });
    } catch (error) {
      console.error('Face tracking failed to load', error);
      if (stale()) return;
      stopCamera();
      setState({ step: 'model-failed' });
    }
  }, []);

  /** Makes any attempt still in progress give up. */
  const cancel = useCallback(() => {
    attempt.current++;
  }, []);

  useEffect(() => {
    let live = true;
    if (isCameraOpen()) {
      queueMicrotask(() => {
        if (live) void start();
      });
    }
    return () => {
      live = false;
      cancel();
    };
  }, [start, cancel]);

  return { state, cameras, start };
}
