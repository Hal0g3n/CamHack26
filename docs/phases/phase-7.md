# Phase 7 (optional, last): Automated tests

Only if time allows after the game ships. Nothing earlier depends on this phase.
Card format: [IMPLEMENTATION_PLAN.md](../IMPLEMENTATION_PLAN.md#how-to-use-a-task-card).

## 7.1 Vitest setup

- **Do:**
  - [ ] Install Vitest (check its current docs); `environment: 'node'` by default.
  - [ ] Script `test` = `vitest run`; add `npm run test` to CI after lint.
  - [ ] Tests sit beside the source (`*.test.ts`).

## 7.2 Engine tests

- **Read:** [TEST_VECTORS.md](../TEST_VECTORS.md) §1 and §5–§9.
- **Do:** [ ] One `it` per row, with the row ID in the test name (`'JW-07 …'`). Do not change a
  vector to make a test pass; if code and vector disagree, report it.

## 7.3 Timing, classifier and host tests

- **Read:** [TEST_VECTORS.md](../TEST_VECTORS.md) §2–§4; AI-10 and AI-11.
- **Do:** [ ] A fake `Clock` and `Scheduler` (`advanceTo(t)`) for `readRound`, `phaseAt`,
  `LocalMatchHost` and the round controller, including stale-event handling.

## 7.4 Protocol and referee tests

- **Read:** [MULTIPLAYER §5, §8](../MULTIPLAYER.md#5-round-protocol).
- **Do:** [ ] Referee logic with a fake clock: duplicate, late and early commits, deadlines, the ready
  limit, drops and rematch; invalid and oversized payloads.

## 7.5 Pose fixtures

- **Do:** [ ] A consent-based recorder that stores **pose numbers only** (never images or landmarks),
  and fixtures for signs, noise, flicks and diagonals in `tests/fixtures/`.
