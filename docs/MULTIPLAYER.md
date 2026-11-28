# Multiplayer

Online 1v1 (Versus mode) between two browsers using a room code. Rules: [GAME_DESIGN.md](GAME_DESIGN.md).
Client interfaces and engine types: [ARCHITECTURE.md](ARCHITECTURE.md#7-interfaces). All numbers
here live in `NetConfig` (§10).

Nothing in this file is built before Phase 5. Phase 5 starts with task 5.0: check the current
Cloudflare and `partyserver` docs, then settle the hosting decision below **with the user**.

## 1. Decision

**Referee (decided):** an authoritative Cloudflare Worker with one SQLite-backed Durable Object per
room, using `partyserver` on the server and `partysocket` on the client. This is the PartyKit
programming model running directly on Workers.

| Criterion | PeerJS (WebRTC) | **Workers + Durable Object** | Node WebSocket server |
|---|---|---|---|
| Cost and hosting | Free public broker has no guarantees; reliable relay needs TURN | Serverless, free-tier friendly | Always-on host, or free hosts that sleep |
| NAT and firewalls | Direct links can fail on campus, mobile or corporate networks without TURN | WSS on 443; no NAT traversal | Same as Workers |
| Fairness | A host peer is also referee; or needs commit–reveal | Neutral referee; hides commits until both arrive | Neutral referee |
| Latency | Often lowest when direct | Via Cloudflare; the room has one location | Depends on region |
| Operations | Broker, TURN and host migration | Little | Patching, TLS, scaling |

PeerJS's lower latency matters little here: windows are judged on each player's own capture
timestamps, so network delay only affects when the result is revealed.

**Hosting of the client (open, [Open Decision 12](GAME_DESIGN.md#7-open-decisions)):** the client is
currently built by `.github/workflows/deploy.yml` and published to GitHub Pages under
`/<repo-name>/`. Choose one option in task 5.0, with the user:

| | A: Pages + separate Worker | B: everything on Cloudflare |
|---|---|---|
| Client | GitHub Pages (as now) | Worker static assets |
| Rooms | Worker on `*.workers.dev` (or a custom domain) | Same Worker, same origin |
| Client config | `VITE_PARTY_HOST` names the Worker host | Relative URLs |
| Cross-origin | WebSockets have no CORS, but `POST /api/rooms` needs CORS headers for the Pages origin; `Origin` allowlist includes the Pages origin | None |
| CSP | `<meta>` tag only (Pages sets no custom headers) | Real response headers |
| Deploys | CI for Pages + `wrangler deploy` for the Worker | `wrangler deploy` only; retire or change the Pages workflow; base path becomes `/` |

Until this is decided, write client code that works with both: take the room host from
`VITE_PARTY_HOST` with the current origin as the fallback, and build asset URLs from `BASE_URL`.

**Verify in task 5.0, before coding:** current free-plan Durable Object limits and billing, the
WebSocket hibernation API, current `partyserver` / `partysocket` setup (including the URL pattern in
§3), Wrangler config format and Durable Object migrations, and per-IP rate limiting options
([Open Decision 13](GAME_DESIGN.md#7-open-decisions)). These come from background knowledge and have
not been checked against live documentation. Note the findings in this file.

## 2. Topology

```
Browser A ──WSS──┐
                 ├── Worker ── MatchRoom DO (one per room code)
Browser B ──WSS──┘
  webcam and pose stay local        referee: shared engine + protocol
  client served by Pages (A) or by the same Worker (B)
```

- The server owns the seed, roles, lives, counters, schedule and results.
- Clients own sensing and send one reading per round. No live video, landmarks or pose are ever sent.

## 3. Rooms and matchmaking

- `POST /api/rooms` creates a room. The server draws a **5-character** code from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`, asks that Durable Object to claim it, and retries on collision.
- Clients connect to `/parties/match-room/{CODE}` (partyserver's default `/parties/:party/:room` pattern for a `MatchRoom` binding; confirm in task 5.0). Unclaimed codes return `ROOM_NOT_FOUND` and create no state.
- Exactly 2 seats; further joins get `ROOM_FULL`. There is no public matchmaking.
- Each seat gets a random `resumeToken` in `welcome`. It goes in `sessionStorage` and is sent in `hello`, **never in the URL** or logs.
- If the same token connects twice, the new socket wins and the old one gets `SUPERSEDED`.
- Expire a room after 10 idle minutes (alarm), or 2 minutes after both players leave.
- Check `Origin` against an allowlist (the production client origin and `localhost`), cap message
  sizes and rates, and close on repeated invalid input. Per-IP limits on creation and joins depend
  on Open Decision 13.

**Lobby:** create or join → `hello` → send face → receive opponent face and confirm decode (`face_ack`) → calibration done → each sends `ready` → server picks the first attacker with its seeded RNG and schedules.

## 4. Clock sync

NTP-style estimate with the client clock `performance.now()` and a monotonic-in-practice server time:

```
client sends ping {id, c0}; server replies pong {id, c0, s}; client receives at c1
rtt = c1 - c0
offset = s - (c0 + c1) / 2          // serverTime ≈ clientTime + offset
```

- Take **8 samples** on join (about 100 ms apart) and use the offset from the lowest-RTT sample.
- Take **3 more** between rounds. Keep a rolling set of the last 20, discarding samples older than 60 s.
- After each batch, send the lowest recent RTT as `rtt_report`. The server uses it for scheduling, within the clamp below.
- Do not change the offset during a round.
- Offset error is bounded by about half the RTT, and comes from path asymmetry.
- Workers freeze `Date.now()` between I/O events. Read it while handling the incoming message, and test the sync accuracy in Phase 5.

**Scheduling:** `t0Server = now + 3·beatMs + maxOneWay + scheduleMarginMs`, where `maxOneWay` is half
the larger recent RTT, clamped to 50–500 ms. Versus always uses `beatMs` 600. Each client computes
`t0Local = t0Server - offset`, then schedules beats on the audio clock. If "3" is already past on
arrival, submit `VOID / SCHEDULE_MISSED`.

| Best RTT | Response |
|---|---|
| ≤ 150 ms | Normal |
| 150–400 ms | "Slow connection" badge |
| > 400 ms, or repeated `SCHEDULE_MISSED` | Warn before the match; allow play with longer reveal delay |

**Fairness:** both see "LOOK!" at about the same moment (target skew under 50 ms), and each window is
measured on the player's own clock from `t0Local`. Latency never shortens the 300 ms window. Because
commits are hidden, clock error cannot reveal the opponent's choice.

## 5. Round protocol

```
A,B → S : ready {matchId, roundId}
S → A,B : round_schedule {matchId, roundId, t0Server, attackerSeat}
            ... countdown, window, lock-in ...
A,B → S : round_commit {matchId, roundId, reading}
S       : holds the first commit; reveals nothing
S → A,B : round_result {matchId, roundId, readings, outcome, match}   (both in, or deadline)
```

- The server sends `commit_ack` to the sender only. The other client learns nothing, not even that a commit arrived.
- **Deadline:** `t0Server + serverCommitDeadlineMs` (1500), set as a Durable Object alarm. A missing commit is passed to `resolveRound` as `null`, which gives a `NET_TIMEOUT` void, never `NEUTRAL`.
- **One commit per seat per round.** An identical resend is acknowledged again; a different one is rejected. Match, round and seat identify it.
- **Plausibility:** reject stale match or round IDs; `DIRECTION` onsets outside [−100, +300]; and non-void commits arriving before `t0Server + commitEarlyMarginMs` (200; a normal client sends after +450; the margin covers clock error). A rejected commit counts as missing.
- When both commits are in (or at the deadline), call the shared `resolveRound`. Persist the new state **before** broadcasting.
- A mid-round disconnect calls `applyVoid` with cause `DISCONNECT` (not counted; see §8).
- **Ready limits:** between rounds, after 10 s show "waiting for opponent". After 30 s, the side that never sent `ready` forfeits.
- The client shows its own lock at once, but the outcome only from `round_result`.

**Trust limit:** a modified client can invent its own reading. It cannot see the opponent's reading
before committing. A hash commit–reveal adds nothing while the server is trusted.

## 6. Face texture transfer

Sent once per match in the lobby; kept for rematches.

1. Start from the **opaque** canonical canvas from `composeCanonical` ([ARCHITECTURE.md](ARCHITECTURE.md#55-face-capture-and-projection)): everything outside the face oval is already flat skin colour. The background never leaves the device.
2. Encode **512×512 WebP** at quality 0.85. Check the resulting `blob.type`: some browsers silently return PNG. If it is not WebP, use JPEG.
3. Cap at **96 KB** (98,304 bytes). Over the cap, try quality 0.75, then 0.6; then repeat at 384, then 256. If all fail, report an error and do not send.
4. Send `face_meta`, followed by one binary frame. The server matches the binary frame to that socket's pending metadata.
5. The server checks declared size, byte length, magic bytes, image header dimensions, polygon length (3–64 points, values in 0–1) and one pending upload per seat.
6. The server relays both to the opponent. The receiver decodes with `createImageBitmap`, runs `applyOvalAlpha`, builds the texture and sends `face_ack`.

The server keeps the face only in the room's storage, so reconnects and late joiners can receive it.
Delete all storage when the room ends or expires. Never log images.

**Privacy notice (shown before joining):** "Your face snapshot is sent through our game server to your
opponent and deleted when the room closes. Live camera video never leaves your device." An opponent
can screenshot a face they can see, so share codes only with people you know. Offer a stock avatar instead.

## 7. Message schemas

All text frames are JSON with `v: 1` and a type field `t`. Validate at both ends with Zod schemas in
`src/protocol/schemas.ts` (`parseClientMsg`, `parseServerMsg`), built from the types below.
`RoundReading`, `RoundOutcome`, `MatchState`, `MatchOverReason` and `Seat` are the engine types in
[ARCHITECTURE.md §7.1](ARCHITECTURE.md#71-engine-types-srcenginetypests).

```ts
type FaceMeta = { size: 256 | 384 | 512; mime: 'image/webp' | 'image/jpeg';
                  bytes: number; oval: [number, number][] };

type ClientMsg = { v: 1 } & (
  | { t: 'hello'; name: string; resumeToken?: string; build: string }
  | { t: 'ping'; id: number; c0: number }
  | { t: 'rtt_report'; rttMs: number }
  | { t: 'face_meta'; face: FaceMeta }            // binary frame follows
  | { t: 'face_ack' }
  | { t: 'ready'; matchId: string; roundId: number }
  | { t: 'round_commit'; matchId: string; roundId: number; reading: RoundReading }
  | { t: 'rematch' }
  | { t: 'leave' });

type MatchSnapshot = MatchState & { matchId: string };   // mode is always 'VERSUS'

type SeatView = { name: string; connected: boolean; hasFace: boolean; faceAcked: boolean; ready: boolean };
type RoomView = {
  code: string;
  phase: 'LOBBY' | 'IN_MATCH' | 'MATCH_OVER';
  matchId: string;                 // current match; needed for the first `ready`
  nextRoundId: number;             // needed for the first `ready`
  seats: [SeatView | null, SeatView | null];
};

type ServerMsg = { v: 1 } & (
  | { t: 'welcome'; seat: Seat; resumeToken: string; room: RoomView }
  | { t: 'room_state'; room: RoomView }
  | { t: 'pong'; id: number; c0: number; s: number }
  | { t: 'face_meta'; seat: Seat; face: FaceMeta } // binary frame follows
  | { t: 'round_schedule'; matchId: string; roundId: number; t0Server: number; attackerSeat: Seat }
  | { t: 'commit_ack'; roundId: number }
  | { t: 'round_result'; matchId: string; roundId: number;
      readings: [RoundReading | null, RoundReading | null];   // null: no commit arrived
      outcome: RoundOutcome; match: MatchSnapshot }
  | { t: 'match_paused'; seat: Seat; graceEndsServer: number }
  | { t: 'match_resumed'; match: MatchSnapshot; lastResult?: RoundResultView }
  | { t: 'match_over'; winnerSeat: Seat | null; reason: MatchOverReason }
  | { t: 'error'; code: ErrorCode; fatal: boolean });

type RoundResultView = Omit<Extract<ServerMsg, { t: 'round_result' }>, 'v' | 't'>;

type ErrorCode = 'ROOM_NOT_FOUND' | 'ROOM_FULL' | 'BAD_MESSAGE' | 'VERSION_MISMATCH'
  | 'RATE_LIMITED' | 'FACE_REJECTED' | 'STALE_ROUND' | 'COMMIT_REJECTED' | 'SUPERSEDED';
```

- Display names: trim, limit to 16 characters, and render only as text.

## 8. Disconnects and recovery

**Detection:** socket close, or silence. During a match, clients ping every 2 s and the server treats
6 s without traffic as disconnected (checked by alarm). In an idle lobby, stop frequent pings so the
object can hibernate.

| Case | Behaviour |
|---|---|
| Drop in match | Pause; **15 s** grace per drop; at most **45 s** total per player per match |
| Active round, result not yet decided | Void with `DISCONNECT` (`applyVoid`, not counted); discard commits |
| Result already decided | It stands; include it in `match_resumed` |
| Reconnect in time | `hello` with token → snapshot and opponent face → new clock sync → `ready` |
| Grace or budget runs out | Connected player wins (`FORFEIT_DISCONNECT`) |
| Both gone past grace | `ABANDONED` |
| **Leave** button | Immediate `FORFEIT_LEAVE` |
| Tab closed | Treated as a drop: forfeit after grace. Do not send `leave` on `pagehide`, since refresh fires it too |
| Refresh | Token and own face come from `sessionStorage`; the server resends the opponent face. Camera and audio need setup again within grace, which Phase 5 must time |
| Tab hidden, still connected | `TAB_HIDDEN` void and anti-stall counts |
| Object restart or deployment | Reload persisted state, void the open round, clients reconnect |
| Lobby disconnect | Hold the seat for 60 s, then free it |

- **Hibernation safety:** persist room phase, snapshot, tokens, faces, commits and deadlines. Do not rely on memory or `setTimeout`. Store socket-to-seat data in the connection attachment. A Durable Object has one alarm, so keep a deadline list and always set the earliest.
- `partysocket` reconnects automatically, but only the `hello` token restores a seat. Disable buffering or replaying of stale round messages.
- `VERSION_MISMATCH` asks the player to reload.
- **Rematch:** both send `rematch`; create a new `matchId`, reset counters and keep faces.

## 9. Manual checks

These are the Phase 5 checks; automated room tests are optional and belong to Phase 7.

- Run locally with two visible windows in keyboard mode.
- Add artificial delay and jitter in a dev-only transport wrapper. Browser network throttling may not delay WebSocket frames.
- Test two real devices on different networks, including a phone hotspot and a campus network.
- Inspect traffic: no opponent reading appears before both commits or the deadline.

## 10. NetConfig

`src/protocol/config.ts`, shared by client and server. Values marked *proposed* had no number in the
original spec; confirm them with the user in task 5.0.

| Key | Default |
|---|---|
| `syncJoinSamples` / `syncJoinIntervalMs` | 8 / 100 |
| `syncBetweenRounds` / `syncWindowSize` / `syncMaxAgeMs` | 3 / 20 / 60000 |
| `maxOneWayClampMs` | [50, 500] |
| `scheduleMarginMs` | 200 |
| `commitEarlyMarginMs` | 200 |
| `rttSlowMs` / `rttBadMs` | 150 / 400 |
| `readyHintMs` / `readyForfeitMs` | 10000 / 30000 |
| `heartbeatMs` / `silenceTimeoutMs` | 2000 / 6000 |
| `graceMs` / `graceBudgetMs` | 15000 / 45000 |
| `lobbySeatHoldMs` | 60000 |
| `roomIdleExpiryMs` / `roomEmptyExpiryMs` | 600000 / 120000 |
| `roomCodeLength` / `roomCodeAlphabet` | 5 / `ABCDEFGHJKMNPQRSTUVWXYZ23456789` |
| `faceMaxBytes` / `faceQualities` / `faceSizes` | 98304 / [0.85, 0.75, 0.6] / [512, 384, 256] |
| `nameMaxChars` | 16 |
| `maxTextFrameBytes` | 4096 (*proposed*) |
| `maxMessagesPerSecond` | 20 per socket (*proposed*) |
| `maxInvalidMessages` | 5, then close (*proposed*) |
