# Phase 3: Head tracking, calibration and the playtest gate

Goal: play Endless with your head. `WebcamHeadTracker` implements `DirectionInputProvider`, so the
match code from Phase 1 does not change.
Card format: [IMPLEMENTATION_PLAN.md](../IMPLEMENTATION_PLAN.md#how-to-use-a-task-card).
Standard "Done when": `npm run typecheck`, `npm run lint`, `npm run build` pass.

## 3.1 Tracking config, smoothing and classifier

- **Read:** [ARCHITECTURE §5.3](../ARCHITECTURE.md#53-head-pose-and-classification), §7.2
  `TrackingConfig`; [TEST_VECTORS §4](../TEST_VECTORS.md#4-cl-classifier-phase-3).
- **Files:** `src/input/webcam/config.ts`, `src/input/webcam/oneEuro.ts`, `src/input/webcam/classifier.ts`.
- **Do:**
  - [x] `TrackingConfig` / `DEFAULT_TRACKING` with every key in the §7.2 table.
  - [x] `createOneEuroFilter({ minCutoff, beta, dCutoff })` using sample timestamps.
  - [x] `createClassifier(cfg)`: `step({ ny, np }): DirectionState`, `reset()`; exactly the table in
        §5.3 (diagonals continue; direct switch rule; tie → yaw).
- **Done when:** standard checks; trace CL-05, CL-11, CL-12 and CL-14 by hand.
- **Not in this card:** calibration UI.

## 3.2 `WebcamHeadTracker`

- **Read:** [ARCHITECTURE §3](../ARCHITECTURE.md#3-runtime-loops), [§5.1–§5.3](../ARCHITECTURE.md#51-loading-and-camera),
  [§7.3](../ARCHITECTURE.md#73-input-host-and-round-lifecycle) `readRound` contract.
- **Files:** `src/input/webcam/WebcamHeadTracker.ts`, `src/ui/dev/PoseOverlay.tsx`, `src/app/inputMode.ts`.
- **Do:**
  - [x] Frame loop → landmarks → pose → One Euro → normalise with the current thresholds → classify →
        `DirectionSample` with the **capture** time → `SampleBuffer` and `onSample` subscribers.
        No allocation per frame.
  - [x] `readRound` exactly as the §7.3 contract; `judgeWindow` does the judging.
  - [x] Health: `NO_FACE`, `LOW_FPS` (under 24/s), `NEEDS_CALIBRATION`, `ERROR`.
  - [x] Extend the dev overlay: fps, latency (frame available → sample), angles, `n` values, state.
  - [x] `inputMode.ts`: without `VITE_INPUT_MODE=keyboard`, use the webcam tracker.
- **Done when:** standard checks.
- **Human check:** the live arrow follows the head; the overlay's fps and latency are near target
  with the 3D scene running.
- **Not in this card:** calibration (3.3) — use the default thresholds until then.

## 3.3 Calibration

- **Read:** [ARCHITECTURE §5.4](../ARCHITECTURE.md#54-calibration); [UI §5](../UI_AND_THEME.md#5-screens-and-hud)
  "Calibration".
- **Files:** `src/input/webcam/calibration.ts`, `src/ui/screens/CalibrationScreen.tsx`,
  `src/stores/settingsStore.ts`.
- **Do:**
  - [x] `neutralFromSamples` (median rotation, spread check) and `computeThresholds` (clamped).
  - [x] Step cards 1–5 from §5.4, sliders for retuning, persistence in `settingsStore`, and a
        "confirm neutral" step at each session.
  - [x] Drift correction during `READY` only, capped at 5° in total.
  - [x] Flow: Title → camera → face capture → calibration → practice (1.9) → Endless start.
        Recalibration from the pause after three voids reuses this screen.
- **Done when:** standard checks.
- **Human check:** calibrate, pass the test step, and play a full Endless run with your head.
- **Not in this card:** visual polish (Phase 4).

## 3.4 Measurements and playtest gate (human)

- **Read:** [IMPLEMENTATION_PLAN Targets](../IMPLEMENTATION_PLAN.md#targets);
  [GAME_DESIGN §7](../GAME_DESIGN.md#7-open-decisions) decisions 1, 2, 3, 5, 8, 11.
- **Files:** `docs/IMPLEMENTATION_PLAN.md` (Results log), `docs/GAME_DESIGN.md` (Open Decisions).
- **Agent part:** prepare a short checklist from the items below and record the results the user
  reports. Change no defaults without the user's decision.
- **Human check:**
  - [ ] Classifier ≥ 95% over 20 trials per direction; no false direction in 60 s at rest; ≥ 24
        inferences/s; latency target. Bright, dim and backlit rooms; high and low cameras; with the
        3D scene running.
  - [ ] Playtest gate: at least 5 people, 20 beats each after practice; ≥ 90% of deliberate turns lock.
        If not, tune guidance, grace and the latency offset first, then consider a 400 ms window.
  - [ ] Endless ramp feels fair (Open Decision 11).
  - [ ] Main thread or worker (Open Decision 8).

## Phase 3 exit

- [x] Cards 3.1–3.3 done; standard checks pass.
- [ ] Human: 3.4 recorded in the Results log, with decisions written into Open Decisions.
- [x] Update the CLAUDE.md Status line.
