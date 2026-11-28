# Game Design

A beat-driven "Don't Look That Way" (*Acchi Muite Hoi*) duel played with your head.
This file is the source of truth for **rules and timing**. State machine: [ARCHITECTURE.md](ARCHITECTURE.md#6-state-machine).
Networking: [MULTIPLAYER.md](MULTIPLAYER.md). Presentation: [UI_AND_THEME.md](UI_AND_THEME.md).

## 1. Terms

| Term | Meaning |
|---|---|
| Direction | `UP`, `DOWN`, `LEFT`, `RIGHT`, in the player's **own** frame (`LEFT` = the player's left) |
| `NEUTRAL` | No valid turn was locked |
| Void | The round could not be judged fairly. It is replayed and changes no lives or roles |
| Resolved round | A round ending in `HIT`, `SAFE` or `FORFEIT` |

Directions are compared as canonical labels. Rendering mirrors the opponent's head so that their
`LEFT` appears on screen-left. "Same direction" then looks the same as it is judged. Mirroring never
reaches the engine or the network.

## 2. Core loop

- Two sides with **3 lives** each: player vs. AI, or player vs. player.
- One side is Attacker and the other Defender. The match seed (local) or server picks the first Attacker.
- Both turn on the same beat. Neither sees the other's choice until both are locked.
- The first side to reduce the opponent to 0 lives wins.

| Attacker | Defender | Outcome | Lives | Next Attacker |
|---|---|---|---|---|
| Direction D | Direction D | `HIT` | Defender −1 | **Same Attacker** |
| Direction D | Different direction | `SAFE` | none | Roles swap |
| Direction D | `NEUTRAL` | `HIT` (auto) | Defender −1 | Same Attacker |
| `NEUTRAL` | anything | `FORFEIT` | see §5.2 | Roles swap |

A successful attack keeps the initiative, so combos are possible. With uniformly random choices, each
attack hits with probability 1/4, and a given streak sweeps all 3 lives with probability 1/64.

## 3. Resolution order

The engine applies the first matching rule:

1. Either reading is `VOID` → void.
2. Either side has a `FALSE_START` and has not yet been warned → warn each such side, then void.
3. Attacker is `NEUTRAL` → `FORFEIT` (this also covers both being `NEUTRAL`).
4. Defender is `NEUTRAL` → `HIT`.
5. Directions match → `HIT`; otherwise `SAFE`.

A Defender must auto-lose on `NEUTRAL`: otherwise holding still is always "different" and always safe.

## 4. Round timeline

All times are milliseconds relative to **`T0`**, the "LOOK!" beat. All values live in one
`TimingConfig` object that is shared by client and server.

| Phase | Time | What happens |
|---|---|---|
| `READY` | before −1800 | Role banner. Each side must hold neutral for **500**. After **4000**, show a "face front" prompt with a recalibrate option. No countdown starts until ready |
| `BEAT_COUNTDOWN` | −1800 / −1200 / −600 | "3", "2", "1" at a 600 beat (100 BPM) |
| `ACTIVE_WINDOW` | 0 to +300 | "LOOK!" at 0. A movement **onset** is valid from **−100** to **+300** |
| `LOCK_IN` | +300 to +450 | Process late frames, judged by capture time. Then emit one reading |
| `RESOLVE` | local: from +450; online: when the result arrives (server deadline +1500) | Reveal both directions; **500** |
| `HIT_FEEDBACK` | 1500 | Impact, life loss, dizzy stars, smug bounce |
| `ROLE_SWAP` | 1000 | After `SAFE` or `FORFEIT`: badges exchange |
| void notice | 1200 | Reason banner (`VOID` phase), then `READY` |

```
 -1800     -1200     -600      -100   0 "LOOK!"      +300    +450
   "3"       "2"      "1"        |    |               |       |
   |---------|---------|---------|----|== window =====|-drain-|--> RESOLVE
   |<------- false-start zone ------->|
                       ^ -600        ^ onsets accepted from here
```

| `TimingConfig` key | Default |
|---|---|
| `readyHoldMs` / `readyPromptMs` | 500 / 4000 |
| `beatMs` | 600 |
| `earlyGraceMs` | 100 |
| `windowMs` | 300 |
| `lockInDrainMs` | 150 |
| `resolveRevealMs` | 500 |
| `hitFeedbackMs` / `roleSwapMs` / `voidNoticeMs` | 1500 / 1000 / 1200 |
| `serverCommitDeadlineMs` | 1500 (after `T0`) |

The window is accurate only if players move **on the rhythm**. Reacting to the "LOOK!" cue takes
longer than 300 ms for many people once head travel is included. Tutorial copy must say
**"Turn ON the beat!"** and practice rounds must teach it. See Open Decisions.

### 4.1 Lock rules

- A **candidate** starts at the first sample classified as a direction after a `NEUTRAL` sample.
- It is **confirmed** by 2 consecutive samples with the same direction. **Onset** is the capture time of the first.
- The confirming sample may fall just after +300, within the drain period, if the onset was in the window.
- **First confirmed direction wins.** Later flicks, returns and reversals are ignored.
- A one-sample flick is noise and does not lock.
- Diagonals use the dominant axis only if it leads by the classifier margin; otherwise the sample is `NEUTRAL`.

### 4.2 False starts

A false start is a direction confirmed with onset in **[−600, −100)**. It applies even if the head
returns to neutral. Earlier movement is ignored.

- A side's **first** false start in a match voids the round with a warning.
- Every later one is read as `NEUTRAL` (rules 3 to 5 apply).

## 5. Edge cases

### 5.1 `NEUTRAL` reasons

| Reason | Meaning |
|---|---|
| `NO_TURN` | No direction confirmed with a valid onset |
| `AMBIGUOUS` | The head moved but stayed in the diagonal margin |
| `FALSE_START` | See §4.2 |

