# Phase 1: Engine, keyboard input and a plain Endless run

Goal: a complete, playable Endless run in **keyboard mode**, with plain text UI and click sounds. No
camera, no 3D head yet (keep the Phase 0 placeholder). Everything here works without a webcam.
Card format: [IMPLEMENTATION_PLAN.md](../IMPLEMENTATION_PLAN.md#how-to-use-a-task-card).
Standard "Done when": `npm run typecheck`, `npm run lint`, `npm run build` pass.

## 1.1 Engine types, config and RNG

- **Read:** [ARCHITECTURE §7.1–§7.2](../ARCHITECTURE.md#71-engine-types-srcenginetypests);
  [GAME_DESIGN §2](../GAME_DESIGN.md#2-modes-and-core-loop), [§4](../GAME_DESIGN.md#4-round-timeline),
  [§6.1](../GAME_DESIGN.md#61-endless-solo) ramp; [TEST_VECTORS §7–§8](../TEST_VECTORS.md#7-tm-timingforround-endless-ramp).
- **Files:** `src/engine/types.ts`, `src/engine/config.ts`, `src/engine/rng.ts`, `src/engine/index.ts`.
- **Do:**
  - [ ] Copy the types in ARCHITECTURE §7.1 exactly.
  - [ ] `TimingConfig` / `DEFAULT_TIMING` with every key in GAME_DESIGN §4; `RulesConfig` /
        `DEFAULT_RULES` with every key in GAME_DESIGN §2. Use `readonly` fields and
        `as const satisfies`.
  - [ ] `difficultyStep`, `predictorWeight`, and `timingForRound(base, state, rules = DEFAULT_RULES)`:
        Endless returns a copy with the ramped `beatMs`; Versus returns `base` unchanged.
  - [ ] `rng.ts`: mulberry32, as below. `createRng(seed)` and `rngFromState(state)` both set the
        internal state to the given number.
        ```ts
        next() { a = (a + 0x6D2B79F5) >>> 0; let t = a;
          t = Math.imul(t ^ (t >>> 15), t | 1);
          t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
        state() { return a; }
        ```
- **Done when:** standard checks; spot-check `createRng(1)` gives 0.6270739406… first (RNG-01) in
  the browser console in dev.
- **Not in this card:** match rules, AI.

## 1.2 `judgeWindow`

- **Read:** [GAME_DESIGN §4.1–§4.2](../GAME_DESIGN.md#41-lock-rules), the `TRACKING_LOST` rule in
  [§5.2](../GAME_DESIGN.md#52-voids); [TEST_VECTORS §0–§1](../TEST_VECTORS.md#1-jw-judgewindow).
- **Files:** `src/engine/judgeWindow.ts`.
- **Do:** `judgeWindow(samples: readonly DirectionSample[], w: RoundWindow): RoundReading`. Work in
  time relative to `w.t0Ms`, with the zone start at `−w.timing.beatMs`. A suggested shape:
  - [ ] Keep tracked frames captured up to +450 (`windowMs + lockInDrainMs`), in order.
  - [ ] **Held check** (§4.2, second bullet): if the first tracked frame at or after `−beatMs` and the
        tracked frame just before it both show a direction → `FALSE_START`.
  - [ ] **Scan** from that first frame with the candidate rules of §4.1 (neutral-first start,
        `confirmFrames` in a row, untracked skipped). Stop at the first lock, or as soon as a
        candidate would start after +300.
  - [ ] A lock with onset before −100 → `FALSE_START`. A lock in [−100, +300] → apply the
        `TRACKING_LOST` check up to its confirming frame, then `DIRECTION`.
  - [ ] No lock → the no-lock `TRACKING_LOST` check, else `NO_TURN`.
- **Done when:** standard checks; trace JW-07, JW-11, JW-13, JW-20, JW-23 and JW-31 through your code
  by hand and confirm the expected readings.
- **Not in this card:** `readRound`, classifier, providers.

## 1.3 Match rules

- **Read:** [GAME_DESIGN §2–§3](../GAME_DESIGN.md#3-resolution-order), [§5.2–§5.3](../GAME_DESIGN.md#52-voids);
  [TEST_VECTORS §5–§6](../TEST_VECTORS.md#5-rr-resolveround).
- **Files:** `src/engine/match.ts`.
- **Do:**
  - [ ] `createMatch(mode, firstAttacker, rules?)`: Endless ignores `firstAttacker` and uses seat 1.
  - [ ] `resolveRound(state, readings, rules?)`: readings are **by seat**. Apply §3 in order. Return
        a new state (never mutate the input) plus outcome and `recalibrate`.
  - [ ] `applyVoid(state, causes, rules?)`: all void bookkeeping (counting, the both-timeouts
        exception, anti-stall, Endless `recalibrate`). `resolveRound` uses it for rules 1 and 2.
  - [ ] Match-end order exactly as §5.3 (sudden death, then lives, then cap). Endless: only lives.
  - [ ] `resumeAfterRecalibration`, `endMatch(state, over)`, `roleOf(state, seat)`.
  - [ ] Calling `resolveRound` on a state with `over` set throws.
- **Done when:** standard checks; trace RR-V11, RR-V13, RR-V16, MC-04, MC-13 and MC-14 by hand.
- **Not in this card:** hosts, UI.

## 1.4 AI

- **Read:** [GAME_DESIGN §6.1](../GAME_DESIGN.md#61-endless-solo); [TEST_VECTORS §9](../TEST_VECTORS.md#9-ai-prediction-and-choice).
- **Files:** `src/engine/ai.ts`.
- **Do:**
  - [ ] `predictDodge(history)`: Markov, then frequency, then `null`, with the +1 smoothing.
  - [ ] `aiChoose(history, score, rng, rules?)`: always draw `r1` then `r2`; weighted roll in
        `DIRECTIONS` order.
  - [ ] `appendDodge(history, outcome, playerReading)`: returns a new array with the player's
        direction appended only for a resolved round where the player's reading is `DIRECTION`.
- **Done when:** standard checks; AI-06 and AI-07 match when run in the dev console.
- **Not in this card:** tells or feints (removed from the design).

## 1.5 Clock, phases, input interface and keyboard provider

- **Read:** [ARCHITECTURE §7.3](../ARCHITECTURE.md#73-input-host-and-round-lifecycle),
  [§7.6](../ARCHITECTURE.md#76-dev-keyboard-mode-phase-1); [TEST_VECTORS §2–§3](../TEST_VECTORS.md#2-rd-readround-finishing-time).
- **Files:** `src/match/clock.ts`, `src/match/phases.ts`, `src/input/DirectionInputProvider.ts`,
  `src/input/sampleBuffer.ts`, `src/input/dev/KeyboardProvider.ts`,
  `scripts/check-dev-exclusion.mjs`, `package.json`.
- **Do:**
  - [ ] `Clock`, `Scheduler`, `performanceClock`, `timeoutScheduler`.
  - [ ] `phaseAt(now, t0Ms, timing)` for the pre-result phases (PH rows).
  - [ ] `SampleBuffer`: fixed-size ring (512), `push(sample)`, `since(tMs)`; no allocation per push.
  - [ ] `KeyboardProvider` as ARCHITECTURE §7.6 (16 ms frames, pre-arm at +100, `F` and `T`
        shortcuts). Its `readRound` follows the contract in §7.3 and calls `judgeWindow`.
  - [ ] It logs the `__LOOKAWAY_DEV_ONLY__` marker at load.
  - [ ] `scripts/check-dev-exclusion.mjs`: scan every file under `dist/`; exit 1 if any contains
        `__LOOKAWAY_DEV_ONLY__`. Add `"postbuild": "node scripts/check-dev-exclusion.mjs"`.
- **Done when:** standard checks; `npm run build` runs the exclusion check and it passes.
- **Not in this card:** the webcam tracker.

## 1.6 Local host, round controller and stores

- **Read:** [ARCHITECTURE §6](../ARCHITECTURE.md#6-state-machine), [§7.3](../ARCHITECTURE.md#73-input-host-and-round-lifecycle),
  [§8](../ARCHITECTURE.md#8-state-and-persistence); CLAUDE.md invariant 2 (no per-frame React state).
- **Files:** `src/match/MatchHost.ts`, `src/match/LocalMatchHost.ts`, `src/match/roundController.ts`,
  `src/stores/matchStore.ts`, `src/stores/sessionStore.ts`, `src/stores/settingsStore.ts`.
- **Do:**
  - [ ] `createLocalMatchHost({ seed, clock })` exactly as §7.3 (AI committed before
        `ROUND_SCHEDULED`; stale `roundId`s ignored; pause discards the open round).
  - [ ] `createRoundController(...)`: the six steps in §7.3, writing only discrete changes (phase,
        lives, score, last result, countdown numeral) to `matchStore`.
  - [ ] `settingsStore` persists mute, volume, reduced motion and `bestScore` to `localStorage`,
        versioned, discarding invalid data. `sessionStore` holds `screen` and `mode`.
- **Done when:** standard checks.
- **Not in this card:** screens (1.8), audio (1.7), RemoteMatchHost.

## 1.7 Beat clicks

- **Read:** [UI §6](../UI_AND_THEME.md#6-audio) (bullets); [ARCHITECTURE §3](../ARCHITECTURE.md#3-runtime-loops).
- **Files:** `src/audio/audioContext.ts`, `src/audio/beatScheduler.ts`, `src/audio/sfx.ts`.
- **Do:**
  - [ ] One shared `AudioContext`, resumed on the first user gesture.
  - [ ] `scheduleRoundBeats(t0Ms, timing)`: convert `performance.now` times to audio time
        (`getOutputTimestamp`, fallback `currentTime` + output latency) and schedule clicks for
        "3", "2", "1", a louder "LOOK!" and a soft window-close click at +300. Never `setTimeout`
        alone for sound.
  - [ ] Respect mute and volume from `settingsStore`.
- **Done when:** standard checks.
- **Human check:** clicks land on the countdown numerals by ear.
- **Not in this card:** the full sound set (Phase 4).

## 1.8 Plain Endless UI

- **Read:** [UI §5](../UI_AND_THEME.md#5-screens-and-hud) (screen list only); [GAME_DESIGN §6.1](../GAME_DESIGN.md#61-endless-solo).
- **Files:** `src/app/App.tsx`, `src/app/inputMode.ts`, `src/ui/screens/TitleScreen.tsx`,
  `EndlessStartScreen.tsx`, `MatchScreen.tsx`, `ResultsScreen.tsx`.
- **Do:**
  - [ ] `inputMode.ts`: if `import.meta.env.DEV && import.meta.env.VITE_INPUT_MODE === 'keyboard'`,
        dynamically import `KeyboardProvider` and `DummyFaceSource` (once it exists). Otherwise show
        "Webcam input arrives in Phase 3".
  - [ ] Plain screens with semantic HTML and Tailwind theme colours: Title → Endless start → Match →
        Results → play again. The match shows lives, score, best, BPM, phase, the countdown numeral,
        the reveal text ("You: ← LEFT · AI: → RIGHT"), the outcome and the `NEUTRAL` or void reason.
  - [ ] Save the best score on `MATCH_OVER`.
- **Done when:** standard checks.
- **Human check:** with `VITE_INPUT_MODE=keyboard` in `.env.development.local`, play a run to 0
  lives. Dodges add score; after 5 dodges the BPM rises; an early arrow (`F`) gives a warning void,
  then `FALSE_START`; `T` gives `TRACKING_LOST`; three voids in a row pause for recalibration.
- **Not in this card:** 3D, styling beyond plain layout, webcam.

## 1.9 Practice beats

- **Read:** [GAME_DESIGN §6.3](../GAME_DESIGN.md#63-practice).
- **Files:** `src/ui/screens/PracticeScreen.tsx`, `src/match/practice.ts`.
- **Do:**
  - [ ] Endless start offers "Practice": unlimited beats at `beatMs` 600, no host and no lives;
        each round uses `readRound` and shows "+120 ms", "too early" or "no turn". Skip button.
- **Done when:** standard checks.
- **Human check:** in keyboard mode, pre-armed turns show about "+100 ms".

## Phase 1 exit

- [ ] All cards done; standard checks pass; the production build contains no dev marker.
- [ ] Human: a full keyboard-mode run as in 1.8.
- [ ] Update the CLAUDE.md Status line.
