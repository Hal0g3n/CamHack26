# Game Design

A beat-driven "Don't Look That Way" (*Acchi Muite Hoi*) duel played with your head.
This file is the source of truth for **rules and timing**. Worked examples with exact results:
[TEST_VECTORS.md](TEST_VECTORS.md). State machine: [ARCHITECTURE.md](ARCHITECTURE.md#6-state-machine).
Networking: [MULTIPLAYER.md](MULTIPLAYER.md). Presentation: [UI_AND_THEME.md](UI_AND_THEME.md).

## 1. Terms

| Term | Meaning |
|---|---|
| Direction | `UP`, `DOWN`, `LEFT`, `RIGHT`, in the player's **own** frame (`LEFT` = the player's left) |
| `NEUTRAL` | No valid turn was locked |
| Frame / sample | One classified camera frame: capture time, tracked or not, and a `DirectionState` |
| Candidate | A possible turn that has started but is not yet confirmed (§4.1) |
| Lock | A confirmed turn. Its **onset** is the capture time of its first frame |
| Void | The round could not be judged fairly. It is replayed and changes no lives, roles or score |
| Resolved round | A round ending in `HIT`, `SAFE` or `FORFEIT` |
| Seat | `0` or `1`. In Endless, the player is seat `0` and the AI is seat `1` |

Directions are compared as canonical labels. Rendering mirrors heads so that a `LEFT` turn appears on
screen-left. "Same direction" then looks the same as it is judged. Mirroring never reaches the engine
or the network.

## 2. Modes and core loop

There are two match modes. Both use the same engine, rules and timeline.