Show the reason on the result screen, so a player can tell a rules loss from a tracking problem.

### 5.2 Forfeit limit

Count each side's consecutive forfeits **across its own attack turns**. A confirmed attack direction
resets the count. On the **third**, that Attacker loses 1 life and the count resets. Roles still swap.
This stops endless stalling and is the only way an Attacker loses a life.

### 5.3 Voids

| Void reason | Trigger | Attributed to |
|---|---|---|
| `TRACKING_LOST` | Before any lock: a face gap over 150 ms within −100 to +450, or fewer than 4 tracked samples there | That side |
| `TAB_HIDDEN` | Page hidden during countdown, window or lock-in | That side |
| `SCHEDULE_MISSED` | Online schedule arrived after the "3" beat was due | That side |
| `NET_TIMEOUT` | No commit by the server deadline | The missing side |
| `DISCONNECT` | Connection lost mid-round | Handled by the grace budget, not void counts |
| `FALSE_START_WARNING` | Issued by the engine (§3, rule 2) | Not counted |

- A lock confirmed before tracking is lost still counts, since turning far can hide landmarks.
- A void is **never** converted to `NEUTRAL`.
- Local: 3 consecutive voids pause the match for recalibration.
- Online anti-stall: a side with 3 consecutive attributed voids, or 8 in one match, forfeits the match.
  The counts include `TRACKING_LOST`, `TAB_HIDDEN`, `SCHEDULE_MISSED` and `NET_TIMEOUT`.
  A resolved round resets the consecutive count. The first two consecutive voids show a fix-it hint.

### 5.4 Ties and long matches

- Each round removes at most one life from one side (a hit or a forfeit penalty), so both sides cannot be eliminated at once.
- After **40 resolved rounds**, the side with more lives wins.
- If lives are level, enter **sudden death**: the next life lost decides it. Voids do not count towards 40.
- If both players disconnect past grace, the match is **abandoned** with no winner.

### 5.5 Other cases

| Case | Handling |
|---|---|
| No face during `READY` | Wait and prompt; no countdown |
| Several faces | Track one face only; show a "one player in frame" hint |
| Player moves their seat | `READY` fails to reach neutral → offer recalibration. Online time limits are in [MULTIPLAYER.md](MULTIPLAYER.md) |
| Leave button | Immediate forfeit after confirmation |

## 6. Modes

### 6.1 Single-player

The same rules, timeline and engine as online. A local host plays the server's role.

**Fairness invariant:** the AI fixes its direction and tell when the round is **scheduled**, using only
the seed, match state and **earlier** rounds. It never reads the current round's samples.

**AI goal:** when attacking, match the player's likely dodge. When defending, avoid the player's likely
attack. Each prediction therefore keeps separate attack and dodge histories.

**Tells:** on beat "1" the AI head leans towards a "tell" direction. A truthful tell matches the real
choice; a feint does not. A tell is useful to the player in both roles.

| Tier | Name | Tell rate | Truthful when shown | Predictor weight | Predictor |
|---|---|---|---|---|---|
| 1 | Rookie | 0.80 | 0.90 | 0.00 | none (uniform) |
| 2 | Raider | 0.50 | 0.70 | 0.40 | direction frequency, last 10 |
| 3 | Boss | 0.30 | 0.50 | 0.65 | order-2 Markov, falling back to frequency |

- With probability = predictor weight the AI uses its prediction; otherwise it picks uniformly.
- **Escalation:** for each life the AI has lost, tell rate −0.05 and predictor weight +0.05 (Rookie's stays 0).
  The uniform share never drops below 0.25.
- The AI never false-starts, voids or returns `NEUTRAL` in v1.
- Values are starting points for playtests. Use a seeded RNG so tests are deterministic.

### 6.2 Online 1v1

Two browsers join by room code. There is no local hotseat. Each player sees the **opponent's captured
face** on the floating head. A rematch needs both players to accept; lives, counters and warnings reset.

### 6.3 Practice

Calibration ends with unlimited practice beats showing the detected direction and onset offset
(for example "+120 ms" or "too early"). No lives are involved. Offer a skip button.

## 7. Open Decisions

Defaults below are assumptions. Change them here first, then in `TimingConfig` or rules config.

| # | Question | Current default | Decide by |
|---|---|---|---|
| 1 | Is a 300 ms window playable? | 300. Playtest gate: if under 90% of deliberate turns lock after practice, tune grace and offsets first, then consider 400 | Phase 3 exit |
| 2 | Early grace and false-start zone | −100; [−600, −100) | Phase 3 |
| 3 | Camera latency offset when capture time is unavailable | Constant 60 ms. A per-device calibration would mix in human anticipation | Phase 2 |
| 4 | Is keep-attack-on-hit too swingy? | Keep (chosen by the project owner) | Revisit after playtests |
| 5 | Defender auto-hit on `NEUTRAL` with imperfect tracking | Keep; void rules and reason text reduce unfairness | Phase 3 |
| 6 | Forfeit limit, void caps, 40-round cap | 3 / 3 consecutive and 8 total / 40 | Phase 5 |
| 7 | Client trust | A modified client can fake its own input but cannot see the opponent's early. Accepted for casual play | Revisit only if ranked play is added |
| 8 | Inference on main thread or worker | Main thread behind an adapter | Phase 2 profiling |
| 9 | Head geometry | Procedural helmet and face plate; a custom GLB or MediaPipe canonical face mesh are later options | Phase 1 |
| 10 | Shipped title | Codename "Look Away!". Do not use "Face Raiders", "3DS" or other Nintendo names or assets in the product | Before deployment |
| 11 | AI tier values | Table in §6.1 | Phase 3 playtests |
