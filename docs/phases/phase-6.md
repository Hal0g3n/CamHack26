# Phase 6: Polish, optimisation and deployment

Goal: a public production build that two outside players can use with only the link and a room code.
Card format: [IMPLEMENTATION_PLAN.md](../IMPLEMENTATION_PLAN.md#how-to-use-a-task-card).
Standard "Done when": `npm run typecheck`, `npm run lint`, `npm run build` pass.

## 6.1 Bundles and loading

- **Read:** [IMPLEMENTATION_PLAN Targets](../IMPLEMENTATION_PLAN.md#targets) "Initial load".
- **Do:**
  - [ ] Lazy-load the 3D scene and MediaPipe; split bundles; versioned asset caching.
  - [ ] Measure title-screen JS gzip size and record it in the Results log (target ≤ 200 KB).

## 6.2 Performance and quality fallback

- **Read:** [ARCHITECTURE §9](../ARCHITECTURE.md#9-errors-and-performance).
- **Do:**
  - [ ] Quality fallback for slow devices: lower pixel ratio and effects before inference rate.
- **Human check:** profile frame time, allocations, GPU memory and thermals over a 10-minute session.

## 6.3 Error flows

- **Read:** [ARCHITECTURE §9](../ARCHITECTURE.md#9-errors-and-performance).
- **Do:** [ ] Every row of the §9 table, including WebGL context loss and model-load failure.

## 6.4 Production config

- **Read:** [MULTIPLAYER §1](../MULTIPLAYER.md#1-decision) (the hosting decision from 5.0).
- **Do:**
  - [ ] Security headers, or a `<meta>` CSP if hosted on Pages. The CSP must allow WASM
        (`'wasm-unsafe-eval'`) and the room host.
  - [ ] Durable Object migration, static assets and size limits, as the chosen hosting needs.
  - [ ] CI still runs typecheck, lint, build and the dev-exclusion check.

## 6.5 Release text

- **Do:**
  - [ ] Privacy text, licences and attributions (fonts, MediaPipe model), final original title
        (Open Decision 10), README with run and deploy steps and rollback steps.
- **Human check:** browser and device matrix; a fresh profile on the production URL; deny then grant
  the camera; two outside players finish a match.

## Phase 6 exit

- [ ] All targets pass or have a recorded exception in the Results log.
- [ ] Update the CLAUDE.md Status line.
