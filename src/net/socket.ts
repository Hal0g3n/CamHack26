// The PeerJS wrapper (docs/MULTIPLAYER.md §3). Nothing else imports `peerjs`.
import { Peer, type DataConnection, type PeerError } from 'peerjs';
import { performanceClock, timeoutScheduler } from '../match/clock';
import { DEFAULT_NET } from '../protocol/config';
import type { ClientBody, Link, ServerMsg } from '../protocol/messages';
import { parseServerMsg } from '../protocol/schemas';
import { createLinkEvents, watchSilence } from './link';

/** Time for queued messages to leave before a connection is torn down. */
const FLUSH_MS = 1000;
const RECONNECT_MS = 2000;

export type ConnectProblem =
  'ROOM_NOT_FOUND' | 'NO_BROKER' | 'NO_ROUTE' | 'UNSUPPORTED' | 'NO_FREE_CODE';

export class ConnectError extends Error {
  readonly problem: ConnectProblem;
  constructor(problem: ConnectProblem) {
    super(problem);
    this.problem = problem;
  }
}

/** Lets the dev delay wrapper sit between the network and the game. */
export type WrapLink = (link: Link) => Link;

/** The player's end of a room: checked referee messages in, messages out. */
export interface RoomSocket {
  send(msg: ClientBody): void;
  sendBinary(bytes: ArrayBuffer): void;
  onMessage(cb: (msg: ServerMsg) => void): () => void;
  onBinary(cb: (bytes: ArrayBuffer) => void): () => void;
  /** The connection ended, or sent too much invalid input. */
  onClose(cb: () => void): () => void;
  close(): void;
}

export function createRoomSocket(link: Link): RoomSocket {
  const messages = new Set<(msg: ServerMsg) => void>();
  const binaries = new Set<(bytes: ArrayBuffer) => void>();
  const closes = new Set<() => void>();
  let invalid = 0;
  let ended = false;

  const lost = () => {
    if (ended) return;
    ended = true;
    for (const cb of [...closes]) cb();
  };
  link.onClose(lost);
  link.onFrame((frame) => {
    if (ended) return;
    if (typeof frame !== 'string') {
      for (const cb of [...binaries]) cb(frame);
      return;
    }
    const parsed = parseServerMsg(frame);
    if (parsed.ok) {
      for (const cb of [...messages]) cb(parsed.msg);
      return;
    }
    console.warn('Invalid message from the host:', parsed.error);
    invalid += 1;
    if (invalid >= DEFAULT_NET.maxInvalidMessages) {
      link.close();
      lost();
    }
  });

  const subscribe = <T>(set: Set<T>, cb: T) => {
    set.add(cb);
    return () => void set.delete(cb);
  };
  return {
    send(msg) {
      if (!ended) link.send(JSON.stringify({ v: 1, ...msg }));
    },
    sendBinary(bytes) {
      if (!ended) link.send(bytes);
    },
    onMessage: (cb) => subscribe(messages, cb),
    onBinary: (cb) => subscribe(binaries, cb),
    onClose: (cb) => subscribe(closes, cb),
    close() {
      ended = true;
      link.close();
    },
  };
}

/** An open PeerJS data connection as a link. `release` runs once this end is done with it. */
function peerLink(connection: DataConnection, release: () => void = () => {}): Link {
  const events = createLinkEvents();
  connection.on('data', (data) => {
    if (typeof data === 'string' || data instanceof ArrayBuffer) events.frame(data);
    else if (ArrayBuffer.isView(data)) {
      events.frame(new Uint8Array(data.buffer, data.byteOffset, data.byteLength).slice().buffer);
    } else events.frame(''); // fails to parse, so it counts as invalid
  });
  connection.on('close', () => {
    events.close();
    release();
  });
  connection.on('error', (error) => console.warn('Connection error', error));
  return {
    send(frame) {
      if (!events.ended && connection.open) void connection.send(frame);
    },
    onFrame: events.onFrame,
    onClose: events.onClose,
    close() {
      events.end();
      // `flush` closes after the queued messages; the timer covers a peer that has gone.
      if (connection.open) connection.close({ flush: true });
      setTimeout(() => {
        connection.close();
        release();
      }, FLUSH_MS);
    },
  };
}

function problemFor(error: PeerError<string>): ConnectProblem {
  if (error.type === 'peer-unavailable') return 'ROOM_NOT_FOUND';
  if (error.type === 'browser-incompatible') return 'UNSUPPORTED';
  if (error.type === 'webrtc' || error.type === 'negotiation-failed') return 'NO_ROUTE';
  return 'NO_BROKER';
}

