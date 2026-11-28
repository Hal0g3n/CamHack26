# Architecture

Rules and timing: [GAME_DESIGN.md](GAME_DESIGN.md). Network protocol: [MULTIPLAYER.md](MULTIPLAYER.md).

## 1. Stack

React 19, TypeScript (strict), Vite, Tailwind CSS v4, `three` with `@react-three/fiber` v9 and
`@react-three/drei` v10, Zustand, `@mediapipe/tasks-vision`, Vitest. Server: Cloudflare Workers and
Durable Objects. Confirm compatible versions when scaffolding, then pin them in the lockfile.

## 2. Layers and directory map

```
src/
  engine/      Pure TS: types, rules, TimingConfig, judgeWindow, AI, seeded RNG
  protocol/    Message types and runtime validators (shared with server)
  match/       MatchHost, LocalMatchHost, RemoteMatchHost, round controller (client phases)
  input/       DirectionInputProvider; webcam/ (tracker, pose, classifier, calibration); dev/
  vision/      MediaPipe loader, camera stream, frame loop
  face/        FaceSource, capture, alignment, mask, encode; dev/ dummy face
  scene/       R3F canvas, Helmet, FacePlate, HeadAnimator, Arena, ArBackdrop, Effects
  audio/       AudioContext, beat scheduler, synth SFX
  stores/      Zustand: session, match, settings
  ui/          screens/, hud/, kit/
  styles/      theme.css
  app/         App shell, screen routing, lazy boundaries
server/        Worker entry and MatchRoom Durable Object
public/        mediapipe/ (self-hosted WASM and model)
tests/         fixtures/ (pose and landmark recordings); unit tests sit beside source
docs/
```

**Dependency rules**

- `engine/` imports nothing from the app, DOM, React, Three or MediaPipe. It reads no wall clock and calls no `Math.random`; time and RNG are passed in.
- `protocol/` depends only on `engine/` types.
- `server/` imports only `engine/` and `protocol/`.
- `scene/` and `ui/` observe stores and events. They never decide outcomes.
- `match/` sees input only through `DirectionInputProvider`.

## 3. Runtime loops

| Loop | Driver | Writes to | React renders |
|---|---|---|---|
| Inference | `requestVideoFrameCallback` (fallback `requestAnimationFrame`, skipping repeated frames) | ring buffer, provider subscribers | none per frame |
| Render | R3F `useFrame` | Three objects through refs | none per frame |
| Beat | AudioContext look-ahead scheduler plus `performance.now` deadlines | phase events | only on phase changes |

- Pass per-frame values through refs, mutable buffers or `store.subscribe` / `getState()`.
- React state changes only on discrete events: screen, phase, lives, role, health, settings.
- HUD parts that move every frame (live arrow) update the DOM through a ref.
- Phase changes are derived from timestamps, so a late timer cannot shift the window.
- `performance.now()` is the common client time base. Map to the audio clock with `getOutputTimestamp()`, with `currentTime` plus output latency as the fallback.

## 4. 3D pipeline

```
<Canvas>
  <Backdrop>        Arena | ArBackdrop (toggle)
  <HeadRig>         position and animation transforms
     <HelmetShell/> <OutlineHull/> <FacePlate texture/> <DizzyStars/>
  <ImpactFx/> <Lights/> <CameraShake/>
```

