# Implementation Plan

This is a hackathon build: ship a playable game fast, in order. Do phases in order. Inside a phase,
do the task cards in order. Each card lives in `docs/phases/` and names exactly what to read, what to
create and how to tell it is done.

Specs: [Game](GAME_DESIGN.md) · [UI](UI_AND_THEME.md) · [Architecture](ARCHITECTURE.md) ·
[Multiplayer](MULTIPLAYER.md) · [Worked examples](TEST_VECTORS.md)

## Phases

| Phase | Card file | Delivers | Needs a camera? |
|---|---|---|---|
| 0 | [phase-0.md](phases/phase-0.md) | Scaffold, tooling, lint boundaries, theme, CI checks | No |
| 1 | [phase-1.md](phases/phase-1.md) | Engine, keyboard input and a plain but complete Endless run | No |
| 2 | [phase-2.md](phases/phase-2.md) | 3D helmet, pointing finger, animations, face capture | Yes (from 2.3) |
| 3 | [phase-3.md](phases/phase-3.md) | Head tracking, calibration, practice; **playtest gate** | Yes |
| 4 | [phase-4.md](phases/phase-4.md) | Full look, HUD, effects, sound and accessibility | Yes |
| 5 | [phase-5.md](phases/phase-5.md) | Online Versus by room code | Yes |
| 6 | [phase-6.md](phases/phase-6.md) | Optimisation, error flows, production deploy | Yes |
| 7 | [phase-7.md](phases/phase-7.md) | **Optional, last:** automated tests | No |

The playtest gate at the end of Phase 3 must pass (or have a recorded decision) before Phases 4 and 5.

## How to use a task card

Every card has the same fields:

| Field | Meaning |
|---|---|
| **Read** | The only spec sections needed. Read them before writing code |
| **Files** | Paths to create or change. Names and exports follow the [module map](ARCHITECTURE.md#74-module-map) |
| **Do** | The work, in order. Rules are not restated here: the linked spec is the authority |
| **Done when** | Agent-checkable: commands that must pass, and what to look at |
| **Human check** | Things only a person can check (a camera, other people, devices, feel). **An agent never ticks these.** It lists them under "Needs human" in its report |
| **Not in this card** | Scope fence. Do not build these yet |

Tests are **not** required to finish any card or phase. They are Phase 7. Use the
[worked examples](TEST_VECTORS.md) to check behaviour by reasoning or by playing.

Standard "Done when" for every card, unless the card says otherwise: `npm run typecheck`,
`npm run lint` and `npm run build` pass, and the card's checkboxes are ticked.

## Targets

These are goals to check, not measured results. Record the reference laptop and browser in the
Results log during Phase 0.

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

## Results log

The one home for measurements, playtest results and phase decisions (there are no pull requests:
work happens on `main`). Add a row when a card asks for it.

| Date | Card | What | Result | Device / browser |
|---|---|---|---|---|
| 2026-11-28 | 0.1 | Toolchain from WSL | Windows npm 11.6.2, Node v24.13.0 | WSL2 with Windows interop |
| | 0.1 | Reference laptop and browser | *to fill* | |
| 2026-11-28 | 3.4 | Quick webcam check by the project owner | Calibration "works decently". No counts or measurements reported. The 3.4 checks and playtest gate are still open | Not reported |
| 2026-11-28 | 3.4 / 4 | Playtest gate deferred | The project owner chose to start Phase 4 with the gate still open. No defaults changed; the 3.4 checks stay open | Not applicable |
| 2026-11-28 | 5.0 | Online hosting | The project owner chose peer-to-peer with PeerJS instead of a Cloudflare Worker ([MULTIPLAYER §1](MULTIPLAYER.md#1-decision)) | Not applicable |
| 2026-11-28 | 5.1–5.5 | Agent checks, keyboard mode | Full matches and rematches over the public broker. One 23-round match with `?netdelay=250&jitter=50` on the guest had no voids. A closed window was noticed after 5.5–6 s. Both windows were on one machine, so this says nothing about NAT, TURN or beat skew | Headless Edge on Windows |
| 2026-11-28 | 6.1 | Title-screen JS, `npm run build`, gzip -9 | 87.7 KB after 6.1, 90.0 KB at the end of Phase 6 (target ≤ 200 KB): the entry chunk and its preloads. The 3D chunks (264 KB) load afterwards for the title scene; MediaPipe loads on first camera use. CSS 10.3 KB | WSL2 with Windows interop |
| 2026-11-28 | 6.3, 6.4 | Agent checks on the production preview, fake camera | Retry recovered after blocking the model, WASM script, WASM file and MediaPipe chunk. Blocked chunks, lost or missing WebGL, denied camera and missing WebAssembly showed their messages. Under the CSP, tracking loaded, and (with calibration skipped by a temporary local patch) two windows reached round 1 online with no violations. Only the MediaPipe usage log was refused. The in-match camera-fault notice was not exercised | Headless Edge on Windows |
| 2026-11-28 | 6.2 | Agent checks, keyboard mode, dev server | With synthetic frame times, the monitor never stepped at 16.7 or 21.9 ms, first stepped at 7 s at 33 ms, and ignored 300 ms frames. Forced levels 1 and 2 capped the pixel ratio at 1 (device ratio 2), and a run played at level 2. No real slow device was used | Headless Edge on Windows |
| 2026-11-28 | 6 exit | Targets not measured (open exception, not a pass) | Frame rate, inference rate, latency, classifier accuracy, rest stability, LOOK! skew: all need a person, a camera or two devices. The face payload is capped at 96 KB by `NetConfig`. Only initial load was measured | Not applicable |

### Card 3.4 checklist (playtest gate)

Report each result and add it as a row above, with the device and browser. Defaults change only on
the project owner's decision.

First, on `?dev=pose` (`npm run dev`):

1. Turn to **your** right: yaw is positive. Look up: pitch is positive. Tilt: only roll changes much.
   If not, stop; the fix belongs only in `src/input/webcam/pose.ts`.
2. fps is 24 or more and p95 latency is under 80 ms, with the 3D scene beside the readout.
   The latency runs from the frame callback to the classified sample.

Then, in a match after calibration:

3. Classifier: 20 trials per direction, at least 95% correct (note the count for each direction).
4. Stability: 60 s at rest with no false direction (the calibration live arrow shows it).
5. Repeat 2 to 4 in a bright, a dim and a backlit room, and with a high and a low camera.
6. Playtest gate: at least 5 people, 20 beats each after practice. Count deliberate turns that lock
   (90% or more passes). Note "too early", "no turn" and "tracking lost" separately. If it fails,
   tune guidance, grace and the latency offset first, then consider a 400 ms window.
7. Feel: is the Endless ramp fair (Open Decision 11)? Are early grace and the false-start zone right
   (2), and the Defender auto-hit on `NEUTRAL` (5)? Note the browser if it has no `captureTime`, as
   the 60 ms offset then applies (3).
8. Main thread or worker (Open Decision 8): keep the main thread if rendering and tracking meet their
   targets together.

## Later (not scheduled)

- Hand-pointing attacker input ([KIV design](ARCHITECTURE.md#75-kiv-hand-pointing-input-design-only)).
- A player-facing alternative to head input would need its own design.
