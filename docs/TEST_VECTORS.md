# Test Vectors

Worked examples of the pure rules, with exact expected results. This file is the one home for them.
Rules: [GAME_DESIGN.md](GAME_DESIGN.md). Types: [ARCHITECTURE.md](ARCHITECTURE.md#7-interfaces).

- **While building (now):** read the rows for the function you are writing. They settle edge cases
  that the rule text states only in words. Check behaviour against them by hand, or in keyboard
  mode. Writing tests is **not** required to finish a task.
- **Phase 7 (optional, last):** turn rows into Vitest cases, with the ID in the test name (for
  example `it('JW-07 held at zone open', …)`).

If a vector disagrees with the rule text, **stop and ask**; do not change either on your own.
Every vector here was checked against a prototype of the written rules on 2026-11-28.

## 0. Defaults and notation

The judging vectors use a narrower window than the live `DEFAULT_TIMING` (−150 to +650 since
2026-11-29), so pass these values explicitly. Unless a vector says otherwise: (`beatMs` 600, `earlyGraceMs` 100, `windowMs` 300,
`lockInDrainMs` 150, `confirmFrames` 2, `trackingGapMs` 150, `minTrackedFrames` 4, `exitLockMinLean` 0.5,
`exitLockMinRise` 0.2, `exitLockLostFrames` 3) and `T0 = 0`.
In a test, any `t0Ms` works; add it to every time below.

**Frames for `judgeWindow`:**

| Notation | Meaning |
|---|---|
| `bg(a)` | Tracked `NEUTRAL` frames every 33 ms at `t = a + 33k`, for every integer `k` with −1000 ≤ t ≤ 550 |
| `L[t1..t2]` | Grid frames with `t1 ≤ t ≤ t2` become `LEFT`. Likewise `R`, `U`, `D`, `N` |
| `x[t1..t2]` | Grid frames in that span become **untracked** (`tracked: false`, `state: 'NEUTRAL'`) |
| `−[t1..t2]` | Remove grid frames in that span (no frame at all) |
| `L@t` | One extra `LEFT` frame at exactly `t`; replaces a grid frame at the same time |
| no `bg` | Only the frames listed exist |

Frames are passed sorted by `tMs`. Example: `bg(0) L[0..33]` is …, N@−66, N@−33, L@0, L@33, N@66, ….

**Readings:** `DIR L @0` = `{ kind: 'DIRECTION', direction: 'LEFT', onsetMs: 0 }`;
`FS` = `NEUTRAL / FALSE_START`; `NT` = `NEUTRAL / NO_TURN`; `TL` = `VOID / TRACKING_LOST`;
`TH` = `VOID / TAB_HIDDEN`; `—` = `null` (no commit arrived; Versus only).

## 1. JW: `judgeWindow`

| ID | Frames | Expected | Why |
|---|---|---|---|
| JW-01 | `bg(0) L[0..33]` | `DIR L @0` | Basic lock |
| JW-02 | `bg(-100) L[-100..-67]` | `DIR L @-100` | −100 is inside the window (inclusive) |
| JW-03 | `bg(-101) L[-101..-68]` | `FS` | −101 is in `[−600, −100)` |
| JW-04 | `bg(300) L[300..333]` | `DIR L @300` | +300 inclusive; confirmed in the drain |
| JW-05 | `bg(301) L[301..334]` | `NT` | +301 is too late |
| JW-06 | `bg(-600) L[-600..-567]` | `FS` | −600 is the first false-start time |
| JW-07 | `bg(-601) L[-601..-568]` | `FS` | Already turned as the zone opens (−601 and −568 both `LEFT`) |
| JW-08 | `bg(-601) L[-634..-601]` | `NT` | Turned and returned before −600: ignored |
| JW-09 | `bg(0) L[-693..495]` | `FS` | Turned during the countdown and held through "LOOK!" |
| JW-10 | `bg(0) L[0..0]` | `NT` | One-frame flick |
| JW-11 | `bg(0) L[0..0] R[33..66]` | `NT` | Direct reversal without neutral never starts a candidate |
| JW-12 | `bg(0) L[0..0] R[33..66] R[132..165]` | `DIR R @132` | Back to neutral at 99, then a new turn |
| JW-13 | `bg(0) L[0..0] x[33..33] L[66..66]` | `DIR L @0` | Untracked frame skipped |
| JW-14 | `bg(0) L[0..33] R[132..165]` | `DIR L @0` | First lock wins |
| JW-15 | `bg(0) L[0..0] L[66..99]` | `DIR L @66` | Flick at 0 cancelled by N@33; the onset is the second run's first frame |
| JW-16 | `bg(0) L[-297..-264] L[0..33]` | `FS` | False start wins over a later valid turn |
| JW-17 | `bg(0) L[-297..-297] L[0..33]` | `DIR L @0` | One-frame flick in the zone is noise |
| JW-18 | `bg(0) x[-99..99]` | `TL` | No lock; 232 ms from −100 to the first tracked frame (132) |
| JW-19 | `bg(0) L[0..33] x[66..528]` | `DIR L @0` | Locked before tracking was lost |
| JW-20 | `bg(0) x[-99..132] L[165..198]` | `TL` | Gap of 265 ms before the lock confirmed |
| JW-21 | `bg(0) L[264..264] x[297..330] L[363..363]` | `DIR L @264` | Untracked frames skipped; confirmed at 363; gap 99 ms |
| JW-22 | `bg(0) L[264..264] x[297..462]` | `TL` | Confirming frame would be after +450; then 186 ms with no tracked frame up to +450 |
| JW-23 | `bg(0) −[297..528] L@300 L@450` | `DIR L @300` | Confirmation at exactly +450 counts; gap of exactly 150 is allowed |
| JW-24 | `bg(0) −[297..528] L@300 L@451` | `NT` | The frame at +451 is ignored; last gap to +450 is exactly 150 |
| JW-25 | no `bg`; `N@50 N@200 N@350` | `TL` | Only 3 tracked frames |
| JW-26 | no `bg`; `N@-100 N@50 N@200 N@350` | `NT` | 4 frames, no gap over 150 |
| JW-27 | `bg(0) L[-297..-264] x[-231..528]` | `FS` | A false start stands after tracking is lost |
| JW-28 | no `bg`; no frames | `TL` | Nothing tracked |
| JW-29 | `bg(0) U[-99..-66]` | `DIR U @-99` | Inside the early grace |
| JW-30 | `bg(0) L[-726..-627]` | `NT` | Returned to neutral (−594) before the zone matters |

**Lost flick** (GAME_DESIGN §4.1, rule 8). In these rows every tracked frame also has `ny = 0` and
`np = 0`, except that `Y@t(v)` sets `ny = v` and `P@t(v)` sets `np = v` on the frame at `t`, keeping
its state. Rows above, and JW-43, have no angles.

| ID | Frames | Expected | Why |
|---|---|---|---|
| JW-35 | `bg(0) Y@99(0.6) x[132..198]` | `DIR R @99` | Well on the way, then 3 frames with no face |
| JW-36 | `bg(0) L[99..99] Y@99(-1.2) x[132..528]` | `DIR L @99` | One turned frame, then lost |
| JW-37 | `bg(0) P@99(-0.5) x[132..528]` | `DIR D @99` | Pitch; a lean of exactly 0.5 counts |
| JW-38 | `bg(0) Y@99(0.49) x[132..528]` | `TL` | Lean under 0.5 |
| JW-39 | `bg(0) Y@66(0.5) Y@99(0.69) x[132..528]` | `TL` | Rose by only 0.19 |
| JW-40 | `bg(0) Y@99(0.6) x[132..165]` | `NT` | Only 2 frames with no face |
| JW-41 | `bg(0) Y@99(0.6) −[132..528]` | `TL` | Frames missing: a stall, not a lost face |
| JW-42 | `bg(0) U[66..66] Y@99(0.9) x[132..528]` | `TL` | The frame before is not `NEUTRAL` |
| JW-43 | `bg(0) L[99..99] x[132..528]` | `TL` | No angles, so the rule is off |
| JW-44 | `bg(0) Y@330(0.6) x[363..429]` | `NT` | After +300 |
| JW-45 | `bg(0) Y@-198(0.8) x[-165..-99]` | `FS` | Onset in the false-start zone |

**Tempo (`beatMs` 450, so the zone is `[−450, −100)`):**

| ID | Frames | Expected | Why |
|---|---|---|---|
| JW-31 | `bg(-451) L[-451..-418]` | `FS` | Already turned as the shorter zone opens |
| JW-32 | `bg(-450) L[-450..-417]` | `FS` | Onset −450 |
| JW-33 | `bg(-451) L[-484..-451]` | `NT` | Returned before −450 |
| JW-34 | `bg(-600) L[-600..-567]` | `NT` | Same as JW-06, but −600 is now before the zone |

## 2. RD: `readRound` finishing time

`t0 = 10000` (performance-time ms). Frames arrive some time after their capture time.

| ID | Situation | Resolves at (wall clock) | Uses |
|---|---|---|---|
| RD-01 | Frame captured 10440 arrives 10470; frame captured 10473 arrives 10500 | 10500 | Frames up to capture 10450 |
| RD-02 | Frame captured 10440 arrives 10560; no other frame | 10550 (grace ends first) | The 10440 frame is **not** used |
| RD-03 | No frames after 10300 | 10550 | — |
| RD-04 | `signal` aborted at 10200 | Rejects with an `AbortError` | — |

## 3. PH: `phaseAt` (round controller)

`t0 = 10000`, `beatMs` 600, no result yet.

| ID | `now` | Phase | Beat shown |
|---|---|---|---|
| PH-01 | 8000 | `READY` (scheduled, before the countdown) | — |
| PH-02 | 8800 | `BEAT_COUNTDOWN` | "READY" |
| PH-03 | 9400 | `BEAT_COUNTDOWN` | "SET" |
| PH-04 | 9399 | `BEAT_COUNTDOWN` | "READY" |
| PH-05 | 10000 | `ACTIVE_WINDOW` | "LOOK!" |
| PH-06 | 10299 | `ACTIVE_WINDOW` | — |
| PH-07 | 10300 | `LOCK_IN` | — |
| PH-08 | 10300 with `beatMs` 450 and `t0` 10000 | `LOCK_IN`; "READY" was at 9100 | — |

## 4. CL: classifier (Phase 3)

Inputs are normalised angles `(ny, np)`: `+ny` = player's right, `+np` = up; `n = angle / threshold`.
`enter` = 1.0, `exit` = 0.6. `v(LEFT) = −ny`, `v(RIGHT) = ny`, `v(UP) = np`, `v(DOWN) = −np`.

| ID | Previous state | `(ny, np)` | Next state | Why |
|---|---|---|---|---|
| CL-01 | NEUTRAL | (0.5, 0.2) | NEUTRAL | Below enter |
| CL-02 | NEUTRAL | (1.0, 0.0) | RIGHT | Enter is inclusive |
| CL-03 | NEUTRAL | (−1.2, 0.3) | LEFT | |
| CL-04 | NEUTRAL | (0.3, −1.1) | DOWN | |
| CL-05 | NEUTRAL | (1.1, 1.2) | UP | Diagonal from neutral: larger axis |
| CL-06 | NEUTRAL | (1.1, −1.1) | RIGHT | Exact tie: yaw wins |
| CL-07 | NEUTRAL | (0.99, 0.99) | NEUTRAL | |
| CL-08 | LEFT | (−0.7, 0.1) | LEFT | Hysteresis |
| CL-09 | LEFT | (−0.59, 0.59) | NEUTRAL | Both below exit |
| CL-10 | LEFT | (−0.6, 0.0) | LEFT | 0.6 is not below exit |
| CL-11 | LEFT | (−1.0, 1.3) | LEFT | Diagonal continues the previous direction |
| CL-12 | LEFT | (−0.5, 1.2) | UP | Direct switch: own value < exit, other ≥ enter |
| CL-13 | LEFT | (1.2, 0.0) | RIGHT | Direct switch (judging still needs neutral first, JW-11) |
| CL-14 | LEFT | (−0.3, 0.8) | LEFT | Neither exit nor switch applies |
| CL-15 | UP | (0.2, 0.65) | UP | |
| CL-16 | LEFT | untracked frame | LEFT (internal); emits `tracked: false` | State is kept across lost frames |

## 5. RR: `resolveRound`

`readings` are **by seat**: `[seat 0, seat 1]`. Shorthand `L` = `DIR L @0` (onset does not matter
here). Every resolved row also gives `resolvedRounds` +1, consecutive void counts `[0, 0]` and
`roundId` +1; every void row gives `roundId` +1 and leaves `resolvedRounds` unchanged.

**Versus base `V0`:** `mode 'VERSUS'`, `roundId 1`, `attackerSeat 0`, `lives [3,3]`,
`falseStartWarned [false,false]`, `voidConsecutive [0,0]`, `voidTotal [0,0]`, `resolvedRounds 0`,
`suddenDeath false`, `score 0`, `over null`.

| ID | State | Readings | Outcome | State after |
|---|---|---|---|---|
| RR-V01 | V0 | `[L, L]` | `HIT`, `lifeLostSeat 1` | lives `[3,2]`; `attackerSeat 1` (Duel rule: swap) |
| RR-V02 | V0 | `[L, R]` | `SAFE` | `attackerSeat 1` |
| RR-V03 | V0 | `[L, NT]` | `HIT`, `lifeLostSeat 1` | lives `[3,2]` |
| RR-V04 | V0 | `[NT, L]` | `FORFEIT` | `attackerSeat 1`; lives unchanged |
| RR-V05 | V0 | `[NT, NT]` | `FORFEIT` | `attackerSeat 1` |
| RR-V06 | V0 | `[TL, L]` | `VOID`, causes `[{0, TRACKING_LOST}]` | `voidConsecutive [1,0]`, `voidTotal [1,0]`; `attackerSeat 0` |
| RR-V07 | V0 | `[FS, L]` | `VOID`, causes `[{0, FALSE_START_WARNING}]` | `falseStartWarned [true,false]`; counts unchanged |
| RR-V08 | V0 | `[FS, FS]` | `VOID`, causes `[{0, FSW}, {1, FSW}]` | warned `[true,true]` |
| RR-V09 | V0, warned `[true,false]` | `[FS, L]` | `FORFEIT` | `attackerSeat 1` |
| RR-V10 | V0, warned `[false,true]` | `[L, FS]` | `HIT`, `lifeLostSeat 1` | |
| RR-V11 | V0, warned `[true,false]` | `[FS, FS]` | `VOID`, causes `[{1, FSW}]` | warned `[true,true]` |
| RR-V12 | V0 | `[—, L]` | `VOID`, causes `[{0, NET_TIMEOUT}]` | `voidConsecutive [1,0]` |
| RR-V13 | V0 | `[—, —]` | `VOID`, causes `[{0, NET_TIMEOUT}, {1, NET_TIMEOUT}]` | counts unchanged |
| RR-V14 | V0 | `[TL, TH]` | `VOID`, causes `[{0, TRACKING_LOST}, {1, TAB_HIDDEN}]` | `voidConsecutive [1,1]` |
| RR-V15 | V0 | `[TL, FS]` | `VOID`, causes `[{0, TRACKING_LOST}]` | warned unchanged (rule 1 first) |
| RR-V16 | V0, `attackerSeat 1` | `[R, R]` | `HIT`, `lifeLostSeat 0` | `attackerSeat 0` (Duel rule: swap) |
| RR-V17 | V0, `attackerSeat 1` | `[L, NT]` | `FORFEIT` | `attackerSeat 0` |

`FSW` = `FALSE_START_WARNING`. Causes are listed in seat order.

**Endless base `E0`:** as `V0` but `mode 'ENDLESS'` and `attackerSeat 1` (the AI). Seat 0 is the player.

| ID | State | Readings | Outcome | State after |
|---|---|---|---|---|
| RR-E01 | E0 | `[L, L]` | `HIT`, `lifeLostSeat 0` | lives `[2,3]`; `attackerSeat 1`; `score 0` |
| RR-E02 | E0 | `[R, L]` | `SAFE` | `score 1`; `attackerSeat 1` (no swap) |
| RR-E03 | E0 | `[NT, L]` | `HIT`, `lifeLostSeat 0` | |
| RR-E04 | E0, lives `[1,3]` | `[L, L]` | `HIT`, `lifeLostSeat 0` | lives `[0,3]`; `over {winnerSeat 1, reason 'LIVES'}` |
| RR-E05 | E0 | `[FS, L]` | `VOID`, causes `[{0, FSW}]` | warned `[true,false]` |
| RR-E06 | E0 | `[L, NT]` | `FORFEIT` | `attackerSeat 1`; score and lives unchanged |
| RR-E07 | E0, `resolvedRounds 40` | `[R, L]` | `SAFE` | `over null` (no round cap) |

## 6. MC: match counters and match end

| ID | State | Input | Result |
|---|---|---|---|
| MC-01 | V0, `voidConsecutive [2,0]` | `[TL, L]` | `[3,0]` → `over {winnerSeat 1, 'FORFEIT_STALL'}` |
| MC-02 | V0, `voidTotal [7,0]` | `[TL, L]` | total `[8,0]`, consecutive `[1,0]` → `over {1, 'FORFEIT_STALL'}` |
| MC-03 | V0, `voidConsecutive [2,2]` | `[TL, TL]` | `[3,3]` → `over {winnerSeat null, 'ABANDONED'}` |
| MC-04 | V0, `voidConsecutive [2,2]` | `[—, —]` | unchanged `[2,2]`; `over null` |
| MC-05 | V0, `voidConsecutive [2,1]`, `voidTotal [5,4]` | `[L, R]` | `SAFE`; consecutive `[0,0]`; total `[5,4]` |
| MC-06 | V0, `voidConsecutive [2,0]` | `[FS, L]` (unwarned) | warning void; counts unchanged `[2,0]` |
| MC-07 | V0, `voidConsecutive [2,0]` | `applyVoid` with causes `[{0, DISCONNECT}]` | counts unchanged; `over null` |
| MC-08 | V0, `resolvedRounds 39`, lives `[2,3]` | `[L, R]` | `resolvedRounds 40` → `over {1, 'ROUND_CAP'}` |
| MC-09 | V0, `resolvedRounds 39`, lives `[2,2]` | `[L, R]` | `suddenDeath true`; `over null` |
| MC-10 | V0, `suddenDeath true`, `resolvedRounds 41`, lives `[2,2]` | `[L, L]` | lives `[2,1]` → `over {0, 'SUDDEN_DEATH'}` |
| MC-11 | V0, `suddenDeath true`, lives `[2,2]` | `[L, R]` | `SAFE`; `over null` |
| MC-12 | V0, `resolvedRounds 39`, lives `[3,1]` | `[L, L]` | lives `[3,0]` → `over {0, 'LIVES'}` |
| MC-13 | V0, `resolvedRounds 39`, lives `[2,2]` | `[L, L]` | lives `[2,1]`, `resolvedRounds 40` → `over {0, 'ROUND_CAP'}` |
| MC-14 | V0, `suddenDeath true`, lives `[1,1]` | `[L, L]` | lives `[1,0]` → `over {0, 'SUDDEN_DEATH'}` (sudden death checked first) |
| MC-15 | V0, `voidConsecutive [2,0]` | `[—, L]` | `[3,0]` → `over {1, 'FORFEIT_STALL'}` (one missing side is counted) |
| MC-16 | E0, `voidConsecutive [2,0]` | `[TL, L]` | `[3,0]`; `recalibrate true`; `over null` |
| MC-17 | E0, `voidConsecutive [3,0]` | `resumeAfterRecalibration` | `[0,0]` |
| MC-18 | E0, `voidTotal [20,0]` | `[TL, L]` | `recalibrate false`; `over null` (no total limit in Endless) |
| MC-19 | E0 | `[L, R]` | `SAFE`; `score 1`; `dodges 1` |
| MC-20 | E0 | `[L, R]` with `{ unique: true }` | `SAFE`; `score 2`; `dodges 1` |
| MC-21 | E0 | `[L, L]` with `{ unique: true }` | `HIT`; lives `[2,3]`; `score 0`; `dodges 0` |
| MC-22 | E0, `resolvedRounds 2` | `[L, R]` | `score 1` (last round of batch 1) |
| MC-23 | E0, `resolvedRounds 3` | `[L, R]` | `score 2` (batch 2) |
| MC-24 | E0, `resolvedRounds 3` | `[L, R]` with `{ unique: true }` | `score 4` |
| MC-25 | E0, `resolvedRounds 10`, `score 7` | `[L, R]` with `{ unique: true }` | `score 15` (batch 4, adds 8) |

## 7. TM: `timingForRound` and `predictorWeight` (Endless ramp)

`batch = floor(resolvedRounds / 3) + 1` sets `beatMs`; `step = floor(dodges / 5)` sets the predictor
weight. Compare weights with `toBeCloseTo` (floating point).

| ID | Mode, `resolvedRounds` | batch | `beatMs` |
|---|---|---|---|
| TM-01 | Endless, 0 | 1 | 600 |
| TM-02 | Endless, 2 | 1 | 600 |
| TM-03 | Endless, 3 | 2 | 575 |
| TM-04 | Endless, 15 | 6 | 475 |
| TM-05 | Endless, 18 | 7 | 450 |
| TM-06 | Endless, 500 | 167 | 100 (technical floor) |
| TM-07 | Versus, any | — | 600 (base unchanged) |

| ID | `dodges` | step | Predictor weight |
|---|---|---|---|
| TM-08 | 0 and 4 | 0 | 0 |
| TM-09 | 5 | 1 | 0.05 |
| TM-10 | 25 | 5 | 0.25 |
| TM-11 | 30 | 6 | 0.30 |
| TM-12 | 74 | 14 | 0.70 |
| TM-13 | 75 and 500 | 15, 100 | 0.75 |

## 8. RNG: `createRng` (mulberry32)

| ID | Seed | First three `next()` values (10 d.p.) | `state()` after three |
|---|---|---|---|
| RNG-01 | 1 | 0.6270739406, 0.0027357212, 0.5274470400 | 1199730144 |
| RNG-02 | 42 | 0.6011037519, 0.4482905590, 0.8524657935 | 1199730185 |
| RNG-03 | 42, then `rngFromState(state after one draw)` | the next value equals 0.4482905590 | — |

## 8a. UR: `rollUniqueRound` (Endless unique rounds)

`K` = all three kinds in order `MULTI-FINGER, OFFBEAT, DESYNC`. `slot` is the unique position in the
cycle (`unique.everyRounds`, 5), counting from 0. Every call to `rollUniqueRound` draws exactly two numbers.

| ID | Input | Expected |
|---|---|---|
| UR-01 | Endless, `resolvedRounds % 5 ≠ slot`, `K`, any RNG | `null` |
| UR-02 | Endless, `resolvedRounds 7`, `slot 2`, kinds `[]` | `null` |
| UR-03 | Versus, any | `null` |
| UR-04 | Endless, `resolvedRounds 7`, `slot 2`, `K`, AI `UP`, 10 000 rolls | all fire; each kind about a third; no `MULTI-FINGER` `second` is `UP`, and the other three are about equal; every `OFFBEAT` pause is in `[500, 1100]` |
| UR-05 | After any call | the RNG has advanced by exactly 2 draws |
| UR-07 | `uniqueSlot(seed, cycle)` over many seeds and cycles | always 1, 2, 3 or 4, each about a quarter; the same inputs give the same slot |
| UR-06 | `beatAt` with `T0 10000`, `beatMs 600`, `offbeatPauseMs 800` | countdown starts 8000; "READY" 8000, "SET" 8600, `WAIT` 9200, "LOOK!" 10000 |
| UR-08 | Only `LEFT` and `RIGHT` allowed: `K`, then kinds `[MULTI-FINGER]` | `K` never gives `MULTI-FINGER`; `[MULTI-FINGER]` gives `null` |
| UR-09 | `resolveRound`, AI `UP`, `alsoPointed LEFT`, unique, first round; player `UP`, `LEFT`, `RIGHT`, then `NO_TURN` | `HIT`, `HIT`, `SAFE` (score 2), `HIT` |

## 8b. BR: shared catch rule, round planner and battle royale

| ID | Input | Expected |
|---|---|---|
| BR-01 | `isCaught(reading, UP, LEFT)` for `UP`, `LEFT`, `RIGHT`, `NEUTRAL`, `VOID`, `null` | `true`, `true`, `false`, `true`, `true`, `true` |
| BR-02 | `matchedFinger(reading, UP, LEFT)` for `UP`, `LEFT`, `NEUTRAL` | `UP`, `LEFT`, `UP` |
| BR-03 | `resolveBattleRound`, seats 0 and 1, arrow `UP`, second `LEFT`; they turn `LEFT`, `RIGHT` | seat 0 loses a life; seat 1 does not |
| BR-04 | As BR-03, but both turn `UP` and `LEFT` | `saved true`; nobody loses a life |
| BR-05 | Arrow `LEFT`, allowed `[LEFT, RIGHT]`; seats turn `UP`, `RIGHT` | seat 0 caught (`UP` is not in play); seat 1 safe |
| BR-06 | `createRoundPlanner` with `pickDirection`, rounds `resolvedRounds` 0, 1, … | one unique round per 5, never the 1st; `beatMs` as TM; `speedUp` only on the first round of a faster batch; `countInMs` = banners + `2·beatMs` + `offbeatPauseMs` |
| BR-07 | The same planner after `reset()` | the next round has `speedUp false` |
| BR-08 | Referee: round N of a battle, default settings | `beatMs = max(600 − 25 · floor((N − 1) / 3), 100)`; `t0` is `maxOneWay + scheduleMarginMs + countInMs` ahead; the schedule carries the finger |
| BR-09 | A guest sends `start`; the host sends `start` with `lives 2` or `directions 3` | no battle starts |

## 9. AI: prediction and choice

`L` = `LEFT`, `R` = `RIGHT`, `U` = `UP`, `D` = `DOWN`. Distributions are listed as UP, DOWN, LEFT, RIGHT.

| ID | Input | Expected |
|---|---|---|
| AI-01 | `predictDodge([])` | `null` |
| AI-02 | `predictDodge([L])` | 0.2, 0.2, 0.4, 0.2 (frequency) |
| AI-03 | `predictDodge([L,L,L,R])` | 0.125, 0.125, 0.5, 0.25 (context `L,R` never seen before → frequency) |
| AI-04 | `predictDodge([L,R,L,R,L,R])` | 1/6, 1/6, 0.5, 1/6 (context `L,R` seen twice, both followed by `L`) |
| AI-05 | `predictDodge([U×8, D×4])` | 1/6, 0.5, 1/6, 1/6 (Markov beats the overall frequency) |
| AI-06 | `createRng(42)`; `aiChoose([], 0, rng)` twice | `DOWN`, then `LEFT` (uniform; `r2` 0.448 falls in DOWN) |
| AI-07 | `createRng(42)`; `aiChoose([L×10], 75, rng)` | `LEFT` (`r1` 0.601 < 0.75 → Markov: LEFT 0.75) |
| AI-08 | Seeds 1 to 10000, dodges 0, history `[L,L,L]` | each direction 0.25 ± 0.02 |
| AI-09 | Seeds 1 to 10000, dodges 75, history `[L×10]` | `LEFT` 0.625 ± 0.02 |
| AI-10 | `LocalMatchHost`: change the player's round-N reading | The AI's round-N choice is unchanged; it was committed before `ROUND_SCHEDULED` |
| AI-11 | History recording | `SAFE` with player `R` adds `R`; `HIT` with player `NT` adds nothing; a void adds nothing |
