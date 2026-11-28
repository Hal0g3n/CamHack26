import type { Frame, Link } from '../protocol/messages';

/** The listeners of one link end. `close` fires at most once. */
export function createLinkEvents() {
  const frames = new Set<(frame: Frame) => void>();
  const closes = new Set<() => void>();
  let ended = false;
  return {
    get ended() {
      return ended;
    },
    onFrame(cb: (frame: Frame) => void) {
      frames.add(cb);
      return () => void frames.delete(cb);
    },
    onClose(cb: () => void) {
      closes.add(cb);
      return () => void closes.delete(cb);
    },
    frame(frame: Frame) {
      if (ended) return;
      for (const cb of [...frames]) cb(frame);
    },
    /** The other end closed or went silent. */
    close() {
      if (ended) return;
      ended = true;
      for (const cb of [...closes]) cb();
    },
    /** This end closed: nothing more is reported. */
    end() {
      ended = true;
    },
  };
}

/** Two joined ends in one page. Delivery is asynchronous and in order. */
export function createLoopback(): [Link, Link] {
  const events = [createLinkEvents(), createLinkEvents()] as const;
  const end = (mine: 0 | 1): Link => {
    const here = events[mine];
    const there = events[mine === 0 ? 1 : 0];
    return {
      send(frame) {
        if (!here.ended) queueMicrotask(() => there.frame(frame));
      },
      onFrame: here.onFrame,
      onClose: here.onClose,
      close() {
        if (here.ended) return;
        here.end();
        queueMicrotask(() => there.close());
      },
    };
  };
  return [end(0), end(1)];
}
