import { DEFAULT_TRACKING } from '../input/webcam/config';

/**
 * Calls `onFrame` once per new video frame with its capture time and the time the frame became
 * available (both performance.now() domain). Returns a stop function.
 */
export function startFrameLoop(
  video: HTMLVideoElement,
  onFrame: (captureTimeMs: number, availableMs: number) => void,
): () => void {
  const latency = DEFAULT_TRACKING.cameraLatencyMs;
  let stopped = false;
  let handle = 0;

  if ('requestVideoFrameCallback' in video) {
    const step: VideoFrameRequestCallback = (now, metadata) => {
      if (stopped) return;
      handle = video.requestVideoFrameCallback(step);
      onFrame(metadata.captureTime ?? metadata.presentationTime - latency, now);
    };
    handle = video.requestVideoFrameCallback(step);
    return () => {
      stopped = true;
      (video as HTMLVideoElement).cancelVideoFrameCallback(handle);
    };
  }

  const element = video as HTMLVideoElement;
  let lastVideoTime = -1;
  const step = (now: number) => {
    if (stopped) return;
    handle = requestAnimationFrame(step);
    if (element.currentTime === lastVideoTime || element.readyState < 2) return;
    lastVideoTime = element.currentTime;
    onFrame(now - latency, now);
  };
  handle = requestAnimationFrame(step);
  return () => {
    stopped = true;
    cancelAnimationFrame(handle);
  };
}
