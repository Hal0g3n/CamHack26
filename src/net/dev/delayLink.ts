// Dev only (ARCHITECTURE §7.6). The marker must stay a load-time side effect.
import type { Frame, Link } from '../../protocol/messages';
import { createLinkEvents } from '../link';

console.info('__LOOKAWAY_DEV_ONLY__ delayLink');

export interface Delay {
  delayMs: number;
  jitterMs: number;
}

/** Runs each job after the delay and jitter, never ahead of an earlier one. */
function delayedQueue({ delayMs, jitterMs }: Delay) {
  const jobs: { atMs: number; run: () => void }[] = [];
  let lastAtMs = 0;
  let armed = false;
  const arm = () => {
    const next = jobs[0];
    if (armed || !next) return;
    armed = true;
    setTimeout(
      () => {
        armed = false;
        while (jobs[0] && jobs[0].atMs <= performance.now()) jobs.shift()!.run();
        arm();
      },
      Math.max(0, next.atMs - performance.now()),
    );
  };
  return (run: () => void) => {
    lastAtMs = Math.max(lastAtMs, performance.now() + delayMs + Math.random() * jitterMs);
    jobs.push({ atMs: lastAtMs, run });
    arm();
  };
}

/** Delays a link in both directions. Browser network throttling does not delay WebRTC data. */
export function delayLink(link: Link, delay: Delay): Link {
  const events = createLinkEvents();
  const outgoing = delayedQueue(delay);
  const incoming = delayedQueue(delay);
  link.onFrame((frame: Frame) => incoming(() => events.frame(frame)));
  link.onClose(() => incoming(() => events.close()));
  return {
    send: (frame) => outgoing(() => link.send(frame)),
    onFrame: events.onFrame,
    onClose: events.onClose,
    close() {
      events.end();
      outgoing(() => link.close());
    },
  };
}
