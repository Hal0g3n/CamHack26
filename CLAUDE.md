# CLAUDE.md

Browser "Don't Look That Way" game (codename **Look Away!**), built for a hackathon: webcam head
tracking, a captured face photo, a 2D pointing-hand attacker (the 3D view was removed on 2026-11-28; a 2D
helmet is to come). Solo **Endless** mode
(the AI always attacks; you dodge), online **Versus** (1v1 Duel) by room code and online **battle royale**
(up to 6; peer-to-peer; the host's browser referees).

**Status:** Phase 6, cards 6.1 to 6.5 done; human checks and exit open (`docs/phases/phase-6.md`). Card 5.6 (a preview push) and the
Phase 5 exit checks, which are human checks, are still open. Keep this line as
`Phase N, card N.k next` as cards finish.

**Built so far** (human checks for Phases 0 to 6 are still open, including card 3.4 and its playtest
gate, which the owner deferred, and the reference laptop and browser in the Results log):

- Phase 0: scaffold, lint boundaries, theme tokens and fonts, `?dev=style` page, CI checks.
- Phase 1: engine (config, RNG, `judgeWindow`, match rules, AI), `LocalMatchHost`, round controller,
  stores, keyboard input, beat clicks, plain Endless screens and practice, and the dev-code
  exclusion check (`postbuild`). The shared `readRound` contract is in `src/input/readRound.ts`;
  the webcam tracker should reuse it. The Phase 0 cube is now `src/scene/PlaceholderCube.tsx`,
  lazy-loaded (replaced in Phase 2). There are no committed tests (Phase 7).
- Phase 2: lazy 3D scene (`scene/GameCanvas.tsx`) with helmet, face plate, pointing finger, arena and
  `HeadAnimator`; dev pages `?dev=anim` and `?dev=pose`; self-hosted MediaPipe (`vision/`,
  `public/mediapipe/`); webcam face capture (`face/`, `FaceCaptureScreen`).
- Phase 3 (cards 3.1 to 3.3): One Euro filter, classifier, `WebcamHeadTracker` (the default input),
  calibration (also shown over a paused match) and the webcam Endless flow. The 3.4 checklist is in
  `docs/IMPLEMENTATION_PLAN.md`. Nothing has been run with a camera. **The signs and element order
  in `input/webcam/pose.ts` are not verified on a real face** (card 2.4 human check): verify first.
- Phase 4: UI kit (`ui/kit/`, gallery at `?dev=style`), Endless HUD (`ui/hud/`), restyled screens,
  effects, synthesised sound, settings, live announcements and the AR backdrop. Checked only in
  keyboard mode in headless Edge: not by ear, with a camera or for frame rate.
- Phase 5 (cards 5.0 to 5.5): peer-to-peer Versus. Protocol and Zod schemas, the referee
  (`match/referee.ts`), `RemoteMatchHost`, the PeerJS wrapper and clock sync (`net/`), the room
  session (`match/onlineSession.ts`), Online, Lobby, Versus and results screens, and the dev-only
  `?netdelay=` and `?bot=random`. Online code loads lazily. Checked in keyboard mode between two
  headless Edge windows on one machine, over the public PeerJS broker. Not checked across two
  devices or networks, with a camera, by ear or for beat skew.
- Phase 6 (cards 6.1 to 6.5): versioned MediaPipe URLs, the slow-device quality fallback
  (`scene/quality.ts`), error flows, a build-only CSP (it blocks MediaPipe's usage log on purpose),
  the About screen, licences (`npm run licences`) and the README. Checked in headless Edge. Not
  profiled, not run on a real slow device, and not yet deployed or checked on the production URL.
- 2026-11-28: every screen now uses the main menu's style, `src/scene/` and the three.js packages are
  gone (this replaces the 3D items under Phases 2, 4 and 6 above), and face photos are circular.
  Typecheck, lint and build pass; the new look has not been checked in a browser.
- 2026-11-29: a solo pre-game menu (lives, starting speed, directions, unique rounds;
  `ui/screens/SoloMenu.tsx`, GAME_DESIGN §6.1.2), merged from a teammate's branch, and Endless
  unique rounds (`engine/unique.ts`, GAME_DESIGN §6.1.1), a LIAR voice (since removed) and the
  "Faster!" banner. The ramp now counts `MatchState.dodges`. Checked by typecheck, lint, build and
  a script against the vectors; not yet checked in a browser, by ear or with a camera.
- 2026-11-29: calibrate once. With saved thresholds a visit only centres the face (framing and
  neutral); Options → "Recalibrate my head" runs every step (`CalibrationScreen` `full` prop,
  ARCHITECTURE §5.4). In-match and Online buttons now say "Re-centre". Not yet checked with a camera.
- 2026-11-29: online **battle royale** (up to 6, GAME_DESIGN §6.4, MULTIPLAYER §11) and the **Duel
  rule** for 1v1 (roles swap every round). Home now has Battle royale and 1v1 Duel tiles; the online
  setup and lobbies use the Cham Cham Cham lobby look. Typechecked against stub types (and the
  battle protocol against real Zod 4 types); the battle referee was simulated with bot players
  over loopback links. Not run in a browser, over PeerJS, with a camera or across devices.
- 2026-11-29: **Hall of Shame** with WANTED posters from the real caught frame, per-player walls,
  pins, IndexedDB storage, a home tile beside a smaller Options tile, and a battle royale Wall of
  Shame finale with awards (UI_AND_THEME, "Hall of Shame and WANTED posters"). Typechecked against
  stub types and rendered with sample data; not run with a camera or in a real browser session.
- 2026-11-29: the countdown is "READY, SET, LOOK!" (two beats before `T0`), one window of −150 to
  +400 applies to every mode, and the Endless hand points on "LOOK!". Checked by typecheck, lint,
  build and a script; not yet checked in a browser, by ear or with a camera.
- 2026-11-29: Endless runs in batches of 5 rounds: points and tempo step up each batch, and each
  batch has one unique round worth double (GAME_DESIGN §6.1). Best scores saved under the old
  scoring are kept. Checked by typecheck, lint, build and a script; not yet played in a browser.
- 2026-11-29: the window widened to −150 to +650 (`windowMs` 650; confirm by +800) in every mode.
  Checked by typecheck, lint and build; not yet played with a camera.
- 2026-11-29: the LAG and LIAR unique rounds are gone; **MULTI-FINGER** (two hands, dodge both;
  not in Left / right mode) replaces them. Checked by typecheck, lint, build and an engine script;
  the two-hand layout has not been checked in a browser.
- 2026-11-29: a slower 1v1 Duel (`VERSUS_TIMING`: 900 ms beat, a 2 s role card before each
  countdown, longer reveal, hit and swap), READY/SET/LOOK! steps and role cues on the Versus screen,
  protocol `versus-4`. Not typechecked, linted or built (no packages in that session), not run.

- 2026-11-29: menu **background music** (`public/audio/music.mp3`, `audio/music.ts`), supplied by the
  owner. It loops on menus and fades out during play. Its licence is not confirmed. Not checked by ear.
- 2026-11-29: speed-ups every 3 rounds and uncapped. Endless batches are now 3 rounds (points,
  tempo and the unique round follow), battle royale speeds up every 3 rounds, and both drop 25 ms a
  step down to a 100 ms technical floor (was 450). The beat edge pulse stops below 334 ms (flash
  safety). Not yet played at high tempo. Unique rounds then got their own 5-round cycle
  (`unique.everyRounds`, one per cycle, never its first), separate from the 3-round batches.
- 2026-11-29: battle royale uses Endless's core: a shared round planner (`engine/roundPlan.ts`) and
  catch rule (`engine/catch.ts`), the early finger, unique rounds, batch tempo and the same settings
  popup for the host; no points; protocol `battle-3`. Checked by typecheck, lint, build, a recording
  showing solo unchanged and a simulation of the real referee and client with bot players. Not run in
  a browser, over PeerJS, with a camera or across devices.
- 2026-11-29: a bigger "Faster!" banner (solo and battle royale): three full-screen "FASTER"s on
  the new beat, with the READY, SET and LOOK! sounds, then a silent beat. In a unique round that is
  also a speed-up, they come before the unique-round card. Checked by typecheck, lint and build;
  not yet checked in a browser or by ear.
- 2026-11-29: the 1v1 Duel screen follows the owner's sketches (`reference images/`): your camera,
  the round, their **live video** side by side, arrows under each (theirs only at the result). Video
  is a PeerJS call (`net/socket.ts` `VideoChannel`), shown the whole round (owner's choice: a defender can see the attacker turn).
  Typechecked, linted and built; not run with two cameras or across devices.
- 2026-11-29: an online **win celebration**: winning a 1v1 Duel or battle royale plays "Yippee!" then
  the Happy Wheels-style victory clip (`public/audio/yippee.m4a`, `victory.mp3`, `audio/winFanfare.ts`,
  owner-supplied, licence not confirmed), ducks the menu music and drops confetti. Typechecked, linted
  and built; not checked by ear or in a browser.
- 2026-11-29: hard flicks. A **lost-flick** rule (GAME_DESIGN §4.1, rule 8) counts a turn under way
  when the face is lost; lower MediaPipe confidences, less smoothing lag, and framing that has
  players sit farther back. Checked by typecheck, lint, build and the JW vectors; not run with a
  camera, so the new numbers are untuned.

## Stack

- React 19, TypeScript (strict), Vite, Tailwind CSS v4 (`@tailwindcss/vite`)
- Zustand
- `@mediapipe/tasks-vision` (Face Landmarker, self-hosted assets)
- ESLint 9 flat config, Prettier; Zod 4; Vitest (Phase 7, optional)
- PeerJS (WebRTC) with its public broker. There is no server of ours
- Web Audio API (synthesised sound)

## Toolchain (verified 2026-11-28)

- WSL has **no Linux Node**. `npm` and `npx` on the WSL PATH are the **Windows** ones
  (`/mnt/c/Program Files/nodejs`, npm 11.6.2, Node v24.13.0), run through interop. This works.
  `node` is not on the PATH: use `node.exe` for one-off scripts, or an npm script.
- Never install Node or npm inside WSL, and never install from both sides. Native packages (rollup,
  esbuild, lightningcss, Tailwind oxide) are per-platform, and mixing breaks `node_modules`.
- npm scripts run in **cmd.exe**: no `VAR=value cmd`, `rm -rf`, `cp`, single quotes or shell globs.
  `&&` is fine. Put file work in `scripts/*.mjs`.
- The repo path contains spaces: always quote it.
- Vite runs as a Windows process, so file watching works without polling. `npm run dev` uses port
  5173 with `--strictPort`. A server started in the background can outlive the shell; if the port is
  busy, ask before killing processes.
- CI (`.github/workflows/deploy.yml`) runs on Linux with the Node version from `.nvmrc`. It builds
  `main` and publishes to GitHub Pages under `/<repo-name>/` via the `deploy` branch.

## Commands (available from Phase 0)

| Command | Purpose |
|---|---|
| `npm run dev` | Dev server (online play also needs internet access, for the PeerJS broker) |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint, including import boundaries |
| `npm run build` / `npm run preview` | Production build (runs the dev-code exclusion check from card 1.5) and preview |
| `npm run format` | Prettier |
| `npm run licences` | Rewrite `public/third-party-licences.txt` after changing dependencies |
| `npm run test` | Vitest: **Phase 7 only** |

There is no deploy command: a push to `main` publishes the client to GitHub Pages.

Dev mode without a webcam: `VITE_INPUT_MODE=keyboard` in `.env.development.local` (from Phase 1).

## How to do a task

1. Find the next unticked card in `docs/phases/phase-N.md` (the Status line says which).
2. Read the card's **Read** list, and only that. Check the version-sensitive APIs below against
   current docs before using them.
3. Do the card's **Do** list, using the file and export names in the
   [module map](docs/ARCHITECTURE.md#74-module-map).
4. Run `npm run typecheck`, `npm run lint` and `npm run build`, and fix failures. **Tests are not
   required** (Phase 7 is optional and last). Use `docs/TEST_VECTORS.md` to check behaviour.
5. Tick the card's boxes and update the Status line. Report briefly: what changed, check results,
   and a **"Needs human"** list.
6. Go on to the next card in the same phase unless the user said otherwise. Stop at the end of a
   phase. Commit only when the user asks.

**Spec gaps:** if a spec is silent or contradictory, or a needed number is missing, **stop and ask
the user**, with a recommended answer. Never invent a rule, change a default, or "fix" a settled
decision ([GAME_DESIGN §7.1](docs/GAME_DESIGN.md#71-settled-decisions-2026-11-28-by-the-project-owner)).
If the code disagrees with `TEST_VECTORS.md`, the vector wins unless the user says otherwise.

**Human checks:** items marked "Human check" need a person (camera, other players, devices, feel).
Never tick them. List them under "Needs human".

## Version-sensitive APIs and known traps

- **Tailwind v4:** CSS-first `@theme` in `src/styles/theme.css` with `@tailwindcss/vite`. There is no
  `tailwind.config.js` and no `@tailwind base` directive.
- **MediaPipe:** use `@mediapipe/tasks-vision` (`FaceLandmarker`, `FilesetResolver`), not the legacy
  `@mediapipe/face_mesh` or `@mediapipe/solutions`. Verify the transformation-matrix element order.
- **ESLint 9:** flat config (`eslint.config.js`), not `.eslintrc`.
- **Zod 4** (Phase 5): some v3 APIs changed.
- **PeerJS:** use the default `binary` serialisation (it chunks the face; `json` does not). Only
  `src/net/socket.ts` imports it. Its docs list only STUN, but the source also sets TURN relays.
- **GitHub Pages base path:** CI builds with `--base=/<repo-name>/`. Build public asset URLs from
  `import.meta.env.BASE_URL`, never `/mediapipe/...`. Keep `vite build` **last** in the `build`
  script, because CI appends `--base`.
- `npm create vite` is interactive in a non-empty folder: write scaffold files by hand.

## Directory map

```
src/engine/    pure rules, timing, window judging, AI, RNG
src/protocol/  message types, schemas, face byte checks, NetConfig
src/match/     MatchHost (local, remote), referee, online session, round controller, clock
src/net/       PeerJS wrapper, links, clock sync; dev/
src/input/     DirectionInputProvider; webcam/ and dev/
src/vision/    camera, MediaPipe loader, frame loop
src/face/      capture, align, oval, compose, encode; dev/
src/audio/     beat scheduler and SFX
src/stores/    Zustand stores
src/ui/        screens, HUD, UI kit
src/styles/    theme.css (design tokens), dontlook.css (menu style)
src/app/       shell, screen switching, lazy loading
scripts/       cross-platform .mjs helpers for npm scripts
public/mediapipe/  WASM (copied at build) and model
docs/phases/   task cards
```

## Architectural invariants

1. **Pure engine.** `src/engine/` has no DOM, React, Three, MediaPipe, wall clock or `Math.random`.
   Endless and the online referee share its rules.
2. **No per-frame React state.** Inference and beats use refs, buffers and
   transient Zustand subscriptions. React renders only on discrete changes.
3. **Privacy.** Landmarks and pose never leave the device or reach logs. Live video leaves it only in a
   1v1 Duel match, to the opponent, for the whole round, and never for a stock-avatar
   player (owner's decision, 2026-11-29; MULTIPLAYER §6.1). Online sends one
   face snapshot, including hair and some background, to the opponent after notice, keeps it only in
   memory and drops it when the room closes.
4. **Input is pluggable.** Game code uses `DirectionInputProvider`, never MediaPipe directly.
5. **Egocentric directions.** `LEFT` is the player's own left everywhere. Mirror only in rendering and
   the camera preview. The face texture is not mirrored.
6. **Capture time decides.** Judge windows by frame capture time, not arrival or processing time.
7. **One home for numbers.** Timing, rules, network and tracking numbers live in `TimingConfig`,
   `RulesConfig`, `NetConfig`, `TrackingConfig` and `QualityConfig` ([ARCHITECTURE §7.2](docs/ARCHITECTURE.md#72-config-objects)).
   Do not scatter numbers.
8. **Referee authority online.** Only the referee (`match/referee.ts`, in the host's browser)
   resolves online rounds; `RemoteMatchHost` only relays. Never reveal one reading before both
   commits or the deadline. A missing or untracked reading is a void, not `NEUTRAL`. The host is
   trusted (owner's decision).
9. **Fair AI.** The AI commits at scheduling time, without current-round input.
10. **Dev inputs never ship.** Keyboard and dummy-face code load only by a `DEV`-guarded dynamic
    import; the build fails if `dist/` contains `__LOOKAWAY_DEV_ONLY__`.
11. **Original assets.** No Nintendo names, art, sound or models in the product.
12. **Accessible cues.** Never colour alone; beats are visual and audible; honour reduced motion.

## Rules at a glance (full text in `docs/GAME_DESIGN.md`)

- **Endless (solo):** the AI always attacks with a pointing finger; you dodge. 3 lives; score =
  points. Rounds come in **batches of 3** (voids don't count). A dodge scores the batch number
  (1, 2, 3…), and after each batch the beat gets 25 ms faster (uncapped; 100 ms technical floor), with a "Faster!" banner. Every
  5 rounds bring one **unique round** (MULTI-FINGER, OFFBEAT, DESYNC), never the first of the 5, worth double; these
  can be turned off in the Solo menu. Every 5 dodges the AI predicts better.
- **Versus / 1v1 Duel (online):** same direction → Defender loses a life. **Roles swap after every
  round** (Duel rule, 2026-11-29), so the first to 3 catches wins. Different → safe. Attacker
  `NEUTRAL` → forfeit and swap, **no penalty**. Defender `NEUTRAL` → hit.
- **Battle royale (online, up to 6):** everyone dodges the host's finger. Rounds are set up like
  Endless (same planner, batches, tempo, unique rounds, early finger and settings popup, chosen by
  the host at Start), with **no points**. The finger is sent with the schedule. A freeze or lost face
  counts as caught; if everyone is caught, nobody loses a life; last one standing wins.
- Countdown "READY", "SET", then "LOOK!" at `T0`; onset −150 to +650 (both included); confirm by
  +800, in every mode. The Endless and battle royale finger extends from −160, fully out on "LOOK!". False start from `−beatMs`.
- A turn starts only from neutral. Diagonals continue the previous direction.

## Docs index

| File | Source of truth for |
|---|---|
| `docs/GAME_DESIGN.md` | Rules, timing, edge cases, AI, **Open Decisions** and settled decisions |
| `docs/TEST_VECTORS.md` | Worked examples with exact expected results |
| `docs/UI_AND_THEME.md` | Tokens, type, components, pointing hand, HUD, audio, accessibility |
| `docs/ARCHITECTURE.md` | Layers, presentation and vision pipelines, state machine, types, config objects, module map |
| `docs/MULTIPLAYER.md` | Peer-to-peer decision, rooms, clock sync, messages, face transfer, disconnects |
| `docs/IMPLEMENTATION_PLAN.md` | Phase order, card format, targets, **Results log** |
| `docs/phases/phase-N.md` | Task cards for each phase |

## Git rules

**Branches**
- Work, commit and push directly on `main`. **Do not create new branches.**
- `deploy` is published by `.github/workflows/deploy.yml`. Do not commit or push to it.

**Commit** (only when the user asks)
- Check `git status` and the diff first. Stage specific files, not everything blindly.
- One logical change per commit. Use `type: summary` (`feat`, `fix`, `docs`, `test`, `refactor`, `chore`),
  in the imperative, about 72 characters or fewer. Explain why in the body if it is not obvious.
- Run the relevant checks first (from Phase 0: `typecheck`, `lint`, `build`). Report any failures.
- Never commit secrets, `.env*` files, `node_modules/`, build output or face images.
- Do not skip hooks (`--no-verify`).

**Pull**
- `git fetch` first, then compare local and remote. Pull only with `git pull --ff-only`.
- If it cannot fast-forward (local and remote diverged), **stop and ask the user directly** before merging or rebasing. Never let a pull merge unseen.
- In the question, show source and target, incoming and local commits, changed files and likely
  conflicts. Offer: merge, rebase (unpushed commits only) or cancel. Wait for the answer.
- On conflicts, show each conflicting file and both sides, and ask how to resolve it. Show the result
  and ask again before completing the merge or rebase.
- Afterwards, report what changed. With uncommitted changes, stop and ask. Never discard work.

**Push** (only when the user asks)
- Pull first (see **Pull**), then `git push origin main`. A push to `main` runs CI and, once
  `package.json` exists, publishes the build.
- If rejected, fetch and follow the **Pull** rules (ask before integrating). Never force-push.

**Merge** (only when the user asks, or approves when asked under **Pull**)
- **Never merge on your own.** This includes local merges, merges made by a pull,
  `gh pr merge` and enabling auto-merge. A requested direct push to `main` is not a merge.
- When a merge is pending, report the source, target and check results, then wait. The user decides
  whether and when to ask for the merge.
- A request to commit, push or open a PR is **not** a request to merge. Passing checks or an approved
  PR is not either. One merge request covers only that merge.
- When asked: confirm source and target, check the branch is up to date and checks pass, and report
  any problem before merging.

**Destructive commands** (`reset --hard`, `clean -fd`, branch deletion, history rewrites) need
explicit approval.

## Working agreements

- Read the relevant doc before changing its area. Update the doc in the same change if behaviour
  differs (for rules, only after the user agrees).
- Each topic has one home; link to it instead of copying.
- Tests are optional and come last (Phase 7). Never block a card on them.
- Check current library docs before relying on version-specific APIs.
- Work one phase at a time. Do not build KIV or later-phase features early.
