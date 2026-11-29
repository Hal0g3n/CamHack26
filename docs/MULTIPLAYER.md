# Multiplayer

Online 1v1 (Versus mode, shown as **1v1 Duel**) between two browsers using a room code, and battle royale for up to 6 (§11). Rules: [GAME_DESIGN.md](GAME_DESIGN.md).
Client interfaces and engine types: [ARCHITECTURE.md](ARCHITECTURE.md#7-interfaces). All numbers
here live in `NetConfig` (§10).

## 1. Decision

**Peer-to-peer with PeerJS** (chosen by the project owner on 2026-11-28, replacing an earlier plan
for a Cloudflare Worker referee). There is no server of ours. The client stays on GitHub Pages, and
the **host's browser referees** with the shared engine.

- PeerJS's free public broker introduces the two browsers. Match data then goes over a WebRTC data
  channel, directly or through a TURN relay.
- **The host is trusted.** The normal game never shows the host the guest's reading early, but a
  modified host could cheat. There is no commit–reveal. This is accepted for casual play with people
  you know.
- **There is no reconnect.** A dropped connection ends the match (§8).

**Checked in task 5.0** (PeerJS 1.5.5: its documentation and installed source):

- The built-in ICE servers are Google's STUN server and PeerJS's own TURN relays
  (`eu-0` and `us-0.turn.peerjs.com:3478`). The documentation lists only STUN; the source has both.
  The game uses these defaults.
- The documentation promises no uptime or limits for the public broker or relays. Some campus or
  work networks may still block a connection. **Test on the network you will use.**
- The default `binary` serialisation splits messages over 16,300 bytes into chunks, so the face fits.
  `json` serialisation does not, so it is not used.
- A peer ID that is taken gives `unavailable-id`; an unknown one gives `peer-unavailable`.

## 2. Topology

```
 Host browser                                          Guest browser
 RemoteMatchHost ── loopback ──> referee <── WebRTC ── RemoteMatchHost
                                 (engine + protocol)
            PeerJS public broker: introductions only
```

- The referee (`src/match/referee.ts`) owns the seed, roles, lives, counters, schedule and results.
- Both players use the same `RemoteMatchHost`, which only relays. The host's own player reaches the
  referee through an in-memory, asynchronous loopback that carries the same messages.
- Clients own sensing and send one reading per round. No landmarks or pose are ever sent. Live video
  is sent only in a Duel match (§6.1).
- The client is served by GitHub Pages. A push to `main` is the only deploy.

## 3. Rooms and matchmaking

- **Host:** draws a **4-letter** code from `ABCDEFGHJKMNPQRSTUVWXYZ` (2026-11-29; was 5 characters with digits) and registers the
  PeerJS ID `peerIdPrefix + CODE`. If the ID is taken, it tries a new code, up to 5 times.
- **Guest:** connects to that ID over a reliable data channel. An unknown ID is `ROOM_NOT_FOUND`.
  Joining gives up after 15 s.
- The host is seat `0` and the guest is seat `1`. A further joiner gets `ROOM_FULL`. There is no
  public matchmaking.
- `?room=CODE` opens the Online screen with the code filled in.
- If the host loses the broker while waiting, it reconnects, so that a guest can still join.
- The room lives only in the host's page. It closes when the host leaves or reloads.

**Setup before the room:** privacy notice, optional name, "My photo" or "Stock avatar", then face
capture and calibration if needed. Then Host or Join. There is no practice step online.

**Lobby:** `hello` → `welcome` → send face → receive the opponent's face and confirm it decodes
(`face_ack`) → each presses **Ready** (`lobby_ready`) → the referee picks the first attacker with its
seeded RNG and sends `match_start`. The first countdown starts once both hold neutral (`ready`).

**Lobby drop:** if the guest leaves or drops before a match, the host keeps the same code for a new
guest. If the host does, the guest returns to the Online screen.

**Limits** (both ends check what they receive): text messages up to 4096 bytes; the connection closes
after 5 invalid messages. There are no message-rate or per-IP limits.

## 4. Clock sync

NTP-style estimate. The client clock is `performance.now()`; "server time" is the **host's**
`performance.now()`.

```
client sends ping {id, c0}; referee replies pong {id, c0, s}; client receives at c1
rtt = c1 - c0
offset = s - (c0 + c1) / 2          // serverTime ≈ clientTime + offset
```

- Take **8 samples** on join (about 100 ms apart) and use the offset from the lowest-RTT sample.
- Take **3 more** between rounds. Keep a rolling set of the last 20, discarding samples older than 60 s.
- After each batch, send the lowest recent RTT as `rtt_report`. The referee uses it for scheduling,
  within the clamp below.
- Do not change the offset during a round.
- Offset error is bounded by about half the RTT, and comes from path asymmetry.

**Scheduling:** `t0Server = now + 2·beatMs + maxOneWay + scheduleMarginMs`, where `maxOneWay` is half
the larger recent RTT, clamped to 50–500 ms. Versus always uses `beatMs` 600. Each client computes
`t0Local = t0Server - offset`, then schedules beats on the audio clock. If "READY" is already past on
arrival, submit `VOID / SCHEDULE_MISSED`.

| Best RTT | Response |
|---|---|
| ≤ 150 ms | Normal |
| 150–400 ms | "Slow connection" badge |
| > 400 ms | Also warn in the lobby; play is allowed |

After 2 `SCHEDULE_MISSED` rounds of your own in a match, warn in the match too.

**Fairness:** both see "LOOK!" at about the same moment (target skew under 50 ms), and each window is
measured on the player's own clock from `t0Local`. Latency never shortens the 650 ms window. The
host has no network delay to the referee, but its window and deadline are the same as the guest's.

## 5. Round protocol

```
A,B → S : ready {matchId, roundId}
S → A,B : round_schedule {matchId, roundId, t0Server, attackerSeat}
            ... countdown, window, lock-in ...
A,B → S : round_commit {matchId, roundId, reading}
S       : holds the first commit; reveals nothing
S → A,B : round_result {matchId, roundId, readings, outcome, match}   (both in, or deadline)
```

`S` is the referee in the host's browser.

- The referee sends `commit_ack` to the sender only. The other client learns nothing, not even that a
  commit arrived.
- **Deadline:** `t0Server + serverCommitDeadlineMs` (1500). A missing commit is passed to
  `resolveRound` as `null`, which gives a `NET_TIMEOUT` void, never `NEUTRAL`.
- **One commit per seat per round.** An identical resend is acknowledged again; a different one is
  rejected. Match, round and seat identify it.
- **Plausibility:** reject stale match or round IDs (`STALE_ROUND`); `DIRECTION` onsets outside
  [−150, +650]; and non-void commits arriving before `t0Server + commitEarlyMarginMs` (200; a normal
  client sends after +800; the margin covers clock error). A rejected commit counts as missing, and
  that seat cannot send another for the round.
- When both commits are in (or at the deadline), the referee calls the shared `resolveRound`.
- A result that ends the match carries it in `match.over`. `match_over` is sent only when the referee
  ends a match outside a result (leave, ready limit or drop).
- **Ready limit, every round:** the 30 s starts at `match_start` for the first round and at each
  `round_result` after that. A side that has not sent `ready` by then forfeits (`FORFEIT_STALL`); if
  neither has, the match is `ABANDONED`. A client that has waited 10 s since sending `ready` shows
  "waiting for opponent". Recalibrating counts within the 30 s, and no `ready` is sent meanwhile.
- The client shows its own lock at once, but the outcome only from `round_result`.

**Trust limit:** a modified guest can invent its own reading, but cannot see the host's reading
before committing. A modified host can do anything (§1).

## 6. Face transfer

Sent once per room in the lobby; kept for rematches.

1. Start from the **opaque** canonical canvas from `composeCanonical`
   ([ARCHITECTURE.md](ARCHITECTURE.md#55-face-capture-and-projection)): the aligned photo, including
   hair and some background. The corners outside the inscribed circle are
   filled with a plain colour. Nothing else from the camera leaves the device.
   The **stock avatar** is a drawn cartoon face on a canvas of the same size.
2. Encode **512×512 WebP** at quality 0.85. Check the resulting `blob.type`: some browsers silently
   return PNG. If it is not WebP, use JPEG.
3. Cap at **96 KB** (98,304 bytes). Over the cap, try quality 0.75, then 0.6; then repeat at 384,
   then 256. If all fail, report an error and do not send.
4. Send `face_meta`, followed by one binary frame. The referee matches the binary frame to that
   seat's pending metadata.
5. The referee checks declared size, byte length, magic bytes, image header dimensions and one
   pending upload per seat. The receiver repeats the byte checks.
6. The referee relays both to the opponent. The receiver decodes with `createImageBitmap`, builds the
   face and sends `face_ack`.

Faces are held only in memory and dropped when the room closes. Never log images.

**Privacy notice (shown before joining):** "Your face snapshot, including your hair and some of the
background, is sent to your opponent, directly or through a PeerJS relay, and dropped when the room
closes. We store no copy. Your opponent may be able to see your IP address. Live camera video never
leaves your device. Share codes only with people you know: they can screenshot your face." Offer the
stock avatar instead.

## 6.1 Duel live video (owner's decision, 2026-11-29)

- While the Versus screen is open, each player who uses their own photo sends a **clone** of their
  camera's video track to the other as a one-way PeerJS media call (`VideoChannel` in
  `src/net/socket.ts`). The host calls the earliest connected guest; the guest calls the room ID.
  Each side answers incoming calls receive-only, and only from that one peer.
- **Fairness:** the video stays live for the whole round (owner, 2026-11-29). A defender can see the
  attacker turn on video before the result; the referee still reveals no reading early, but the
  video can. The opponent's arrow still appears only with the result.
- A stock-avatar player sends no video. Battle royale sends none. Video is never recorded; it stops
  when the screen closes or the room ends.

## 7. Messages

All text frames are JSON with `v: 1` and a type field `t`. Validate at both ends with Zod schemas in
`src/protocol/schemas.ts` (`parseClientMsg`, `parseServerMsg`), which match the types in
`src/protocol/messages.ts`. `RoundReading`, `RoundOutcome`, `MatchState`, `MatchOverReason` and
`Seat` are the engine types in [ARCHITECTURE.md §7.1](ARCHITECTURE.md#71-engine-types-srcenginetypests).
"Client" and "server" mean a player and the referee.

```ts
type FaceMeta = { size: 256 | 384 | 512; mime: 'image/webp' | 'image/jpeg'; bytes: number };

type ClientMsg = { v: 1 } & (
  | { t: 'hello'; name: string; build: string }
  | { t: 'ping'; id: number; c0: number }
  | { t: 'rtt_report'; rttMs: number }
  | { t: 'face_meta'; face: FaceMeta }            // binary frame follows
  | { t: 'face_ack' }
  | { t: 'lobby_ready' }
  | { t: 'ready'; matchId: string; roundId: number }
  | { t: 'round_commit'; matchId: string; roundId: number; reading: RoundReading }
  | { t: 'rematch' }
  | { t: 'leave' });

type MatchSnapshot = MatchState & { matchId: string };   // mode is always 'VERSUS'

type SeatView = { name: string; hasFace: boolean; faceAcked: boolean;
                  ready: boolean;      // pressed Ready in the lobby
                  rematch: boolean };  // asked for a rematch
type RoomView = {
  code: string;
  phase: 'LOBBY' | 'IN_MATCH' | 'MATCH_OVER';
  seats: [SeatView | null, SeatView | null];
};

type ServerMsg = { v: 1 } & (
  | { t: 'welcome'; seat: Seat; room: RoomView }
  | { t: 'room_state'; room: RoomView }
  | { t: 'pong'; id: number; c0: number; s: number }
  | { t: 'face_meta'; seat: Seat; face: FaceMeta } // binary frame follows
  | { t: 'match_start'; match: MatchSnapshot }     // also after a rematch
  | { t: 'round_schedule'; matchId: string; roundId: number; t0Server: number; attackerSeat: Seat }
  | { t: 'commit_ack'; roundId: number }
  | { t: 'round_result'; matchId: string; roundId: number;
      readings: [RoundReading | null, RoundReading | null];   // null: no commit arrived
      outcome: RoundOutcome; match: MatchSnapshot }
  | { t: 'match_over'; winnerSeat: Seat | null; reason: MatchOverReason }
  | { t: 'room_closed'; reason: 'OPPONENT_LEFT' | 'OPPONENT_DISCONNECTED' }
  | { t: 'error'; code: ErrorCode; fatal: boolean });

type ErrorCode = 'ROOM_FULL' | 'BAD_MESSAGE' | 'VERSION_MISMATCH' | 'FACE_REJECTED'
  | 'STALE_ROUND' | 'COMMIT_REJECTED';
```

- Display names are optional: trim, limit to 16 characters, and render only as text. A blank name
  shows as "RIVAL" to the opponent. You are always "YOU".
- `build` is `NetConfig.protocolBuild`. If it differs, the referee sends `VERSION_MISMATCH`, which
  asks the player to reload. Change it whenever messages or rules change.

## 8. Disconnects and leaving

**Detection:** the data channel closes, or nothing arrives for 6 s. The guest pings every 2 s in the
lobby and in a match, and the referee's pongs keep the other direction alive.

| Case | Behaviour |
|---|---|
| Drop in a match (network loss, closed tab or refresh) | The match ends at once as `ABANDONED`, with no winner. The player still there sees "Opponent disconnected" ("Connection lost" if their own browser is offline) and can go back to start a new room. No grace, pause or resume |
| Drop during the reveal of the deciding round | The result stands |
| **Leave** in a match (after confirmation) | The other side wins (`FORFEIT_LEAVE`), then the room closes |
| Leave or drop after a match | The room closes: "Opponent left" or "Opponent disconnected" |
| Guest leaves or drops in the lobby | The host keeps the room for a new guest |
| Host leaves or drops in the lobby | The guest returns to the Online screen |
| Tab hidden, still connected | `TAB_HIDDEN` void and anti-stall counts |

- The host tab runs the referee. If it is hidden, browsers slow its timers, so keep both tabs
  visible.
- **Rematch:** both send `rematch`; the referee creates a new `matchId`, resets counters, keeps the
  faces and picks the first attacker again. The ready limit applies to its first round.

## 9. Manual checks

These are the Phase 5 checks; automated room tests are optional and belong to Phase 7.

- Run locally with two visible windows in keyboard mode. This needs internet access for the broker.
- Add artificial delay and jitter with the dev-only wrapper
  ([ARCHITECTURE §7.6](ARCHITECTURE.md#76-dev-keyboard-mode-phase-1)). Browser network throttling
  does not delay WebRTC data.
- Test two real devices on different networks, including a phone hotspot and a campus network.
- Inspect the guest's messages: no host reading appears before both commits or the deadline.

## 10. NetConfig

`src/protocol/config.ts`. Confirmed by the project owner on 2026-11-28.

| Key | Default |
|---|---|
| `protocolBuild` | `versus-3` |
| `syncJoinSamples` / `syncJoinIntervalMs` | 8 / 100 (also the spacing between rounds) |
| `syncBetweenRounds` / `syncWindowSize` / `syncMaxAgeMs` | 3 / 20 / 60000 |
| `maxOneWayClampMs` | [50, 500] |
| `scheduleMarginMs` | 200 |
| `commitEarlyMarginMs` | 200 |
| `rttSlowMs` / `rttBadMs` | 150 / 400 |
| `scheduleMissedWarnCount` | 2 |
| `readyHintMs` / `readyForfeitMs` | 10000 / 30000 |
| `heartbeatMs` / `silenceTimeoutMs` | 2000 / 6000 |
| `joinTimeoutMs` | 15000 |
| `roomCodeLength` / `roomCodeAlphabet` / `roomCodeTries` | 4 / `ABCDEFGHJKMNPQRSTUVWXYZ` / 5 |
| `peerIdPrefix` | `camhack26-lookaway-` |
| `faceMaxBytes` / `faceQualities` / `faceSizes` | 98304 / [0.85, 0.75, 0.6] / [512, 384, 256] |
| `nameMaxChars` | 16 |
| `maxTextFrameBytes` | 4096 |
| `maxInvalidMessages` | 5, then close |

## 11. Battle royale

Added 2026-11-29. Same peer-to-peer design as Versus (host's browser referees, PeerJS broker, no
reconnect), with its own messages so Versus is untouched.

- **Rooms:** PeerJS ID `peerIdPrefix + "br-" + CODE` (`BATTLE_PEER_PREFIX`), so a battle code
  never reaches a Duel room and the reverse. Seat 0 is the host's own player over the loopback;
  guests take the lowest free seat up to 5. A seventh joiner gets `ROOM_FULL`. Someone who joins
  during a battle watches it and plays the next.
- **Messages:** `src/protocol/battle.ts` (types and Zod schemas, build `battle-3`). Pings, pongs
  and RTT reports are the same as Versus, so `createClockSync` serves both.
- **Faces:** each player sends **one** JPEG thumbnail (about 128 px, at most 40,000 characters) of
  the same face snapshot Duel sends, after the notice on the setup screen. The referee relays it
  once to every other player. Goofy caught pictures are made on each device from those
  thumbnails. No live frames are ever sent.
- **Settings:** the host's `start` carries the settings (`SoloOptions`; the schema accepts only the
  listed choices). Only seat 0 may send it. The room view carries them as `options`, so every player
  has them at `battle_start`, and so does someone who joins later.
- **Round:** players send `ready` after holding neutral; the referee schedules when all players
  still in are ready (or after `readyLimitMs`), planning the round as in Endless
  ([GAME_DESIGN §6.4](GAME_DESIGN.md#64-battle-royale-online-added-2026-11-29-by-the-project-owner)).
  `round_schedule` carries `t0Server`, `beatMs`, `arrow`, `unique` and `speedUp`; the client
  rebuilds the timing with `roundTiming` and shows the finger from `T0 + attackRevealMs`. `T0` is
  `maxOneWay + scheduleMarginMs` plus the round's banners, countdown and OFFBEAT pause ahead.
  Players commit their reading; the referee resolves when every player still in has committed, or
  at `T0 + serverCommitDeadlineMs`, and sends `round_result` with `arrow`, `second` (MULTI-FINGER)
  and every outcome. No player's reading is sent before that.
- **Trust:** unlike Versus, the finger is sent before the commits (owner's decision, 2026-11-29:
  cheating is not a concern here).
- **Code:** `match/battleReferee.ts` (referee), `match/BattleMatchHost.ts` (a player's view as a
  `MatchHost`, so the shared round controller drives it), `match/battleSession.ts`,
  `net/battleSocket.ts`, `stores/battleStore.ts`, `ui/screens/BattleLobbyScreen.tsx` and
  `BattleScreen.tsx`.