| Mode | Where | Attacker | Ends when |
|---|---|---|---|
| **Versus** | Online 1v1 by room code ([§6.2](#62-online-1v1)) | Alternates by the table below | A side reaches 0 lives, the round cap (§5.3), or a forfeit/abandon rule |
| **Endless** | Solo vs. AI ([§6.1](#61-endless-solo)) | **Always the AI.** The player always defends | The player reaches 0 lives |

- Each side starts with **3 lives**. One side is Attacker and the other Defender.
- Both turn on the same beat. Neither sees the other's choice until both are locked.
- The Attacker's choice is shown as a pointing finger ([UI](UI_AND_THEME.md#4-heads-and-the-pointing-hand)).

| Attacker | Defender | Outcome | Lives | Next Attacker (Versus) | Endless |
|---|---|---|---|---|---|
| Direction D | Direction D | `HIT` | Defender −1 | **Roles swap** (Duel rule) | Player −1 life |
| Direction D | Different direction | `SAFE` | none | Roles swap | A dodge: score + the batch number, doubled in a unique round (§6.1) |
| Direction D | `NEUTRAL` | `HIT` (auto) | Defender −1 | Roles swap | Player −1 life |
| `NEUTRAL` | anything | `FORFEIT` | none | Roles swap | Cannot happen (the AI always turns); if it does, nothing changes |

- **Duel rule (2026-11-29, by the project owner, replacing keep-attack-on-hit):** roles swap after
  every round, a hit included. Each side has 3 lives, so the first to 3 catches wins.
  `RulesConfig.keepAttackOnHit` (`false`) brings the old rule back. With uniformly random choices,
  each attack hits with probability 1/4.
- A `FORFEIT` never costs a life and has **no streak penalty**. In Versus, stalling by forfeiting is
  bounded only by the round cap (§5.3).
- Only Defenders lose lives, and each round removes at most one life.

| `RulesConfig` key | Default | Used in |
|---|---|---|
| `startingLives` | 3 | Both |
| `roundCap` | 40 resolved rounds | Versus |
| `voidConsecutiveLimit` | 3 | Versus: forfeits the match. Endless: pauses for recalibration (§5.2) |
| `voidTotalLimit` | 8 per match | Versus |
| `ramp.dodgesPerStep` / `ramp.predictorStep` / `ramp.predictorMax` | 5 / 0.05 / 0.75 | Endless (§6.1) |
| `ramp.beatStepMs` / `ramp.beatMinMs` | 25 / 100 (a technical floor, not a cap) | Endless (§6.1) |
| `batchSize` | 3 resolved rounds | Endless: batches (§6.1) |
| `unique.multiplier` | 2 | Endless unique rounds (§6.1.1) |
| `unique.everyRounds` | 5 resolved rounds | Endless: one unique round per cycle (§6.1.1), separate from batches |

## 3. Resolution order

The engine applies the first matching rule. A missing reading (`null`, Versus only) is treated as a
`VOID` with reason `NET_TIMEOUT` for that seat.

1. Either reading is `VOID` → void. Every seat with a `VOID` (or `null`) reading is a cause.
2. Either side has a `FALSE_START` and has not yet been warned this match → mark each such side
   warned, then void with `FALSE_START_WARNING`.
3. Attacker is `NEUTRAL` (any reason) → `FORFEIT`. This also covers both being `NEUTRAL`.
4. Defender is `NEUTRAL` (any reason) → `HIT`.
5. Directions match → `HIT`; otherwise `SAFE`.

A Defender must auto-lose on `NEUTRAL`: otherwise holding still is always "different" and always safe.

After a resolved round: `resolvedRounds` +1 and both sides' consecutive void counts reset to 0.
After every round, resolved or void, `roundId` +1.

## 4. Round timeline

All times are milliseconds relative to **`T0`**, the "LOOK!" beat. All values live in one
`TimingConfig` object that is shared by client and server ([ARCHITECTURE.md](ARCHITECTURE.md#72-config-objects)).
`beatMs` is 600 in Endless at the start and shrinks after each batch (§6.1); every value written
below as `beatMs` moves with it. **Online Versus is slower** (`VERSUS_TIMING`, 2026-11-29, by the
project owner): `beatMs` 900, a 2000 role card (`roundIntroMs`) between the schedule and "READY",
reveal 1500, hit feedback 1800 and role swap 1500. The grace, window and drain are unchanged.

| Phase | Time | What happens |
|---|---|---|
| `READY` | before `−2·beatMs` | Role banner. The player must hold neutral for **500** (`readyHoldMs`). After **4000**, show a "face front" prompt with a recalibrate option. No countdown starts until ready |
| `BEAT_COUNTDOWN` | `−2·beatMs`, `−beatMs` | "READY", "SET" (−1200 / −600 at 100 BPM) |
| `ACTIVE_WINDOW` | 0 to +650 | "LOOK!" at 0. A turn **onset** is valid from **−150 to +650, both included** |
| `LOCK_IN` | +650 to +800 | A candidate may still be confirmed by a frame captured up to **+800, included**. The reading is final when the first frame captured after +800 arrives, or at **+900** wall clock (`lateFrameGraceMs`), whichever is first |
| `RESOLVE` | local: once the reading is final; online: when the result arrives (server deadline +1500) | Reveal both directions; **500** (Versus 1500) |
| `HIT_FEEDBACK` | 1500 (Versus 1800) | Impact, life loss, dizzy stars, smug bounce |
| `ROLE_SWAP` | 1500 | Versus only, after every round: a "Swap!" card with the new role and what to do |
| void notice | 1200 | Reason banner (`VOID` phase), then `READY` |

```
 -1200     -600      -150   0 "LOOK!"      +650    +800
 "READY"    "SET"        |    |               |       |
   |---------|-----------|----|== window =====|-drain-|--> RESOLVE
             |<- false-start ->|
             ^ -beatMs         ^ onsets accepted from here (inclusive)
```

| `TimingConfig` key | Default | Meaning |
|---|---|---|
| `readyHoldMs` / `readyPromptMs` | 500 / 4000 | Neutral hold needed in `READY` / when to show the prompt |
| `localScheduleLeadMs` | 200 | Solo: gap between scheduling a round and "READY" |
| `beatMs` | 600 | Countdown beat; the false-start zone starts at `−beatMs` |
| `earlyGraceMs` | 150 | Valid onsets start at `−earlyGraceMs` |
| `windowMs` | 650 | Valid onsets end at `+windowMs` (inclusive) |
| `lockInDrainMs` | 150 | Confirming frames accepted up to `windowMs + lockInDrainMs` (+800, inclusive) |
| `lateFrameGraceMs` | 100 | Wall-clock wait after +800 for late frames |
| `confirmFrames` | 2 | Consecutive same-direction tracked frames that confirm a candidate |
| `exitLockMinLean` / `exitLockMinRise` | 0.5 / 0.2 | Lost flick (§4.1, rule 8): shares of the direction's threshold |
| `exitLockLostFrames` | 3 | Lost flick: frames with no face that must follow |
| `trackingGapMs` | 150 | A gap **longer** than this voids (§5.2) |
| `minTrackedFrames` | 4 | Fewer tracked frames than this in −150 to +800 voids (§5.2) |
| `resolveRevealMs` | 500 | |
| `attackRevealMs` | −160 | Endless and battle royale: the finger starts extending at `T0 − 160` and is fully out on "LOOK!" (project owner, 2026-11-29). Unused in Versus |
| `hitFeedbackMs` / `roleSwapMs` / `voidNoticeMs` | 1500 / 1000 / 1200 | |
| `offbeatPauseMs` | 0 | Endless OFFBEAT: set per round; the pause between "SET" and `T0` (§6.1.1) |
| `offbeatPauseMinMs` / `offbeatPauseMaxMs` | 500 / 1100 | Endless OFFBEAT pause range |
| `uniqueBannerMs` | 2500 | The unique-round banner, added to the schedule lead before "READY" |
| `speedUpCalls` / `speedUpRestBeats` | 3 / 1 | The "FASTER" banner, in beats of the round's new `beatMs`, added to the lead before "READY" |
| `desyncBeatFraction` | 0.55 | Endless DESYNC sound delay as a share of `beatMs` |
| `serverCommitDeadlineMs` | 1500 (after `T0`) | Versus only |

The window is accurate only if players move **on the rhythm**. Reacting to the "LOOK!" cue takes
longer than 400 ms for some people once head travel is included, so the window runs to +650
(project owner, 2026-11-29). Tutorial copy must still say
**"Turn ON the beat!"** and practice rounds must teach it. See Open Decisions.

### 4.1 Lock rules

These rules are applied by `judgeWindow` to the classified frames of one round. Frames come from the
classifier, which already turns diagonals into a direction
([ARCHITECTURE.md](ARCHITECTURE.md#53-head-pose-and-classification)), so judging never sees a diagonal.

1. **Untracked frames are skipped.** A frame with no face neither starts, confirms nor breaks a
   candidate. Long gaps are handled by the void rule in §5.2.
2. **A candidate starts only straight after a `NEUTRAL` frame**: the first tracked frame with a
   direction whose previous tracked frame was `NEUTRAL`. Going from one direction straight to another
   (for example `LEFT` then `RIGHT`) does **not** start a candidate. The head must return to neutral
   first; it may then turn again, still inside the window.
3. **Confirmation:** the candidate is confirmed by `confirmFrames` (2) consecutive tracked frames with
   the same direction, the first of them included. The onset is the capture time of the first.
   A `NEUTRAL` frame or a different direction cancels the candidate.
4. The confirming frame may fall after +650, up to +800 inclusive, if the onset was in the window.
   Frames captured after +800 are ignored.
5. **First lock wins.** Later flicks, returns and reversals are ignored.
6. A one-frame flick is noise and does not lock.
7. A candidate whose onset is after +650 can never lock, so the reading is `NO_TURN`.
8. **Lost flick** (project owner, 2026-11-29). A hard flick can lose the face before rule 3 is met.
   Let `b` be a tracked frame, `a` the tracked frame before it, and `d` the direction of the larger
   unsmoothed axis at `b` (yaw wins a tie). `d` locks, with its onset and confirmation at `b`, when
   all of these hold:
   - `a` is `NEUTRAL`, and `b` is `NEUTRAL` or `d`. A turn still starts only from neutral.
   - At `b` the unsmoothed angle towards `d` is at least 0.5 of its threshold, and it is at least
     0.2 more than at `a`. The two frames are at most `trackingGapMs` apart.
   - The next 3 frames after `b` have no face. Missing frames (a stalled camera) do not count.
   - `b` is no later than +650.

   It is otherwise a normal lock: first lock wins, an onset in the false-start zone is a false
   start, and §5.2 checks gaps up to `b`. Inputs without angles (keyboard) never use this rule.

### 4.2 False starts

A false start is either of these, and it applies even if the head later returns to neutral:

- A lock with onset in **`[−beatMs, −150)`** (−600 up to but not including −150).
- **A turn already held as the zone opens:** the first tracked frame at or after `−beatMs` shows a
  direction, and so does the tracked frame just before it. (The head was already turned at the start
  of the zone.)

Movement that starts and returns to neutral before `−beatMs` is ignored.

- A side's **first** false start in a match voids the round with a warning (§3, rule 2).
- Every later one is read as `NEUTRAL` with reason `FALSE_START` (rules 3 to 5 apply).

## 5. Edge cases

### 5.1 `NEUTRAL` reasons

| Reason | Meaning |
|---|---|
| `NO_TURN` | No lock with a valid onset (including late turns, flicks and direct reversals) |
| `FALSE_START` | See §4.2 |

Show the reason on the result screen, so a player can tell a rules loss from a tracking problem.

### 5.2 Voids

| Void reason | Trigger | Attributed to | Counted |
|---|---|---|---|
| `TRACKING_LOST` | See the rule below | That side | Yes |
| `TAB_HIDDEN` | Page hidden from `−2·beatMs` to +800 | That side | Yes |
| `SCHEDULE_MISSED` | Online schedule arrived after "READY" was due | That side | Yes |
| `NET_TIMEOUT` | No commit by the server deadline | The missing side | Yes, unless **both** sides are missing: then neither is counted |
| `DISCONNECT` | Connection lost mid-round (unused: online, a drop abandons the match) | Not applicable | No |
| `FALSE_START_WARNING` | Issued by the engine (§3, rule 2) | The warned side(s) | No |

**`TRACKING_LOST` rule.** Look at tracked frames captured from −150 to +800.

- If a turn locked, check only up to its confirming frame. If the time from −150 to the first
  tracked frame, or between consecutive tracked frames, is **more than 150 ms**, the reading is
  `TRACKING_LOST` instead of the lock. A lock that finished before tracking was lost still counts,
  since turning far can hide landmarks. A lost flick (§4.1, rule 8) is such a lock.
- If nothing locked: the reading is `TRACKING_LOST` if there are fewer than 4 tracked frames, or if
  any gap (from −150 to the first frame, between frames, or from the last frame to +800) is more
  than 150 ms. Otherwise it is `NO_TURN`.
- A false start (§4.2) stands whatever happens to tracking afterwards.

**Counting.**

- A void is **never** converted to `NEUTRAL`.
- "Counted" voids add 1 to that side's consecutive and total void counts. A resolved round resets
  both sides' consecutive counts to 0. Uncounted voids change no counts.
- **Endless:** when the player's consecutive count reaches 3, the match pauses for recalibration.
  Resuming after recalibration resets the count to 0. The total is not used. With webcam input,
  finishing the recalibration is the only way to resume; the player may leave instead.
- **Versus anti-stall:** a side whose consecutive count reaches 3, or whose total reaches 8, forfeits
  the match (`FORFEIT_STALL`). If both sides reach a limit in the same round, the match is
  `ABANDONED` with no winner. The first two consecutive voids show a fix-it hint.

### 5.3 Round cap and sudden death (Versus only)

After each resolved round, check in this order:

1. **In sudden death** and a life was lost → the other side wins (`SUDDEN_DEATH`), even if that
   life was the last one.
2. A side has 0 lives → the other side wins (`LIVES`), including on round 40.
3. `resolvedRounds` has just reached **40** → if one side has more lives, it wins (`ROUND_CAP`).
   If lives are level, enter **sudden death**: the next life lost decides it.

Voids do not count towards 40. Online, a dropped connection **abandons** the match with no winner.

Endless has no round cap.

### 5.4 Other cases

| Case | Handling |
|---|---|
| No face during `READY` | Wait and prompt; no countdown |
| Several faces | Track one face only; show a "one player in frame" hint |
| Player moves their seat | `READY` fails to reach neutral → offer recalibration. Online, the 30 s ready limit keeps running ([§6.2](#62-online-1v1)) |
| Leave button | Endless: end the run after confirmation (the score counts). Versus: immediate forfeit after confirmation |

## 6. Modes

### 6.1 Endless (solo)

The AI attacks every round and the player always dodges. A local host plays the server's role with
the same engine and timeline.

- **Run:** the player has 3 lives. Each `HIT` costs one; the run ends at 0. Each `SAFE` round is a
  **dodge**. The best score is saved on the device.
- **Batches (project owner, 2026-11-29):** the run is played in batches of `batchSize` (3, was 5 until the owner changed it on 2026-11-29) resolved
  rounds. Hits count towards a batch; voided rounds do not. `batch = floor(resolvedRounds / 3) + 1`,
  using `resolvedRounds` before the round.
- **Score:** a dodge scores `batch` points (1 in the first batch, 2 in the second, and so on, with no
  cap). One round in every 5 is a unique round (§6.1.1), where a dodge scores `batch × unique.multiplier`.
  With unique rounds off, the batches still raise the points and the tempo.
- **Attacker:** the AI attacks with a 2D pointing hand. No head is shown until the 2D helmet is
  designed (§7.1).
- No role swaps, no round cap, no forfeits, no tells or feints.

**Difficulty ramp.** The tempo follows the batch and the AI follows the player's dodges (not the
score, so bonus points do not speed the run up).

| Value | Formula | Batch 1 | 2 | 3 | 7 | 21+ |
|---|---|---|---|---|---|---|
| Points per dodge | `batch` (unique: `2 · batch`) | 1 | 2 | 3 | 7 | 21, 22, … |
| `beatMs` | `max(600 − 25 · (batch − 1), 100)` | 600 | 575 | 550 | 450 | 100 |

| Value | Formula, with `step = floor(dodges / 5)` | Dodges 0 | 5 | 25 | 30 | 75+ |
|---|---|---|---|---|---|---|
| Predictor weight | `min(0.05 · step, 0.75)` | 0 | 0.05 | 0.25 | 0.30 | 0.75 |

At a starting speed with a different `beatMs` (§6.1.2), the same 25 ms steps apply down to the
100 ms technical floor. The tempo has no other cap (owner, 2026-11-29: a speed-up every 3 rounds,
uncapped). The points keep rising after the tempo reaches the floor. Below 334 ms the beat edge
pulse is skipped, to stay within three flashes a second (UI_AND_THEME).

**Finger lead-up (project owner, 2026-11-29).** The hand turns the AI's way and starts extending its
finger at `T0 − 160` (`attackRevealMs`), so it is fully out on "LOOK!". The direction is visible
while it extends, on purpose, to give the player time to react: turns can still start until `T0 + 650`.

The countdown and the false-start zone follow `beatMs`. The grace, the window and the drain never
change during a run. Timing for each round is fixed when it is scheduled. When a round's `beatMs` is
lower than the previous scheduled round's, a **"Faster!" banner** plays before "READY" (project
owner, 2026-11-29). On each of three beats, at the new tempo, a huge "FASTER" appears, with the
countdown's "READY", "SET" and "LOOK!" sounds in turn; each takes a third of the screen, so the
third fills it. One silent beat follows, with all three still up, then the usual countdown. In a
unique round that is also a speed-up (project owner, 2026-11-29), the "FASTER" calls and their
silent beat come first, then the unique-round card, then the countdown. `DESYNC` never delays the
"FASTER" sounds.

**Fairness invariant:** the AI fixes its direction when the round is **scheduled**, using only the
seed, match state and **earlier** rounds. It never reads the current round's frames.

**AI choice.** Each round draws exactly two random numbers `r1`, then `r2`, from the seeded RNG, in
that order, always:

1. With `w` = the predictor weight: if `r1 < w` and a prediction exists, use the predicted
   distribution; otherwise use uniform (0.25 each).
2. Pick the direction with `r2` from that distribution, using cumulative order `UP`, `DOWN`, `LEFT`,
   `RIGHT` (a weighted roll, not the most likely direction).

**Prediction** of the player's next dodge, from the **history**: the player's `DIRECTION` readings
from resolved rounds, oldest first. `NEUTRAL` readings and voided rounds are not recorded.

1. Empty history → no prediction.
2. **Order-2 Markov:** take the last two entries as the context. Count what followed that same pair
   earlier in the history. If there are at least 2 such observations, return
   `(count[d] + 1) / (observations + 4)` for each direction.
3. **Otherwise, frequency** over the last 10 entries (or fewer):
   `(count[d] + 1) / (entries + 4)`.

The AI never false-starts, voids or returns `NEUTRAL`. Ramp values are starting points for
playtests (Open Decisions).

#### 6.1.1 Unique rounds

Twists from the MVP, decided by the project owner on 2026-11-29. They are in Endless and battle
royale (§6.4), and the settings popup can turn them off (default on, §6.1.2). Battle royale has no
points, so they score nothing extra there.

The project owner removed `LAG` (a late self view, no real challenge) and `LIAR` (a spoken false
direction, which gave away a safe move) and added `MULTI-FINGER` on 2026-11-29.

- **One per cycle (project owner, 2026-11-29):** unique rounds run in cycles of `unique.everyRounds` (5)
  resolved rounds, separate from the 3-round batches; `cycle = floor(resolvedRounds / 5) + 1`. Each
  cycle has exactly one unique round, at a random
  position from the 2nd to the 5th round of the cycle, never the 1st. The position is
  `1 + floor(r · 4)` (counting from 0), where `r` is the first draw of an RNG seeded with
  `(seed ^ 0x85ebca6b) + cycle`, so it depends only on the run's seed and the cycle.
- **Roll:** when a round is scheduled, **after** the AI has committed, the host rolls on a separate
  seeded stream (`seed ^ 0x9e3779b9`), so the AI draws above are unchanged. The roll always draws
  two numbers `r1`, `r2`. It fires only in the cycle's unique position. `r1` picks the kind uniformly
  from the enabled kinds (in the order below), and `r2` sets its detail. A voided or re-paused unique
  round is still unique when it is scheduled again, but it rolls its kind again.
- **Announcement:** "Unique round!", the kind's name and its description, plus "Double points!",
  on a card above everything (also above the catch replay). It plays with a sting for
  `uniqueBannerMs` (2500) after the round is scheduled and before "READY". In a speed-up round the
  card and its sting wait for the "FASTER" banner to end (§6.1).
- **Scoring:** a dodge scores double the batch's points (`unique.multiplier`, §6.1). A hit costs one
  life as usual.

| Kind | Effect | Detail from `r2` |
|---|---|---|
| `MULTI-FINGER` | Two fingers point, on two hands side by side, both with the normal timing. Matching **either** one is a `HIT` (§3, rule 5); holding still is a `HIT` as usual. The first finger is the AI's pick. Needs all four directions (§6.1.2) | the second finger: uniform over the three directions the AI did not pick |
| `OFFBEAT` | A pause after "SET" with "…" and no click, so `T0` moves later. The false-start zone stays `[−beatMs, −150)` from `T0`, so a turn held when it opens is a false start (§4.2) | pause `round(500 + r2 · 600)` ms |
| `DESYNC` | Every round sound plays `round(beatMs × 0.55)` late. The visuals and judging stay true | — |

#### 6.1.2 Pre-game options (added 2026-11-29 at the owner's request)

"Play solo" opens a small menu before the run. Choices are saved on the device and fixed for the
whole run. Numbers live in `SOLO_CHOICES` / `DEFAULT_SOLO` (`engine/config.ts`).

| Option | Choices | Default | Effect |
|---|---|---|---|
| Lives | 1, 3, 5 | 3 | `startingLives` |
| Starting speed | Chill 760, Normal 600, Fast 470 ms | Normal | Base `beatMs`; the ramp above still applies, down to the 100 ms floor |
| Directions | Left / right, All four | All four | Left / right: the AI picks only `LEFT` or `RIGHT` (its distribution cut to those two and rescaled; two draws as always), and an `UP` or `DOWN` reading is judged as `NEUTRAL` (`NO_TURN`), so it is a `HIT`. `MULTI-FINGER` is never rolled, since two fingers would leave no safe turn |
| Unique rounds | Off, On | On | §6.1.1 |

Only runs with every default set a best score (device and player). Other runs still count as played.

The popup is one component (`ui/screens/GameSettingsMenu.tsx`) shared with battle royale (§6.4), so
a new setting appears in both.

### 6.2 Online 1v1

Two browsers join by room code. There is no local hotseat. Each player sees the **opponent's captured
face** on the floating head. On reveal, the Defender's head turns; the Attacker's head turns **and** a
pointing finger shows the direction. A rematch needs both players to accept; lives, counters and
warnings reset.

- Both players press **Ready** in the lobby to start a match.
- **Ready limit, every round** (the first one too): a side that has not held neutral and become ready
  within 30 s of the match start, or of the last result, forfeits (`FORFEIT_STALL`). If neither side
  has, the match is `ABANDONED`.
- A dropped connection ends the match as `ABANDONED`; there is no reconnect. Details:
  [MULTIPLAYER §8](MULTIPLAYER.md#8-disconnects-and-leaving).

### 6.3 Practice

Calibration ends with unlimited practice beats showing the detected direction and onset offset
(for example "+120 ms", "too early" for a false start, "no turn" for `NO_TURN`). No lives are involved.
Practice uses `beatMs` 600 and the usual window (§4). Offer a skip button.

### 6.4 Battle royale (online, added 2026-11-29 by the project owner)

Up to **6** players, each on their own computer and camera, join one room by code. The host's
browser referees, as in Versus. Everyone dodges the same finger.

**One system with Endless (project owner, 2026-11-29).** Battle rounds are set up by the same code
as Endless rounds (`createRoundPlanner`, `engine/roundPlan.ts`) and use the same catch rule
(`isCaught`) and the same settings (`SoloOptions`), so a change to the core gameplay reaches both:

- **Batches and tempo:** batches of `batchSize` (3) rounds, 25 ms faster after each, down to the
  100 ms technical floor (owner, 2026-11-29),
  with the "Faster!" banner (§6.1). Every battle round resolves, so every round counts. This
  replaced a 25 ms step every 2 rounds.
- **Unique rounds:** one in every 5 rounds (`unique.everyRounds`), never the first of the 5, with
  the same kinds, banner and sting (§6.1.1). With `MULTI-FINGER`, matching either finger is caught.
- **Finger lead-up:** the finger extends from `T0 − 160` (`attackRevealMs`). The referee picks it
  uniformly over the directions in play (one draw), fixed when the round is scheduled, and **sends
  it with the schedule** so every player sees it at the same moment. A modified client could read it
  early; the owner accepts this.
- **Settings:** when the host presses **Start battle** or **Rematch**, the same popup as "Play solo"
  opens (§6.1.2): lives (1, 3, 5), starting speed, directions and unique rounds, with the same
  defaults. Its Start button begins the battle, and the settings hold until it ends. Only the host
  sees it. The host's choices are saved on their device, separately from their solo choices. In Left
  / right, the finger points only left or right, an up or down turn is caught, and `MULTI-FINGER` is
  never rolled.

**Where battle royale differs:**

- **No points.** There is no score, "+N" or "Double points!".
- **Caught** = turned the same way as a finger, froze (`NEUTRAL`, a false start included), lost
  tracking (`VOID`), or sent no commit. Unlike Endless and Versus, there is no false-start warning
  and nothing is a void or a replay (owner's decision).
- Each caught player loses a life; at 0 they are out and watch. **If every player still in is
  caught in the same round, nobody loses a life.**
- Last one standing wins; the room goes back to its lobby, where the host can start a rematch. Each
  battle has new unique-round positions.
- A round starts once every player still in holds neutral, or after 8 s. A player is not counted as
  ready while the "who got caught" overlay is up on their screen, so it never hides the countdown.
- A player who leaves or drops is out. If the host leaves, the room closes.
- Numbers: `DEFAULT_BATTLE` (`engine/battle.ts`) for the room; lives, tempo and unique rounds as in
  Endless (`engine/config.ts`). Rules: `resolveBattleRound`.

## 7. Open Decisions

Defaults below are assumptions. Change them here first, then in the config objects.
Phase numbers refer to [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md).

| # | Question | Current default | Decide by |
|---|---|---|---|
| 1 | Is the window playable? | `windowMs` 650 (project owner, 2026-11-29). Playtest gate: if under 90% of deliberate turns lock after practice, tune grace and offsets first | Phase 3 exit |
| 2 | Early grace and false-start zone | −150; `[−beatMs, −150)` | Phase 3 playtest |
| 3 | Camera latency offset when capture time is unavailable | Constant 60 ms. A per-device calibration would mix in human anticipation | Phase 3 |
| 4 | Is keep-attack-on-hit too swingy (Versus)? | **Decided:** no. Roles swap every round (Duel rule, 2026-11-29) | Decided |
| 5 | Defender auto-hit on `NEUTRAL` with imperfect tracking | Keep; void rules and reason text reduce unfairness | Phase 3 playtest |
| 6 | Void caps and round cap | **Decided:** keep 3 consecutive and 8 total / 40 | Decided in Phase 5 |
| 7 | Client trust | A modified client can fake its own input but cannot see the opponent's early. Accepted for casual play | Revisit only if ranked play is added |
| 8 | Inference on main thread or worker | Main thread behind an adapter | Phase 3 profiling |
| 9 | Head geometry | Procedural helmet and face plate; a custom GLB or MediaPipe canonical face mesh are later options | Phase 2 |
| 10 | Shipped title | **Decided:** "Look Away!". Do not use "Face Raiders", "3DS" or other Nintendo names or assets in the product | Decided in Phase 6 |
| 11 | Endless ramp values | Table in §6.1 | Phase 3 playtests |
| 12 | Multiplayer hosting | **Decided:** peer-to-peer with PeerJS; the client stays on GitHub Pages ([MULTIPLAYER.md](MULTIPLAYER.md#1-decision)) | Decided in Phase 5 |
| 13 | Per-IP rate limiting for room creation and joins | **Closed:** there is no server of ours to limit | Decided in Phase 5 |
| 14 | Stalling by repeated forfeits in Versus | Accepted; bounded by the 40-round cap | Revisit after online playtests |

### 7.1 Settled decisions (2026-11-28, by the project owner)

Do not change these without asking. They can look unusual, so they are listed on purpose.

- Valid onsets include both ends: −150 and +650 (2026-11-29; before that −150 and +400, and first
  −100 and +300).
- A candidate starts only after a `NEUTRAL` frame; direct reversals never lock (§4.1).
- Untracked frames are skipped inside a candidate (§4.1).
- A turn already held when the false-start zone opens is a false start (§4.2).
- Diagonals continue the previous direction or take the larger axis; there is no `AMBIGUOUS` reason.
- Forfeits carry no penalty.
- A both-missing `NET_TIMEOUT` counts for neither side; both sides stalling at once → `ABANDONED`.
- Sudden-death wins report `SUDDEN_DEATH`.
- Solo is Endless: the AI always attacks; weighted-roll prediction; ramp of prediction **and** tempo;
  no tells; the player's own face on the AI's helmet.
- **Later the same day:** the 3D view (helmet, 3D finger, arena, AR backdrop) is removed. A 2D helmet
  will be designed later; until then no head is shown. This replaces the helmet and head-geometry
  entries above ([UI §4](UI_AND_THEME.md#4-heads-and-the-pointing-hand)). Every screen uses the main
  menu's style.
- The face photo includes hair and some background and fills the helmet opening. Online sends that
  same photo, and the sharing notice says so.
- Attackers are shown with a pointing finger. Online, the attacker's head also turns.
- The shipped title is "Look Away!". No trademark search has been made.
- Online play is peer-to-peer (PeerJS). The host's browser referees and is trusted.
- Online, a dropped connection ends the match with no winner. There is no reconnect.
- Void caps stay 3 consecutive and 8 total; the round cap stays 40.
- 2026-11-29: battle royale shares Endless's round set-up, catch rule and settings popup (§6.4). It
  has no points, keeps its strict "caught" rule, and sends the finger with the schedule.
- Online: an optional display name; a Ready button in the lobby; the 30 s ready limit on every
  round; the room closes if either player leaves after a match; no round recap on Results.
