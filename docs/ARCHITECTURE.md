# Architecture

Rules and timing: [GAME_DESIGN.md](GAME_DESIGN.md). Worked examples: [TEST_VECTORS.md](TEST_VECTORS.md).
Network protocol: [MULTIPLAYER.md](MULTIPLAYER.md).

## 1. Stack

React 19, TypeScript (strict), Vite, Tailwind CSS v4 (via `@tailwindcss/vite`), `three` with
`@react-three/fiber` v9 and `@react-three/drei` v10, Zustand 5, `@mediapipe/tasks-vision`, Zod 4
(protocol schemas), ESLint 9 flat config with typescript-eslint and react-hooks, Prettier,
Fontsource fonts. Vitest is added only in Phase 7. Online play uses PeerJS (peer-to-peer); there is
no server of ours. Confirm compatible versions when scaffolding, then pin them in the lockfile.

## 2. Layers and directory map

```
src/
  engine/      Pure TS: types, config, rules, judgeWindow, AI, seeded RNG
  protocol/    Message types, Zod schemas, face byte checks, NetConfig
  match/       MatchHost, LocalMatchHost, RemoteMatchHost, referee, online session, round controller, clock
  net/         PeerJS wrapper, links and clock sync (Phase 5); dev/ delay wrapper
  input/       DirectionInputProvider, SampleBuffer; webcam/ (tracker, pose, classifier, calibration); dev/
  vision/      MediaPipe loader, camera stream, frame loop
  face/        FaceSource, capture, alignment, oval, compose, encode; dev/ dummy face
  scene/       R3F canvas, Helmet, FacePlate, PointerFinger, HeadAnimator, Arena, ArBackdrop, Effects
  audio/       AudioContext, beat scheduler, synth SFX
  stores/      Zustand: session, match, settings
  ui/          screens/, hud/, kit/
  styles/      theme.css
  app/         App shell, screen switching, lazy boundaries
scripts/       Node .mjs helpers run by npm scripts (cross-platform file work)
public/        mediapipe/ (self-hosted WASM and model)
tests/         fixtures/ (Phase 7); unit tests sit beside source
docs/          specs; phases/ holds the task cards
```

**Dependency rules** (enforced by ESLint from Phase 0)

- `engine/` imports nothing from the app, DOM, React, Three or MediaPipe. It reads no wall clock and
  calls no `Math.random`. Time and RNG are passed in. ESLint bans `Math.random`, `Date`,
  `performance`, `window` and `document` there.
- `protocol/` depends only on `engine/` and `zod`.
- `match/referee.ts` imports only `engine/`, `protocol/` and the clock, and decides online results.
  Only `net/socket.ts` imports `peerjs`.
- `scene/` and `ui/` observe stores and events. They never decide outcomes.
- `match/` sees input only through `DirectionInputProvider`.
- Only `app/` may import from a `dev/` folder, and only by dynamic import (§7.6).

## 3. Runtime loops

| Loop | Driver | Writes to | React renders |
|---|---|---|---|
| Inference | `requestVideoFrameCallback` (fallback `requestAnimationFrame`, skipping repeated frames) | `SampleBuffer`, provider subscribers | none per frame |
| Render | R3F `useFrame` | Three objects through refs | none per frame |
| Beat | AudioContext look-ahead scheduler plus `Scheduler` deadlines | phase events | only on phase changes |

- Pass per-frame values through refs, mutable buffers or `store.subscribe` / `getState()`.
- React state changes only on discrete events: screen, phase, lives, role, score, health, settings.
- HUD parts that move every frame (live arrow) update the DOM through a ref.
- Phase changes are derived from timestamps (`phaseAt`, §7.3), so a late timer cannot shift the window.
- `performance.now()` is the common client time base. Map to the audio clock with `getOutputTimestamp()`, with `currentTime` plus output latency as the fallback.

## 4. 3D pipeline

```
<Canvas>
  <Backdrop>        Arena | ArBackdrop (toggle)
  <HeadRig>         position and animation transforms
     <HelmetShell/> <OutlineHull/> <FacePlate texture/> <DizzyStars/>
     <PointerFinger/>   shown while the head belongs to the Attacker
  <ImpactFx/> <Lights/> <CameraShake/>
```

