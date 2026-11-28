# CLAUDE.md

Browser "Don't Look That Way" duel (codename **Look Away!**): webcam head tracking, a captured face on
a 3D floating helmet, 3 lives each, solo vs. AI or online 1v1 by room code.

**Status:** planning only. No application code or scaffolding yet. Start at Phase 0 in
`docs/IMPLEMENTATION_PLAN.md` and update this line as phases finish.

## Stack

- React, TypeScript (strict), Vite, Tailwind CSS v4
- `three`, `@react-three/fiber`, `@react-three/drei`, Zustand
- `@mediapipe/tasks-vision` (Face Landmarker, self-hosted assets)
- Cloudflare Workers + Durable Objects, `partyserver` / `partysocket`
- Web Audio API (synthesised sound), Vitest

## Commands (available only after Phase 0)

| Command | Purpose |
|---|---|
| `npm run dev` | Dev server (includes the local Worker from Phase 5) |
| `npm run test` | Vitest |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | Lint, including import boundaries |
| `npm run build` / `npm run preview` | Production build and preview |
| `npm run deploy` | Deploy with Wrangler (added in Phase 5; ask before running) |

Environment: WSL had no `node` at planning time (Windows had v24.13.0) and the repo is under
`/mnt/c`. See Phase 0 before installing. The path contains spaces, so quote it.

Dev mode without a webcam: `VITE_INPUT_MODE=keyboard` in `.env.development.local` (from Phase 3).

## Directory map

```
src/engine/    pure rules, timing, window judging, AI, RNG
src/protocol/  shared message types and validators
src/match/     MatchHost (local, remote) and round controller
src/input/     DirectionInputProvider; webcam/ and dev/
src/vision/    camera, MediaPipe loader, frame loop
src/face/      capture, align, mask, encode
src/scene/     R3F helmet, arena, animations, effects
src/audio/     beat scheduler and SFX
src/stores/    Zustand stores
src/ui/        screens, HUD, UI kit
src/styles/    theme.css (design tokens)
src/app/       shell, routing, lazy loading
server/        Worker and MatchRoom Durable Object
public/mediapipe/  WASM and model
tests/fixtures/    recorded pose numbers
```

## Architectural invariants

1. **Pure engine.** `src/engine/` has no DOM, React, Three, MediaPipe, wall clock or `Math.random`.
   Client and server share its rules. `server/` imports only `engine/` and `protocol/`.
2. **No per-frame React state.** Inference, rendering and beats use refs, `useFrame`, buffers and
   transient Zustand subscriptions. React renders only on discrete changes.
3. **Privacy.** Live video, landmarks and pose never leave the device or reach logs. Online sends one
   face snapshot with the background removed, after notice, and deletes it with the room.
4. **Input is pluggable.** Game code uses `DirectionInputProvider`, never MediaPipe directly.
5. **Egocentric directions.** `LEFT` is the player's own left everywhere. Mirror only in rendering and
   the camera preview. The face texture is not mirrored.
6. **Capture time decides.** Judge windows by frame capture time, not arrival or processing time.
7. **One home for timing.** All timing values are in `TimingConfig`; do not scatter numbers.
8. **Server authority online.** Only the server resolves online rounds. Never reveal one reading
   before both commits or the deadline. A missing or untracked reading is a void, not `NEUTRAL`.
9. **Fair AI.** The AI commits at scheduling time, without current-round input.
10. **Dev inputs never ship.** Keyboard and dummy-face code stays out of production bundles.
11. **Original assets.** No Nintendo names, art, sound or models in the product.
12. **Accessible cues.** Never colour alone; beats are visual and audible; honour reduced motion.

## Rules at a glance (full text in `docs/GAME_DESIGN.md`)

- Same direction → Defender loses a life; **Attacker keeps attacking**. Different → safe; swap.
- Attacker `NEUTRAL` → forfeit and swap (third in a row costs a life).
- Defender `NEUTRAL` → hit.
- Window: "LOOK!" at `T0`; onset −100 to +300 ms; drain to +450 ms.

## Docs index

| File | Source of truth for |
|---|---|
| `docs/GAME_DESIGN.md` | Rules, timing, edge cases, AI, **Open Decisions** |
| `docs/UI_AND_THEME.md` | Tokens, type, components, head animation, HUD, audio, accessibility |
| `docs/ARCHITECTURE.md` | Layers, 3D and vision pipelines, state machine, interfaces |
| `docs/MULTIPLAYER.md` | Transport, rooms, clock sync, messages, face transfer, recovery |
| `docs/IMPLEMENTATION_PLAN.md` | Phases, checklists, targets, exit criteria |

## Git rules

**Branches**
- Work, commit and push directly on `main`. **Do not create new branches.**
- `deploy` is published by `.github/workflows/deploy.yml`. Do not commit or push to it.

**Commit** (only when the user asks)
- Check `git status` and the diff first. Stage specific files, not everything blindly.
- One logical change per commit. Use `type: summary` (`feat`, `fix`, `docs`, `test`, `refactor`, `chore`),
  in the imperative, about 72 characters or fewer. Explain why in the body if it is not obvious.
- Run the relevant checks first (from Phase 0: `typecheck`, `lint`, `test`). Report any failures.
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

- Read the relevant doc before changing its area. Update the doc in the same change if behaviour differs.
- Each topic has one home; link to it instead of copying.
- Add Vitest tests for every rule or classifier change.
- Check current library docs before relying on version-specific APIs.
- Work one phase at a time. Do not build KIV features early.
