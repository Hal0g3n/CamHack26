# Implementation Plan

Do phases in order. A phase is done only when every exit criterion passes. Record measurements and
decisions in the pull request, and update [Open Decisions](GAME_DESIGN.md#7-open-decisions).

Specs: [Game](GAME_DESIGN.md) · [UI](UI_AND_THEME.md) · [Architecture](ARCHITECTURE.md) · [Multiplayer](MULTIPLAYER.md)

## Targets

These are goals to check, not measured results. Name the reference laptop and browser in Phase 0.

| Area | Target |
|---|---|
| Rendering | 60 fps in a match: p95 frame time ≤ 18 ms |
| Tracking | ≥ 24 inferences per second |
| Latency | p95 from frame availability to classified sample < 80 ms |
| Classifier | ≥ 95% correct over 20 trials per direction |
| Stability | No false direction during 60 s at rest |
| Sync | "LOOK!" skew between clients < 50 ms on an ordinary network |
| Face payload | ≤ 96 KB |
| Initial load | Title screen JS ≤ 200 KB gzip, with 3D and MediaPipe loaded later |

Browsers: current Chrome and Edge first, then Firefox and Safari. Test mobile Safari and Android
Chrome before claiming mobile support.

## Phase 0: Scaffolding and theme tokens

**Deliverables:** runnable app shell, tooling, folder layout and theme.

- [ ] Choose one toolchain. At planning time, WSL had no `node` and Windows had Node v24.13.0, with the repo on `/mnt/c`. Default: run commands from Windows. WSL use needs a Linux Node install and probably Vite polling for file changes
- [ ] Vite + React + strict TypeScript; Tailwind v4; R3F and drei; Zustand; Vitest; lint and format
- [ ] Scripts: `dev`, `build`, `preview`, `test`, `typecheck`, `lint`
- [ ] Directory map from [Architecture](ARCHITECTURE.md#2-layers-and-directory-map), with a lint rule enforcing `engine/` and `server/` imports
- [ ] `theme.css` tokens, self-hosted fonts, `.gitignore`, `.gitattributes` for line endings
- [ ] Dev-only style page and a spinning R3F placeholder

**Verify:** run all scripts from a fresh install; check tokens and fonts in the browser with no third-party requests.
**Exit:** `typecheck`, `lint`, `test` and `build` pass; paths containing spaces work.

## Phase 1: 3D helmet and face capture

**Deliverables:** a captured face on an animated helmet.

- [ ] Camera stream with basic permission errors
- [ ] Self-hosted MediaPipe assets with lazy loading and GPU→CPU fallback
- [ ] Viewfinder, reticle and capture gates
- [ ] Alignment, background removal, feathered mask, `CanvasTexture`, retake
- [ ] Procedural shell, face plate and front-projection UVs; outline; arena
- [ ] `HeadAnimator` with every clip, and a dev panel to trigger them
- [ ] `FaceSource` and `DummyFaceSource`
- [ ] Unit tests for alignment maths, oval ordering and direction-to-rotation mapping

**Verify:** capture with several faces, glasses, tilt and uneven light. Check that the texture is unmirrored (hold up text), no background shows, and 20 retakes do not grow GPU resources.
**Exit:** face fits the plate without manual adjustment in the test set; 60 fps with idle animation; `LEFT` snaps screen-left.

## Phase 2: Head-pose tracking and calibration

**Deliverables:** `WebcamHeadTracker` implementing `DirectionInputProvider`.

- [ ] Frame loop, capture timestamps and latency fallback
- [ ] Matrix-to-yaw/pitch adapter, smoothing, classifier with hysteresis and dominance
- [ ] Calibration flow, test step, sliders, persistence
- [ ] Health states and a dev overlay (fps, latency, angles, state)
- [ ] Consent-based fixture recorder storing **pose numbers only**; fixtures for signs, noise, flicks and diagonals
- [ ] Unit tests for pose maths and classifier

**Verify:** run the classifier, stability, fps and latency targets in bright, dim and backlit rooms, with high and low cameras. Measure with the 3D scene running. Confirm in the network panel that no camera data leaves.
**Exit:** targets pass on the reference laptop; axis signs confirmed by fixtures; main-thread or worker decision recorded.

## Phase 3: Core engine and single-player

**Deliverables:** a full playable solo match with plain UI.

- [ ] `TimingConfig`, `judgeWindow`, `resolveRound`, match state, seeded RNG
- [ ] Round controller with the [state machine](ARCHITECTURE.md#6-state-machine); `LocalMatchHost`
- [ ] Minimal audio-clock beat scheduler (clicks only)
- [ ] AI tiers, tells and escalation
- [ ] `KeyboardProvider` with pre-arm and bot; production exclusion check
- [ ] Practice mode with onset feedback

**Unit tests (fake clock, no browser):**
- [ ] Every row of the outcome table and every step of the resolution order
- [ ] Keep-attack on hit; swap on safe and forfeit
- [ ] Onsets at −601, −600, −101, −100, 0, +300 and +301; confirmation during drain
- [ ] One-sample flick, rapid reversal, diagonal
- [ ] First and second false start, including both sides at once
- [ ] Forfeit streak, reset, third-forfeit penalty including a knockout
- [ ] Tracking gap before and after lock; void counting; recalibration pause
- [ ] Round cap with a leader and with sudden death
- [ ] Every state transition; stale events ignored
- [ ] AI determinism and no access to current-round input; tier frequencies over many seeds

**Verify:** play complete matches at each tier with webcam and keyboard.
**Exit:** all tests pass.
**Playtest gate (before Phases 4 and 5):** with at least 5 people, each doing 20 beats after practice, at least 90% of deliberate turns lock correctly. If not, tune guidance, grace and latency offset, then consider a 400 ms window. Record the decision.

## Phase 4: UI, HUD and audio

**Deliverables:** the complete look, sound and accessibility for solo play.

- [ ] UI kit and all non-lobby screens
- [ ] HUD, hearts, role banners, reveal arrows, reason text
- [ ] Speed lines, particles, shake, role-swap and results effects
- [ ] All synthesised sounds, audio unlock, persistent mute and volume
- [ ] Reduced motion, live-region announcements, keyboard navigation
- [ ] AR backdrop toggle

**Verify:** play muted, with sound only plus numerals, in greyscale, with reduced motion and by keyboard in menus. Check contrast, flash limits, portrait and landscape.
**Exit:** every event in the sound table is wired; AA contrast for text; 60 fps holds during effects with tracking on; no Nintendo assets or names ship.

## Phase 5: Online 1v1

**Deliverables:** room-code play between two browsers.

- [ ] **First:** check current Cloudflare and `partyserver` docs and free-plan limits; note findings in [Multiplayer](MULTIPLAYER.md)
- [ ] Worker and `MatchRoom` sharing `engine/` and `protocol/`; local dev with one command
- [ ] Rooms, seats, tokens, limits, expiry
- [ ] Lobby, privacy notice, stock avatar, face encode and transfer
- [ ] Clock sync, scheduling, commits, deadlines, `RemoteMatchHost`
- [ ] Heartbeat, pause and grace, resume, refresh, forfeit, abandonment, rematch
- [ ] Persistence and alarms; dev delay/jitter wrapper
- [ ] Tests for [every protocol and recovery case](MULTIPLAYER.md#9-testing), plus invalid and oversized payloads
- [ ] Early preview deployment for HTTPS testing

**Verify:**
- [ ] Two visible windows in keyboard mode play a full match and rematch
- [ ] Two devices on different networks, including a hotspot and a campus network
- [ ] 100, 250 and 500 ms delay with jitter
- [ ] Close, refresh, hide, network off and server restart at each phase
- [ ] No early opponent reading in traffic
- [ ] Beat skew measured, for example by filming both screens and speakers at 120 fps or higher

**Exit:** 10 consecutive cross-network matches finish without desync; sync and payload targets pass; every disconnect row behaves as written; room data is deleted on expiry.

## Phase 6: Polish, optimisation and deployment

**Deliverables:** a public production build.

- [ ] Split bundles; lazy-load 3D and MediaPipe; cache versioned assets; check static asset size limits
- [ ] Profile frame time, allocations, GPU memory and thermals over a 10-minute session
- [ ] Quality fallback for slow devices
- [ ] All [error flows](ARCHITECTURE.md#9-errors-and-performance)
- [ ] `wrangler` config with Durable Object migration, static assets and security headers (including a CSP that allows WASM)
- [ ] CI: typecheck, lint, test, build, dev-code exclusion check
- [ ] Privacy text, licences and attributions, final original title, README
- [ ] Browser and device matrix

**Verify:** use a fresh profile on the production URL; deny then grant the camera; simulate model-load failure and context loss.
**Exit:** all targets pass or have a recorded exception; two outside players can finish a match using only the link and room code; rollback steps are documented.

## Later (not scheduled)

- Finger-pointing attacker input ([KIV design](ARCHITECTURE.md#71-kiv-finger-pointing-design-only)).
- The dev keyboard mode is scheduled in Phase 3; a player-facing alternative input would need its own design.