/** A link to the other browser, which ends if that side goes silent. */
const remoteLink = (connection: DataConnection, release?: () => void): Link =>
  watchSilence(
    peerLink(connection, release),
    { clock: performanceClock, scheduler: timeoutScheduler },
    DEFAULT_NET.silenceTimeoutMs,
  );

/** Registers with the broker, under `id` if given. */
function openPeer(id?: string): Promise<Peer> {
  return new Promise((resolve, reject) => {
    const peer = id ? new Peer(id) : new Peer();
    const fail = (error: Error) => {
      clearTimeout(timer);
      peer.destroy();
      reject(error);
    };
    const timer = setTimeout(() => fail(new ConnectError('NO_BROKER')), DEFAULT_NET.joinTimeoutMs);
    const onError = (error: PeerError<string>) =>
      fail(error.type === 'unavailable-id' ? error : new ConnectError(problemFor(error)));
    peer.once('error', onError);
    peer.once('open', () => {
      clearTimeout(timer);
      peer.off('error', onError);
      resolve(peer);
    });
  });
}

function randomCode(): string {
  const { roomCodeAlphabet: alphabet, roomCodeLength } = DEFAULT_NET;
  return [...crypto.getRandomValues(new Uint32Array(roomCodeLength))]
    .map((n) => alphabet[n % alphabet.length])
    .join('');
}

/** Opens a room under a new code. `onGuest` gets a link for each connection. */
export async function hostRoom({
  onGuest,
  wrapLink = (link) => link,
  prefix = DEFAULT_NET.peerIdPrefix,
}: {
  onGuest: (link: Link) => void;
  wrapLink?: WrapLink;
  /** Battle royale rooms use their own prefix, so Duel and battle codes never meet. */
  prefix?: string;
}): Promise<{ code: string; close(): void }> {
  let peer: Peer | null = null;
  let code = '';
  for (let attempt = 0; attempt < DEFAULT_NET.roomCodeTries && !peer; attempt++) {
    code = randomCode();
    try {
      peer = await openPeer(prefix + code);
    } catch (error) {
      if (error instanceof ConnectError) throw error;
      // The code is taken: try another.
    }
  }
  if (!peer) throw new ConnectError('NO_FREE_CODE');
  const room = peer;

  let closed = false;
  room.on('connection', (connection) => {
    connection.once('open', () => {
      if (closed) connection.close();
      else onGuest(wrapLink(remoteLink(connection)));
    });
  });
  // Without the broker no new guest can join. An open match is not affected.
  room.on('disconnected', () => {
    setTimeout(() => {
      if (!closed && !room.destroyed && room.disconnected) room.reconnect();
    }, RECONNECT_MS);
  });
  room.on('error', (error) => console.warn('Room error', error.type));

  return {
    code,
    close() {
      if (closed) return;
      closed = true;
      setTimeout(() => room.destroy(), FLUSH_MS);
    },
  };
}

/** Joins the room with this code. */
export async function connectRoom(
  code: string,
  { wrapLink = (link) => link }: { wrapLink?: WrapLink } = {},
): Promise<RoomSocket> {
  return createRoomSocket(await connectLink(code, { wrapLink }));
}

/** Joins the room with this code and returns the raw link (battle royale has its own messages). */
export async function connectLink(
  code: string,
  { wrapLink = (link) => link, prefix = DEFAULT_NET.peerIdPrefix }: { wrapLink?: WrapLink; prefix?: string } = {},
): Promise<Link> {
  const peer = await openPeer();
  const connection = await new Promise<DataConnection>((resolve, reject) => {
    const fail = (problem: ConnectProblem) => {
      clearTimeout(timer);
      peer.destroy();
      reject(new ConnectError(problem));
    };
    // The room answered the broker, but no route between the two browsers opened in time.
    const timer = setTimeout(() => fail('NO_ROUTE'), DEFAULT_NET.joinTimeoutMs);
    peer.once('error', (error) => fail(problemFor(error)));
    const opening = peer.connect(prefix + code, { reliable: true });
    opening.once('open', () => {
      clearTimeout(timer);
      resolve(opening);
    });
  });
  peer.removeAllListeners('error');
  peer.on('error', (error) => console.warn('Connection error', error.type));
  return wrapLink(remoteLink(connection, () => peer.destroy()));
}
