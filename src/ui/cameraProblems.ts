import type { InputFault } from '../input/DirectionInputProvider';

/** Plain words for why the camera or head tracking is not working. */
export const FAULT_TEXT: Record<InputFault, { title: string; help: string }> = {
  insecure: {
    title: 'This page is not secure',
    help: 'Browsers only allow the camera over HTTPS or on localhost.',
  },
  unsupported: {
    title: 'This browser cannot run the camera game',
    help: 'Try a current version of Chrome or Edge.',
  },
  denied: {
    title: 'Camera access is blocked',
    help: 'Click the camera or lock icon in the address bar, allow the camera, then retry. If it was only dismissed, retry and choose Allow. Your system privacy settings can block it too.',
  },
  'not-found': { title: 'No camera found', help: 'Connect a camera, then retry.' },
  'in-use': {
    title: 'The camera is busy',
    help: 'Close other apps or tabs that use it, or pick another camera.',
  },
  unplugged: {
    title: 'The camera was disconnected',
    help: 'Reconnect it, or pick another camera.',
  },
  unknown: { title: 'The camera did not start', help: 'Retry, or pick another camera.' },
  model: {
    title: 'Face tracking did not load',
    help: 'Check your connection, then retry. If it fails again, reload the page.',
  },
  tracking: { title: 'Head tracking stopped', help: 'Retry. If it fails again, reload the page.' },
};