- **Geometry:** a procedural shell with a front opening, and a face plate cut from a subdivided ellipsoid cap. No external model is required.
- **UV projection:** front planar projection. Each vertex gets `u = (x - minX) / width`, `v = (y - minY) / height`, computed once. Every captured face uses the same canonical layout, so one UV set fits all.
- **Texture:** `CanvasTexture` with sRGB colour space, mipmaps and clamp-to-edge. Set `needsUpdate` only when the face changes. The material is opaque and unlit: the photo (§5.5) fills the whole plate.
- **PointerFinger:** an original, procedural cartoon glove: rounded palm, extended index finger (capsule), curled fingers and thumb (spheres), Ink outline. It sits beside the head, at rest pointing at the viewer (+Z), and swings to the direction on reveal.
- **HeadAnimator:** a small pure state machine (`scene/headAnimator.ts`) for the clips in [UI_AND_THEME.md](UI_AND_THEME.md#41-head-animations). It layers a base pose, additive bob and one-shot clips using damped springs; a component applies its output in `useFrame`.
- **Mirroring:** `directionToRotation` is the only place that maps a direction to rotation. It does not know whose head it is: a direction always appears on the same side of the screen. For a head or finger facing the camera (+Z):

| Direction | Head rotation | Finger rotation | On screen |
|---|---|---|---|
| `LEFT` | `rotation.y = -35°` | `rotation.y = -60°` | turns / points screen-left |
| `RIGHT` | `rotation.y = +35°` | `rotation.y = +60°` | screen-right |
| `UP` | `rotation.x = -25°` | `rotation.x = -45°` | up |
| `DOWN` | `rotation.x = +25°` | `rotation.x = +45°` | down |

- **Who moves on reveal:** Endless: the AI's finger points; its head does not turn. Versus: the
  Attacker's head turns **and** its finger points; the Defender's head turns.
- **AR backdrop:** a CSS-mirrored `<video>` of the existing camera stream behind a transparent canvas
  (cheaper than a `VideoTexture`). It replaces the drawn sky, floor and rings during gameplay only, not
  on Title, Results or photo preview. Default off; local only; not available in keyboard mode.
- **Lifecycle:** dispose geometry, materials, textures and `ImageBitmap`s on change or unmount. Handle WebGL context loss with a reload prompt. Cap device pixel ratio at 2.

## 5. Vision pipeline

### 5.1 Loading and camera

- Self-host under `public/mediapipe/`:
  - `wasm/`: copied from `node_modules/@mediapipe/tasks-vision/wasm/` by `scripts/copy-mediapipe.mjs`,
    run by the `predev` and `prebuild` npm scripts, so it always matches the installed version.
    Git-ignored.
  - Their URLs carry versions (the WASM folder name and a query on the model), because GitHub Pages
    sets its own cache headers. Vite hashes every other asset name.
  - `face_landmarker.task`: committed as a binary (`.gitattributes`). Record its source URL, version
    and licence in `public/mediapipe/README.md`.
- Build every asset URL from `import.meta.env.BASE_URL` (for example
  `` `${import.meta.env.BASE_URL}mediapipe/wasm/${version}` ``). The Pages build is served under a sub-path, so
  root-absolute paths like `/mediapipe/...` break.
- Lazy-load on first camera need, with a progress UI.
- Create with the GPU delegate; fall back to CPU on failure. `runningMode: 'VIDEO'`, `numFaces: 1`, `outputFacialTransformationMatrixes: true`.
- `getUserMedia({ video: { width: 640, height: 480, frameRate: 30, facingMode: 'user' }, audio: false })` as ideal constraints. Needs HTTPS or localhost.
- One shared camera stream. It stays open between the screens that use it (face capture,
  calibration, practice, the Endless start screen and the match); the app shell stops all tracks on
  Title and Results. A chosen camera is reused when the stream is reopened.
- Pass strictly increasing timestamps to `detectForVideo`.
- **Privacy invariant:** frames, landmarks and pose samples stay on the device. No analytics or error report may include them.
- Inference starts on the main thread behind a `FaceTracker` adapter. Move it to a worker only if Phase 3 misses its budget; verify that tasks-vision loads in the chosen worker type first.

### 5.2 Frame timestamps

Use `requestVideoFrameCallback` metadata `captureTime` when present. It is not available everywhere;
otherwise use the presentation time minus `cameraLatencyMs` (default 60). Judge windows by this
**capture** time, not the time inference finished.

### 5.3 Head pose and classification

1. Read `result.facialTransformationMatrixes[0].data` (16 numbers) and take its rotation `R`.
   The element order (column- or row-major) must be **verified**, not assumed: turn your head right
   and check that the dev overlay shows positive yaw.
2. Relative rotation: `Rrel = transpose(Rneutral) * R`.
3. With forward vector `f = Rrel * (0,0,1)`: `yaw = atan2(f.x, f.z)`, `pitch = atan2(f.y, hypot(f.x, f.z))`.
   Roll comes from the rotated up vector and is used only for the capture gate.
4. Normalise signs in one adapter: **+yaw = player's right, +pitch = up**. Preview mirroring must not affect them.
5. Apply light One Euro smoothing, tuned for low lag.
6. Normalise each axis: `n = angle / threshold` for that side (`ny`, `np`).

**Classifier** (`createClassifier`, one step per tracked frame). Let `v(LEFT) = −ny`,
`v(RIGHT) = ny`, `v(UP) = np`, `v(DOWN) = −np`; `enter` = 1.0, `exit` = 0.6.

| Current state | Rule, in order | Next state |
|---|---|---|
| `NEUTRAL` | `max(abs(ny), abs(np)) ≥ enter` | Direction of the larger axis; on an exact tie, yaw wins |
| `NEUTRAL` | otherwise | `NEUTRAL` |
| Direction `D` | `abs(ny) < exit` **and** `abs(np) < exit` | `NEUTRAL` |
| Direction `D` | `v(D) < exit` and some other direction has `v ≥ enter` | That direction (direct switch; tie → yaw) |
| Direction `D` | otherwise | `D`. This is how diagonals continue the previous direction |

- A diagonal never produces `NEUTRAL`. There is no ambiguity flag and no dominance margin.
- A direct switch is shown on the live arrow, but `judgeWindow` never starts a candidate from one
  ([GAME_DESIGN.md §4.1](GAME_DESIGN.md#41-lock-rules)).
- Untracked frames keep the internal state and emit `{ tracked: false, state: 'NEUTRAL' }`.
- Roll is ignored for direction. Examples: TEST_VECTORS §4 (CL).

### 5.4 Calibration

| Step | Action | Result |
|---|---|---|
| 1 Framing | Face inside reticle, adequate size and light | Gate |
| 2 Neutral | Look at the screen for 1.5 s | Median rotation; retry if spread exceeds 2° |
| 3 Four turns | Turn comfortably each way, then return | Peak per direction |
| 4 Thresholds | `clamp(0.6 × peak, min, max)` | Yaw 12–30° per side; pitch 8–22° per side |
| 5 Test | Live arrow; hit each prompted direction; hold still 5 s | Pass, or retune with sliders |
| 6 Practice | Beats with timing feedback | Optional |

Defaults before calibration: yaw 18°, pitch 12°. Settled on 2026-11-28 by the project owner; the
numbers are `TrackingConfig` keys (§7.2).

- **Neutral:** the element-wise median of the held rotations, made a rotation again. It is steady when
  at least 95% of frames point within 2° of the median direction. A face lost for more than 150 ms
  restarts the 1.5 s.
- **Turns:** one at a time, left, right, up, down. A turn starts once the head, having been within 5°,
  goes past 5°. It ends when the head is back under 50% of its peak. A button can force it to end.
- **Small peak:** retry that turn when `0.6 × peak` is under the minimum (a peak under 20° of yaw or
  13.33° of pitch), and suggest raising or lowering the camera. This applies to forced turns too.
- **Test:** hit left, right, up and down, then stay `NEUTRAL` for 5 s. A direction, or a face lost for
  more than 150 ms, restarts the 5 s. There is one slider per side, limited to the clamps; moving one
  restarts the test. Thresholds are saved only when the test passes.
- **Drift:** during `READY` only, while `abs(ny)` and `abs(np)` are both under `exit`, neutral moves
  towards the head at no more than 0.5°/s, up to 5° in total from the confirmed neutral. A new neutral
  resets it. It is applied as a yaw and pitch offset.
- **Persistence:** thresholds are saved locally; neutral is not. With saved thresholds, a new session
  runs framing, neutral and test, with a "Full recalibration" button that redoes the four turns. A
  first calibration runs every step.
- **Framing** checks the face, light, size and centring, but not the head angles.
- **Within a session:** once the photo and calibration are done, "Endless" goes straight to the start
  screen, which offers "Retake photo" and "Recalibrate".
- **Recalibration in a match** is the same short flow, shown over the paused match. After three voids,
  only finishing it resumes the run (the player may leave instead). From the `READY` "face front"
  prompt it can be cancelled. Cancelling any calibration restores the earlier one.

### 5.5 Face capture and projection

1. **Viewfinder:** mirrored preview with a reticle. Enable capture when exactly one face is centred, |yaw| and |pitch| are under 8°, roll is under 12°, the eye distance is at least 90 source px, and mean brightness inside the face is acceptable (see `TrackingConfig`). The gate needs only angle **magnitudes**, so it works before the sign check in Phase 3.
2. **Snapshot:** take the **unmirrored** raw frame and run landmarks on that exact frame.
3. **Align:** find both eye centres. Do not rely on "left/right eye" labels: the eye with the smaller
   x in the unmirrored frame goes to (0.37, 0.45), the other to (0.63, 0.45), on a 512×512 canvas,
   using a similarity transform (rotate, scale, translate) that levels the eye line. The crop leaves
   room for hair and some background. Then `fitFaceTransform` zooms about the eye midpoint: it zooms
   in as far as needed to keep the plate's ellipse (inscribed in the canvas) inside the camera frame,
   but every face-oval point must stay inside the square inset by 4% (0.04–0.96). The oval limit
   wins, and may mean zooming out. Warn if the nose tip is more than 0.06 from the centre line.
4. **Oval:** `FaceLandmarker.FACE_LANDMARKS_FACE_OVAL` is a list of `{ start, end }` **edges**, not an
   ordered loop. `orderOvalLoop` builds an adjacency map, starts at any index and follows unvisited
   neighbours until it returns to the start. The oval is used only for the fit in step 3 and the skin
   colour in step 5. It does not cut out the photo.
5. **Compose:** `composeCanonical` makes an **opaque** canvas: the whole aligned photo, with hair and
   background, over the mean colour inside the oval. That colour shows only where the camera frame
   ends. This canvas is the helmet texture, and the one encoded and sent online.
6. **Texture:** the canvas becomes the `CanvasTexture`. Preview on the helmet with retake.

The **preview** is mirrored; the **texture** is not, so others see the face as it looks to them.
Encoding for network transfer is in [MULTIPLAYER.md](MULTIPLAYER.md#6-face-transfer).
In Endless, the AI's helmet shows **the player's own** face. With no camera (dev), `DummyFaceSource`
supplies generated faces.

## 6. State machine

The match engine owns authoritative state (lives, roles, counters, score, round number). The client
round controller owns presentation phases. Both are plain TypeScript with explicit events.

```ts
type Phase =
  | 'LOBBY' | 'READY' | 'BEAT_COUNTDOWN' | 'ACTIVE_WINDOW' | 'LOCK_IN'
  | 'RESOLVE' | 'HIT_FEEDBACK' | 'ROLE_SWAP' | 'VOID' | 'PAUSED' | 'MATCH_OVER';
```

| From | Event / guard | To |
|---|---|---|
| `LOBBY` | Endless: face and calibration (or keyboard mode) ready; Versus: both pressed Ready | `READY` |
| `READY` | Round scheduled (needs every side ready) and the clock reaches `T0 − 3·beatMs` | `BEAT_COUNTDOWN` |
| `BEAT_COUNTDOWN` | Clock reaches `T0` | `ACTIVE_WINDOW` |
| `ACTIVE_WINDOW` | Clock reaches `T0 + 300` | `LOCK_IN` |
| `LOCK_IN` | Round result arrives (never before the local reading is final) | `RESOLVE` or `VOID` |
| `RESOLVE` | Reveal done, `HIT` | `HIT_FEEDBACK` |
| `RESOLVE` | Reveal done, Versus, `SAFE` or `FORFEIT` | `ROLE_SWAP` |
| `RESOLVE` | Reveal done, Endless, `SAFE` or `FORFEIT` | `READY` |
| `HIT_FEEDBACK` | Done; match continues | `READY` |
| `HIT_FEEDBACK` | Done; match over | `MATCH_OVER` |
| `ROLE_SWAP` | Done; match continues | `READY` |
| `ROLE_SWAP` | Done; round cap decided the match | `MATCH_OVER` |
| `VOID` | Notice done | `READY`, or `PAUSED` when the result says `recalibrate` |
| `VOID` | Notice done; anti-stall ended the match | `MATCH_OVER` |
| any in-match | Pause (Endless) or recalibration | `PAUSED` |
| `PAUSED` | Resume | `READY` |
| any | Leave, ready-limit forfeit or abandonment (a dropped connection) | `MATCH_OVER` |
| `MATCH_OVER` | Play again / rematch accepted / exit | `READY` / `READY` / `LOBBY` |

The final hit passes through `HIT_FEEDBACK` so the knockout is shown. Events carry `roundId`; stale
events are ignored. An Endless pause discards the open round without counting anything; the same
`roundId` is scheduled again after resume.

## 7. Interfaces

These are the contracts. Use these names exactly.

### 7.1 Engine types (`src/engine/types.ts`)

```ts
export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
export const DIRECTIONS: readonly Direction[] = ['UP', 'DOWN', 'LEFT', 'RIGHT']; // fixed order
export type DirectionState = Direction | 'NEUTRAL';
export type Role = 'ATTACKER' | 'DEFENDER';
export type Seat = 0 | 1;                     // Endless: player 0, AI 1
export type SeatPair<T> = [T, T];
export type MatchMode = 'ENDLESS' | 'VERSUS';

export interface DirectionSample {
  tMs: number;              // capture time, performance.now() domain
  tracked: boolean;         // false: no face; state is 'NEUTRAL' and must be ignored
  state: DirectionState;
}

export type NeutralReason = 'NO_TURN' | 'FALSE_START';
export type ReadingVoidReason = 'TRACKING_LOST' | 'TAB_HIDDEN' | 'SCHEDULE_MISSED';
export type VoidReason = ReadingVoidReason | 'NET_TIMEOUT' | 'DISCONNECT' | 'FALSE_START_WARNING';

export type RoundReading =
  | { kind: 'DIRECTION'; direction: Direction; onsetMs: number } // onset relative to T0
  | { kind: 'NEUTRAL'; reason: NeutralReason }
  | { kind: 'VOID'; reason: ReadingVoidReason };

export interface VoidCause { seat: Seat; reason: VoidReason }

export type RoundOutcome =
  | { kind: 'HIT' | 'SAFE' | 'FORFEIT'; lifeLostSeat: Seat | null }
  | { kind: 'VOID'; causes: VoidCause[] };      // in seat order

export type MatchOverReason =
  | 'LIVES' | 'ROUND_CAP' | 'SUDDEN_DEATH' | 'FORFEIT_LEAVE'
  | 'FORFEIT_DISCONNECT' | 'FORFEIT_STALL' | 'ABANDONED';
export interface MatchOver { winnerSeat: Seat | null; reason: MatchOverReason }

export interface MatchState {
  mode: MatchMode;
  roundId: number;                 // id of the next round; starts at 1; +1 after every round
  attackerSeat: Seat;              // Endless: always 1
  lives: SeatPair<number>;
  falseStartWarned: SeatPair<boolean>;
  voidConsecutive: SeatPair<number>;
  voidTotal: SeatPair<number>;
  resolvedRounds: number;
  suddenDeath: boolean;            // Versus only
  score: number;                   // Endless: the player's dodges; Versus: 0
  over: MatchOver | null;
}

export interface RoundWindow { roundId: number; role: Role; t0Ms: number; timing: TimingConfig }
export interface RoundResolution { state: MatchState; outcome: RoundOutcome; recalibrate: boolean }
```

### 7.2 Config objects

"One home for timing": every number lives in one of these objects, never inline.

| Object | File | Holds | Defaults listed in |
|---|---|---|---|
| `TimingConfig`, `DEFAULT_TIMING` | `src/engine/config.ts` | Round timeline and judging | [GAME_DESIGN §4](GAME_DESIGN.md#4-round-timeline) |
| `RulesConfig`, `DEFAULT_RULES` | `src/engine/config.ts` | Lives, caps, void limits, Endless ramp | [GAME_DESIGN §2](GAME_DESIGN.md#2-modes-and-core-loop) |
| `NetConfig`, `DEFAULT_NET` | `src/protocol/config.ts` | Clock sync, heartbeats, ready limit, limits | [MULTIPLAYER §10](MULTIPLAYER.md#10-netconfig) |
| `TrackingConfig`, `DEFAULT_TRACKING` | `src/input/webcam/config.ts` | Classifier, smoothing, calibration, capture gate | Table below |
| `QualityConfig`, `DEFAULT_QUALITY` | `src/scene/quality.ts` | Slow-device fallback | §9 |

Type every object with `readonly` fields and export the defaults with `as const satisfies`.

| `TrackingConfig` key | Default |
|---|---|
| `cameraLatencyMs` | 60 |
| `enter` / `exit` | 1.0 / 0.6 |
| `defaultYawDeg` / `defaultPitchDeg` | 18 / 12 |
| `yawClampDeg` / `pitchClampDeg` | [12, 30] / [8, 22] |
| `thresholdFactor` | 0.6 (of the calibrated peak) |
| `neutralHoldMs` / `neutralSpreadMaxDeg` | 1500 / 2 |
| `neutralSpreadFraction` / `neutralGapMs` | 0.95 / 150 |
| `turnStartDeg` / `turnReturnFraction` | 5 / 0.5 |
| `driftMaxDeg` / `driftMaxDegPerS` | 5 / 0.5 |
| `noFaceMs` | 500 (without a tracked frame: `NO_FACE`) |
| `fpsWindowMs` / `minFps` | 2000 / 24 (rolling rate under it: `LOW_FPS`, once a full window has passed) |
| `oneEuro` | `{ minCutoff: 1.0, beta: 0.05, dCutoff: 1.0 }`: starting values; tune with the dev overlay |
| `captureGate` | `{ maxYawDeg: 8, maxPitchDeg: 8, maxRollDeg: 12, minEyeDistancePx: 90, minMeanLuma: 60, maxCentreOffset: 0.15 }` (`minMeanLuma` is a starting value, 0–255; `maxCentreOffset`: eye midpoint from the frame centre, per axis, as a frame fraction) |
| `captureCountMs` | 700 (each count of the 3-2-1 snap) |
| `testHoldStillMs` | 5000 |

### 7.3 Input, host and round lifecycle

```ts
// src/input/DirectionInputProvider.ts
type InputHealth = 'OK' | 'NO_FACE' | 'LOW_FPS' | 'NEEDS_CALIBRATION' | 'ERROR';
// DirectionInputProvider may also offer fault(): InputFault, the reason for 'ERROR'.

interface DirectionInputProvider {
  readonly id: string;
  readonly capabilities: { roles: Role[]; needsCamera: boolean; needsCalibration: boolean };
  start(): Promise<void>;
  stop(): void;
  onSample(cb: (s: DirectionSample) => void): () => void;
  onHealth(cb: (h: InputHealth) => void): () => void;
  readRound(w: RoundWindow, signal: AbortSignal): Promise<RoundReading>;
}
type InputByRole = Record<Role, DirectionInputProvider>;

// src/match/clock.ts
interface Clock { now(): number }                                   // performance.now() domain
interface Scheduler { at(tMs: number, cb: () => void): () => void } // returns cancel

// src/match/MatchHost.ts
type HostEvent =
  | { type: 'ROUND_SCHEDULED'; roundId: number; t0Ms: number; attackerSeat: Seat; timing: TimingConfig }
  | { type: 'ROUND_RESULT'; roundId: number; readings: SeatPair<RoundReading | null>;
      outcome: RoundOutcome; state: MatchState; recalibrate: boolean }
  | { type: 'PAUSED'; reason: 'USER' | 'RECALIBRATE' }
  | { type: 'RESUMED'; state: MatchState }
  // immediate: the match ended outside a round result, so no result phases play first
  | { type: 'MATCH_OVER'; over: MatchOver; state: MatchState; immediate?: boolean }
  | { type: 'ERROR'; code: string; fatal: boolean };

interface MatchHost {                  // implemented locally and over the network
  readonly mySeat: Seat;
  subscribe(cb: (e: HostEvent) => void): () => void;
  markReady(roundId: number): void;
  submit(roundId: number, reading: RoundReading): void;
  pause(): void;                       // Endless only; no-op online
  resume(): void;                      // Endless only (also after recalibration)
  rematch(): void;                     // Endless: play again
  leave(): void;
}
```

Webcam health, highest priority first: `ERROR`, `NEEDS_CALIBRATION` (no neutral this session),
`NO_FACE`, `LOW_FPS`, `OK`.

**`readRound` contract.** The round controller calls it as soon as the round is scheduled (at least
three beats before `T0`), so the provider keeps every frame from then on in its `SampleBuffer`
(capacity 512 frames). It resolves when the first frame captured after `T0 + 450` arrives, or at
wall clock `T0 + 450 + lateFrameGraceMs`, whichever is first. Then it returns
`judgeWindow(framesSoFar, w)`. If `signal` aborts, it rejects with an `AbortError`.
Examples: TEST_VECTORS §2 (RD).

**Round controller** (`src/match/roundController.ts`), per round:

1. `READY`: watch provider samples. After `readyHoldMs` of continuous tracked `NEUTRAL`, call
   `host.markReady(roundId)`. After `readyPromptMs`, show the "face front" prompt.
2. On `ROUND_SCHEDULED`: build the `RoundWindow` (role from `attackerSeat` and `mySeat`), call
   `readRound`, and schedule the beat sounds. Online (`voidLateSchedule`), if `now > t0Ms − 3·beatMs`
   already, submit `VOID / SCHEDULE_MISSED` instead.
3. Derive the phase from `phaseAt(now, t0Ms, timing)` on every tick; never count timers.
4. If the page becomes hidden between `T0 − 3·beatMs` and `T0 + 450`, abort the read and submit
   `VOID / TAB_HIDDEN`.
5. When the reading is final, show the player's own lock at once and call `host.submit`.
6. On `ROUND_RESULT`, play the result phases from §6, then go back to step 1.

`setHeld(true)` stops `markReady` while a calibration is open over the match.

**`LocalMatchHost`** (Endless):

- Creates the match with `createMatch('ENDLESS', 1)`, a seeded `Rng`, and an empty dodge history.
- On `markReady(roundId)` for the current round: compute `timing = timingForRound(DEFAULT_TIMING,
  state)`, then **commit the AI first**: `aiChoose(history, state.score, rng)` gives the AI's
  `DIRECTION` reading (onset 0). Only then emit `ROUND_SCHEDULED` with
  `t0Ms = clock.now() + localScheduleLeadMs + 3·timing.beatMs`.
- On `submit(roundId, reading)` for the current round: `resolveRound(state, [reading, aiReading])`,
  update the history with `appendDodge`, emit `ROUND_RESULT`, then `PAUSED` (reason `RECALIBRATE`)
  if `recalibrate`, or `MATCH_OVER` if `over`. Ignore other `roundId`s.
- The best score is saved by the session layer on `MATCH_OVER`, not by the host.
- `RemoteMatchHost` (Phase 5) only relays referee messages and never resolves a round itself. On
  `subscribe` it replays the current match as `RESUMED`.

### 7.4 Module map

These are the files and exports that task cards refer to. Add new files freely, but do not rename
these.

| File | Exports | Phase |
|---|---|---|
| `src/engine/types.ts` | all types in §7.1, `DIRECTIONS` | 1 |
| `src/engine/config.ts` | `TimingConfig`, `RulesConfig`, `DEFAULT_TIMING`, `DEFAULT_RULES`, `timingForRound(base, state, rules?)`, `difficultyStep(score, rules?)`, `predictorWeight(score, rules?)` | 1 |
| `src/engine/rng.ts` | `Rng { next(): number; state(): number }`, `createRng(seed)`, `rngFromState(state)` | 1 |
| `src/engine/judgeWindow.ts` | `judgeWindow(samples, window): RoundReading` | 1 |
| `src/engine/match.ts` | `createMatch(mode, firstAttacker, rules?)`, `resolveRound(state, readings, rules?)`, `applyVoid(state, causes, rules?)`, `resumeAfterRecalibration(state)`, `endMatch(state, over)`, `roleOf(state, seat)` | 1 |
| `src/engine/ai.ts` | `predictDodge(history)`, `aiChoose(history, score, rng, rules?)`, `appendDodge(history, outcome, playerReading)` | 1 |
| `src/engine/index.ts` | re-exports the above | 1 |
| `src/match/clock.ts` | `Clock`, `Scheduler`, `performanceClock`, `timeoutScheduler` | 1 |
| `src/match/phases.ts` | `Phase`, `phaseAt(now, t0Ms, timing)` | 1 |
| `src/match/MatchHost.ts` | `MatchHost`, `HostEvent` | 1 |
| `src/match/LocalMatchHost.ts` | `createLocalMatchHost({ seed, clock })` | 1 |
| `src/match/roundController.ts` | `createRoundController({ host, input, clock, scheduler, audio? })` | 1 |
| `src/input/DirectionInputProvider.ts` | `DirectionInputProvider`, `InputHealth`, `InputByRole` | 1 |
| `src/input/sampleBuffer.ts` | `SampleBuffer` (ring buffer; `push`, `since(tMs)`) | 1 |
| `src/input/dev/KeyboardProvider.ts` | `createKeyboardProvider({ clock, scheduler })` (dev only) | 1 |
| `src/audio/beatScheduler.ts` | `createBeatScheduler(ctx)`, `scheduleRoundBeats(t0Ms, timing)` | 1 |
| `src/audio/sfx.ts` | one function per sound in [UI §6](UI_AND_THEME.md#6-audio) | 1 (clicks), 4 |
| `src/audio/audioContext.ts`, `play.ts`, `gameSounds.ts` | `getAudioContext()`, `getSfxOutput()`, `playSound(sound)`, `bindGameSounds()` | 1, 4 |
| `src/ui/kit/*.tsx` | one component per row of [UI §3](UI_AND_THEME.md#3-ui-kit-srcuikit), plus `Page`, `MuteButton`, `LiveRegion` | 4 |
| `src/ui/hud/*.tsx` | `TopBar`, `Countdown`, `Reveal`, `SelfView`, `BeatLines`, `EdgePulse`, `StarBurst` | 4 |
| `src/scene/Effects.tsx`, `CameraShake.tsx`, `shake.ts`, `FitCamera.tsx`, `ArBackdrop.tsx` | particles, `createShake()`, camera distance for narrow views, mirrored camera video | 4 |
| `src/stores/matchStore.ts`, `sessionStore.ts`, `settingsStore.ts` | `useMatchStore`, `useSessionStore`, `useSettingsStore` | 1 |
| `src/scene/quality.ts`, `QualityMonitor.tsx` | `createFrameMonitor(cfg)`, `useQualityStore`, `stepQualityDown()`, `useEffectsEnabled()` | 6 |
| `src/scene/directionRotation.ts` | `directionToRotation(dir)`, `directionToFingerRotation(dir)` | 2 |
| `src/scene/headAnimator.ts` | `createHeadAnimator()`: `trigger(clip, dir?)`, `update(dtMs): HeadPose` | 2 |
| `src/scene/GameCanvas.tsx`, `Helmet.tsx`, `FacePlate.tsx`, `PointerFinger.tsx`, `Arena.tsx` | components | 2 |
| `src/face/FaceSource.ts` | `FaceSource`, `FaceAsset` | 2 |
| `src/face/dev/DummyFaceSource.ts` | `createDummyFaceSource()` (dev only) | 2 |
| `src/vision/camera.ts` | `openCamera()`, `stopCamera()` | 2 |
| `src/vision/faceLandmarker.ts` | `loadFaceLandmarker(): Promise<LoadedFaceLandmarker>` (landmarker and connection lists; lazy, GPU→CPU) | 2 |
| `src/vision/frameLoop.ts` | `startFrameLoop(video, onFrame): () => void` | 2 |
| `src/input/webcam/pose.ts` | `matrixToRotation(data)`, `poseFromRotation(R, Rneutral): { yawDeg, pitchDeg, rollDeg }` | 2 |
| `src/face/align.ts`, `oval.ts`, `compose.ts` | `eyeAlignTransform()`, `fitFaceTransform()`, `orderOvalLoop(edges)`, `composeCanonical()` | 2 |
| `src/input/webcam/config.ts` | `TrackingConfig`, `DEFAULT_TRACKING` | 3 |
| `src/input/webcam/oneEuro.ts`, `classifier.ts`, `calibration.ts` | `createOneEuroFilter()`, `createClassifier(cfg)`, `computeThresholds()`, `neutralFromSamples()` | 3 |
| `src/input/webcam/WebcamHeadTracker.ts` | `createWebcamHeadTracker(deps): DirectionInputProvider` | 3 |
| `src/protocol/config.ts`, `messages.ts`, `schemas.ts` | `NetConfig`, `DEFAULT_NET`, message and `Link` types, `parseClientMsg`, `parseServerMsg` | 5 |
| `src/protocol/faceCheck.ts` | `checkFaceBytes(bytes, meta)` | 5 |
| `src/face/encode.ts`, `stockAvatar.ts` | `encodeFace(canvas): Promise<EncodedFace>`, `decodeFace(bytes, meta): Promise<FaceAsset>`, `createStockAvatar()` | 5 |
| `src/net/socket.ts`, `link.ts`, `clockSync.ts` | `hostRoom(opts)`, `connectRoom(code, opts)`, `createRoomSocket(link)`, `createLoopback()`, `createClockSync(socket, clock, scheduler)` | 5 |
| `src/match/referee.ts` | `createReferee({ code, clock, scheduler, seed })` | 5 |
| `src/match/RemoteMatchHost.ts` | `createRemoteMatchHost(socket, clockSync)` | 5 |
| `src/match/onlineSession.ts` | `createOnlineSession(options)` | 5 |
| `src/net/dev/delayLink.ts` | `delayLink(link, { delayMs, jitterMs })` (dev only) | 5 |
| `scripts/copy-mediapipe.mjs`, `scripts/check-dev-exclusion.mjs` | npm script helpers | 0 / 1 |

### 7.5 KIV: hand-pointing input (design only)

Not to be confused with the on-screen pointing finger (§4), which is just display. A future
`HandPointProvider` uses MediaPipe Hand Landmarker, classifies the index-finger vector into the same
`DirectionSample`, declares `roles: ['ATTACKER']`, and supplies its own calibration. Assign it through
`InputByRole`. Engine and protocol do not change. Before shipping it, check its latency against head
tracking and the cost of running two models.

### 7.6 Dev keyboard mode (Phase 1)

Enabled by `VITE_INPUT_MODE=keyboard` in `.env.development.local`.

- `KeyboardProvider` emits a synthetic tracked frame every 16 ms (from the injected `Scheduler`):
  the held arrow key's direction, or `NEUTRAL`. `readRound` uses `judgeWindow`, like the webcam
  path. `DummyFaceSource` supplies distinct faces for each tab. No camera or MediaPipe is loaded.
- **Pre-arm:** only the focused window receives keys. An arrow pressed during `READY` or the
  countdown is stored and emitted from `T0 + 100` for 200 ms. This lets one developer arm each
  window in turn.
- Dev shortcuts: `F` emits the armed (or `LEFT`) direction from `T0 − 300` for 100 ms (false start);
  `T` marks every frame of the current round untracked (tracking loss).
- Optional `?bot=random` makes one window arm a random arrow each round and press Ready and Rematch
  by itself (Phase 5).
- Optional `?netdelay=250&jitter=50` delays that window's PeerJS messages by `netdelay` ms plus 0 to
  `jitter` ms in each direction, keeping their order, so the round trip grows by about twice that. On
  the host it delays the guest's link, not the host's own loopback (Phase 5).
- Keep both windows **visible**. Hidden tabs are throttled and trigger `TAB_HIDDEN`.
- **Exclusion from production:** load dev modules only through
  `if (import.meta.env.DEV) { await import('../input/dev/KeyboardProvider') }`. Each dev module runs
  `console.info('__LOOKAWAY_DEV_ONLY__ <name>')` at load (a side effect, so it cannot be
  tree-shaken). `scripts/check-dev-exclusion.mjs` fails if any file in `dist/` contains
  `__LOOKAWAY_DEV_ONLY__`; it runs after `build` locally and in CI.

## 8. State and persistence

| Store | Holds | Persisted |
|---|---|---|
| `sessionStore` | screen, mode, own face handle | no |
| `onlineStore` | name, avatar choice, room view, connection, opponent face handle | no |
| `matchStore` | phase, roles, lives, score, round, last result | no |
| `settingsStore` | mute, volume, reduced motion, AR toggle, calibration, best score | `localStorage` |

Face images are never written to storage. Version persisted data and discard invalid values.
Screens are switched by `sessionStore.screen`; there is no router library. An online room code
arrives as `?room=CODE` (works under the Pages sub-path and its `404.html` fallback).

## 9. Errors and performance

| Failure | Response |
|---|---|
| Permission denied / dismissed | Explain how to re-enable; retry |
| No camera / camera in use / unplugged | Specific message; retry or reselect; void the active round |
| Insecure context or unsupported browser | Explain before requesting the camera |
| Model or WASM load failure | Retry; GPU to CPU fallback |
| WebGL unavailable or context lost | Plain message and reload |
| Part of the app cannot be downloaded (offline, or a newer release) | Plain message and reload. If it is only the 3D view, the game goes on |

Performance targets are in [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md#targets). Avoid per-frame
allocations, use a low-cost outline and few lights, and avoid heavy post-processing. If frames drop,
lower pixel ratio and effects before inference rate.

**Content Security Policy:** a `<meta>` tag added to builds only (`vite.config.ts`). It allows this
site, `'wasm-unsafe-eval'` and the PeerJS broker. It deliberately blocks the usage log that
`@mediapipe/tasks-vision` tries to send to `odml.pa.googleapis.com`; the console shows the refusal.
Check it with `npm run build` and `npm run preview`, not with the dev server.

**Quality fallback** (settled on 2026-11-28 by the project owner; `QualityConfig`, §7.2). Each 3D
view measures its frame times over 2 s windows, skipping its first 3 s and any frame over 250 ms (a
hidden tab). Two windows in a row with a p95 over 22 ms step quality down once; so does each
`LOW_FPS` input warning. Level 1 caps the device pixel ratio at 1. Level 2 also drops the arena
sparkles, dodge sparkle, confetti, speed lines, star burst and camera shake. Dizzy stars, beat
numerals, the edge pulse and sound stay. Quality never steps up until a reload, and the inference
rate is never lowered.