- **Geometry:** a procedural shell with a front opening, and a face plate cut from a subdivided ellipsoid cap. No external model is required.
- **UV projection:** front planar projection. Each vertex gets `u = (x - minX) / width`, `v = (y - minY) / height`, computed once. Every captured face uses the same canonical layout, so one UV set fits all.
- **Texture:** `CanvasTexture` with sRGB colour space, mipmaps and clamp-to-edge. Set `needsUpdate` only when the face changes. The material is transparent with the feathered mask in alpha, over a skin-toned backing colour sampled from the face.
- **HeadAnimator:** a small state machine for the animations in [UI_AND_THEME.md](UI_AND_THEME.md#41-head-animations). It layers a base pose, additive bob and one-shot clips using damped springs in `useFrame`.
- **Mirroring:** only `HeadAnimator` maps a direction to rotation. For a head facing the camera (+Z):

| Direction (player's own) | Rotation |
|---|---|
| `LEFT` (screen-left) | `rotation.y = -35°` |
| `RIGHT` | `rotation.y = +35°` |
| `UP` | `rotation.x = -25°` |
| `DOWN` | `rotation.x = +25°` |

- **AR backdrop:** a mirrored `VideoTexture` from the existing camera stream, or a CSS-mirrored `<video>` behind a transparent canvas. Pick the cheaper one in Phase 6. Default off; local only.
- **Lifecycle:** dispose geometry, materials, textures and `ImageBitmap`s on change or unmount. Handle WebGL context loss with a reload prompt. Cap device pixel ratio at 2.

## 5. Vision pipeline

### 5.1 Loading and camera

- Self-host the WASM files and `face_landmarker.task` under `public/mediapipe/`. The WASM must match the installed package version. Record model source, version and licence.
- Lazy-load on first camera need, with a progress UI.
- Create with the GPU delegate; fall back to CPU on failure. `runningMode: 'VIDEO'`, `numFaces: 1`, `outputFacialTransformationMatrixes: true`.
- `getUserMedia({ video: { width: 640, height: 480, frameRate: 30, facingMode: 'user' }, audio: false })` as ideal constraints. Needs HTTPS or localhost.
- One shared camera stream. Stop all tracks when leaving camera screens.
- Pass strictly increasing timestamps to `detectForVideo`.
- **Privacy invariant:** frames, landmarks and pose samples stay on the device. No analytics or error report may include them.
- Inference starts on the main thread behind a `FaceTracker` adapter. Move it to a worker if Phase 2 misses its budget; verify that tasks-vision loads in the chosen worker type first.

### 5.2 Frame timestamps

Use `requestVideoFrameCallback` metadata `captureTime` when present. It is not available everywhere;
otherwise use the presentation time minus `cameraLatencyMs` (default 60). Judge windows by this
**capture** time, not the time inference finished.

### 5.3 Head pose and classification

1. Read the 4×4 facial transformation matrix (check element order) and take its rotation `R`.
2. Relative rotation: `Rrel = transpose(Rneutral) * R`.
3. With forward vector `f = Rrel * (0,0,1)`: `yaw = atan2(f.x, f.z)`, `pitch = atan2(f.y, hypot(f.x, f.z))`.
4. Normalise signs in one adapter: **+yaw = player's right, +pitch = up**. Confirm the signs with recorded fixtures; do not assume them. Preview mirroring must not affect them.
5. Apply light One Euro smoothing, tuned for low lag.
6. Normalise each axis: `n = angle / threshold` for that side.

| Classifier rule | Default |
|---|---|
| Enter a direction | dominant `abs(n) ≥ 1.0` |
| Leave it (hysteresis) | both `abs(n) < 0.6` |
| Dominance | larger `abs(n)` at least 1.25 × the smaller, otherwise `NEUTRAL` (flag as diagonal) |
| Direct switch | only after passing through `NEUTRAL`, or a clearly dominant opposite direction |

Roll is ignored for direction.

### 5.4 Calibration

| Step | Action | Result |
|---|---|---|
| 1 Framing | Face inside reticle, adequate size and light | Gate |
| 2 Neutral | Look at the screen for 1.5 s | Median rotation; retry if spread exceeds 2° |
| 3 Four turns | Turn comfortably each way, then return | Peak per direction |
| 4 Thresholds | `clamp(0.6 × peak, min, max)` | Yaw 12–30° per side; pitch 8–22° per side |
| 5 Test | Live arrow; hit each prompted direction; hold still 5 s | Pass, or retune with sliders |
| 6 Practice | Beats with timing feedback | Optional |

Defaults before calibration: yaw 18°, pitch 12°. If a peak is too small to clear the minimum, ask the
player to retry and suggest raising or lowering the camera. During `READY` only, slow drift
correction may move neutral by up to 5° in total while the head is within the exit band. Persist
calibration locally, but confirm neutral at each session.

### 5.5 Face capture and projection

1. **Viewfinder:** mirrored preview with a reticle. Enable capture when exactly one face is centred, |yaw| and |pitch| are under 8°, roll is under 12°, the eye distance is at least 90 source px, and brightness is acceptable.
2. **Snapshot:** take the **unmirrored** raw frame and run landmarks on that exact frame.
3. **Align:** find both eye centres. Apply a similarity transform that levels the eye line and puts the eyes at (0.36, 0.42) and (0.64, 0.42) on a 512×512 canvas. If the face oval leaves a 4% margin, shrink uniformly to fit. Use the nose to check centring.
4. **Mask:** build the polygon from `FaceLandmarker.FACE_LANDMARKS_FACE_OVAL`, ordered into a loop and stored in 0–1 canvas coordinates. Fill outside it with the average skin colour, removing the background.
5. **Feather:** draw alpha with a blurred polygon (about 12 px), inset so no background shows. Check canvas filter support, with a multi-pass fallback.
6. **Texture:** the composed canvas becomes the `CanvasTexture`. Preview on the helmet with retake.

The **preview** is mirrored; the **texture** is not, so others see the face as it looks to them.
Encoding for network transfer is in [MULTIPLAYER.md](MULTIPLAYER.md#6-face-texture-transfer).
The AI uses an original built-in face.

## 6. State machine

The match engine owns authoritative state (lives, roles, counters, round number). A client round
controller owns presentation phases. Both are plain TypeScript with explicit events.

```ts
type Phase =
  | 'LOBBY' | 'READY' | 'BEAT_COUNTDOWN' | 'ACTIVE_WINDOW' | 'LOCK_IN'
  | 'RESOLVE' | 'HIT_FEEDBACK' | 'ROLE_SWAP' | 'VOID' | 'PAUSED' | 'MATCH_OVER';
```

| From | Event / guard | To |
|---|---|---|
| `LOBBY` | Both faces and calibrations ready; start | `READY` |
| `READY` | Round scheduled (needs every side ready) | `BEAT_COUNTDOWN` |
| `BEAT_COUNTDOWN` | Clock reaches `T0` | `ACTIVE_WINDOW` |
| `ACTIVE_WINDOW` | Clock reaches `T0 + 300` | `LOCK_IN` |
| `LOCK_IN` | Round result arrives (never before the local drain ends) | `RESOLVE` or `VOID` |
| `RESOLVE` | Reveal done, a life was lost, match continues | `HIT_FEEDBACK` |
| `RESOLVE` | Reveal done, `SAFE`, or `FORFEIT` with no life lost | `ROLE_SWAP` |
| `HIT_FEEDBACK` | Done; match continues | `READY` |
| `HIT_FEEDBACK` | Done; match decided | `MATCH_OVER` |
| `ROLE_SWAP` | Done; match continues | `READY` |
| `ROLE_SWAP` | Done; round cap decides the match | `MATCH_OVER` |
| `VOID` | Notice done | `READY` (or `PAUSED` to recalibrate) |
| any in-match | Pause, disconnect or recalibration | `PAUSED` |
| `PAUSED` | Resume; unresolved round was voided | `READY` |
| any | Forfeit, anti-stall limit or abandonment | `MATCH_OVER` |
| `MATCH_OVER` | Rematch accepted / exit | `READY` / `LOBBY` |

The final hit passes through `HIT_FEEDBACK` so the knockout is shown. A forfeit penalty also uses
`HIT_FEEDBACK`, and its roles still swap. Events carry `roundId`; stale events are ignored.

## 7. Interfaces

These are contracts, not final code.

```ts
type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
type DirectionState = Direction | 'NEUTRAL';
type Role = 'ATTACKER' | 'DEFENDER';

interface DirectionSample {
  tMs: number;              // capture time, performance.now() domain
  tracked: boolean;
  state: DirectionState;
  ambiguous?: boolean;      // diagonal margin
}

type RoundReading =
  | { kind: 'DIRECTION'; direction: Direction; onsetMs: number } // relative to T0
  | { kind: 'NEUTRAL'; reason: 'NO_TURN' | 'AMBIGUOUS' | 'FALSE_START' }
  | { kind: 'VOID'; reason: 'TRACKING_LOST' | 'TAB_HIDDEN' | 'SCHEDULE_MISSED' };

interface RoundWindow { roundId: number; role: Role; t0Ms: number; timing: TimingConfig; }

type InputHealth = 'OK' | 'NO_FACE' | 'LOW_FPS' | 'NEEDS_CALIBRATION' | 'ERROR';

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

interface FaceAsset {
  image: Blob;                          // canonical square, background removed
  size: 256 | 384 | 512;
  mime: 'image/webp' | 'image/jpeg';
  oval: [number, number][];             // 0–1 canvas coordinates
}
interface FaceSource { capture(): Promise<FaceAsset>; }

interface MatchHost {                   // implemented locally and over the network
  subscribe(cb: (e: HostEvent) => void): () => void;
  markReady(roundId: number): void;
  submit(roundId: number, reading: RoundReading): void;
  rematch(): void;
  leave(): void;
}
// HostEvent: ROUND_SCHEDULED | ROUND_RESULT | PAUSED | RESUMED | MATCH_OVER | ERROR
```

- Lock, false-start and void-by-tracking logic lives in one pure function, `judgeWindow(samples, window)` in `engine/`. Sample-based providers use it from `readRound`.
- `resolveRound(state, attacker, defender)` returns new state and outcome. `LocalMatchHost` and the server both call it.
- `LocalMatchHost` asks the AI to commit when it schedules a round. `RemoteMatchHost` only relays server results and never resolves a round itself.

### 7.1 KIV: finger pointing (design only)

A future `HandPointProvider` uses MediaPipe Hand Landmarker, classifies the index-finger vector into
the same `DirectionSample`, declares `roles: ['ATTACKER']`, and supplies its own calibration. Assign it
through `InputByRole`. Engine and protocol do not change. Before shipping it, check its latency
against head tracking and the cost of running two models.

### 7.2 KIV: dev keyboard mode

Enabled by `VITE_INPUT_MODE=keyboard` in `.env.development.local`.

- `KeyboardProvider` emits synthetic samples from the arrow keys. `DummyFaceSource` supplies distinct faces for each tab. No camera or MediaPipe is loaded.
- **Pre-arm:** only the focused window receives keys. An arrow pressed during `READY` or the countdown is stored and emitted at `T0 + 100`. This lets one developer arm each window in turn.
- Optional `?bot=random` auto-arms and readies one window. Dev shortcuts simulate early turns and tracking loss.
- Keep both windows **visible**. Hidden tabs are throttled and trigger `TAB_HIDDEN`.
- Resume tokens are per tab. Open a new tab; duplicating a tab copies `sessionStorage`.
- Load only through a dynamic import guarded by `import.meta.env.DEV`. CI checks that the production bundle contains no dev provider.

## 8. State and persistence

| Store | Holds | Persisted |
|---|---|---|
| `sessionStore` | screen, mode, room, connection, own and opponent face handles | per tab: resume token and own face |
| `matchStore` | phase, roles, lives, round, last result | no |
| `settingsStore` | mute, volume, reduced motion, AR toggle, calibration, AI tier | `localStorage` |

Face images are never written to `localStorage`. Version persisted data and discard invalid values.

## 9. Errors and performance

| Failure | Response |
|---|---|
| Permission denied / dismissed | Explain how to re-enable; retry |
| No camera / camera in use / unplugged | Specific message; retry or reselect; void the active round |
| Insecure context or unsupported browser | Explain before requesting the camera |
| Model or WASM load failure | Retry; GPU to CPU fallback |
| WebGL unavailable or context lost | Plain message and reload |

Performance targets are in [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md#targets). Avoid per-frame
allocations, use a low-cost outline and few lights, and avoid heavy post-processing. If frames drop,
lower pixel ratio and effects before inference rate.
