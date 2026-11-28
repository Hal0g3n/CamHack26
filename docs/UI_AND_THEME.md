# UI and Theme

> **"Don't Look!" UI layer (2026-11-28).** The menus and the match screen now use the 2D look from
> the `dont-look.html` prototype: a cream dotted ground, ink outlines, Bungee titles, a cartoon
> pointing hand and the "CHAM, CHAM, CHAM!" chant (beats `2`, `1`, `LOOK!`; beat `3` shows "Ready…").
> Styles are in `src/styles/dontlook.css` (classes prefixed `dl-`), shared pieces in `src/ui/dl/`,
> and local player profiles (name, face photo, best, hall of shame) in `src/stores/profileStore.ts`.
> New screens: Boot (title), Home, Options, Players, NewPlayer, Scores; Match and Results were redrawn.
> On a hit the match screen plays an on-device instant replay of the last ~1.6 s of webcam frames,
> then a goofy picture made from the player's face photo; frames never leave the device or get saved.
> Face capture, calibration and practice keep their layouts on the cream ground (`.dl-legacy`).
> The engine, match flow, input, vision and audio are unchanged. The Online versus tile opens the
> online screens (Online, Lobby, Versus), which keep their own layouts on the cream ground.


Direction: an upbeat, glossy, early-2010s handheld-arcade / Frutiger Aero look, **inspired by** Face
Raiders. All art, models, sounds and names must be original. Do not copy Nintendo assets, logos or
characters, or use Nintendo names in the shipped product.

Rules and timings are in [GAME_DESIGN.md](GAME_DESIGN.md).

## 1. Colour tokens

`src/styles/theme.css` is the only place for raw colour values. It uses Tailwind v4 CSS-first config
(`@tailwindcss/vite`; there is no `tailwind.config.js`). `--color-*: initial` removes Tailwind's
default palette, so only these colours exist as utilities (`bg-cyan`, `text-ink`, …) and stray
`bg-red-500`-style classes do nothing.

```css
@import "tailwindcss";

@theme {
  --color-*: initial;
  --color-cyan: #00B8FF;          /* primary, gradient start */
  --color-sky: #1E90FF;           /* primary, gradient end */
  --color-cobalt: #0A2463;        /* depth, backgrounds */
  --color-tangerine: #FF6B00;     /* attacker, CTA, beat tension */
  --color-tangerine-hi: #FF8C1A;
  --color-magenta: #FF2A6D;       /* hit, life lost, warnings */
  --color-lime: #A3E635;          /* defender, safe */
  --color-gold: #FFD60A;          /* dodge burst, victory */
  --color-white: #FFFFFF;
  --color-ink: #0F172A;           /* outlines, hard shadows, text */

  --font-display: "Lilita One", system-ui, sans-serif;
  --font-body: "Nunito", system-ui, sans-serif;

  --radius-pill: 9999px;
  --radius-panel: 1.5rem;
  --shadow-hard: 0 6px 0 var(--color-ink);
  --shadow-hard-sm: 0 3px 0 var(--color-ink);
  --ease-squash: cubic-bezier(0.34, 1.56, 0.64, 1);
}

:root {
  --sheen: rgba(255, 255, 255, 0.45);
  --outline-w: 4px;
  --tilt: -4deg;
  --dur-snap: 120ms;
  --dur-pop: 260ms;
  --grad-primary: linear-gradient(180deg, var(--color-cyan), var(--color-sky));
  --grad-action: linear-gradient(180deg, var(--color-tangerine-hi), var(--color-tangerine));
  --grad-arena: radial-gradient(circle at 50% 35%, var(--color-sky), var(--color-cobalt) 70%);
}
```

| Meaning | Colour | Always paired with |
|---|---|---|
| Attacker | Tangerine | "ATTACK!" label and a pointing-arrow badge |
| Defender | Lime | "DODGE!" label and a shield badge |
| Hit / life lost | Magenta | Burst shape, "HIT!", broken-heart icon |
| Safe / win | Lime and Gold | "SAFE!" or "WIN!", star burst |

**Contrast:** put Ink text on cyan, tangerine, magenta, lime and gold. Use White text on cobalt or ink.
White display text over a bright fill needs a thick Ink outline. Never use white body text on bright
fills. Check pairs for WCAG AA with a contrast tool in Phase 4.

## 2. Typography

Self-host both fonts (for example with Fontsource) so there are no third-party font requests.

| Use | Font | Size guide |
|---|---|---|
| Countdown | Lilita One | `clamp(6rem, 22vmin, 14rem)` |
| Role banners, results | Lilita One | `clamp(2.5rem, 9vmin, 6rem)` |
| Buttons, badges | Lilita One | 1.25–2rem |
| Menus, body, hints | Nunito 700/800 | at least 1rem |
| Room code | Nunito 800, tabular figures, wide tracking | 2.5rem or more |

Display text uses an outline with `paint-order: stroke fill` and a hard drop shadow.

## 3. UI kit (`src/ui/kit/`)

| Component | Spec |
|---|---|
| `GlossButton` | Pill, vertical gradient, Ink outline, hard shadow. Top specular `::before` covering about 45% of the height with `--sheen`. Press moves it down 4px and shrinks the shadow. Minimum height 48px |
| `Panel` | Glossy rounded card, Ink outline, faint top sheen |
| `Badge` | Tilted by `--tilt`; straightens briefly on change. Used for roles |
| `Hearts` | 3 chunky hearts per side. Lost heart cracks, drops and leaves an outlined empty slot. Text alternative "2 of 3 lives" |
| `ScoreCounter` | Endless: dodge count with a pop on change, best score beside it. Text alternative "Score 12, best 30" |
| `TempoMeter` | Endless: small metronome badge showing the current BPM (`60000 / beatMs`), pulsing on each beat |
| `Reticle` | Lock-on ring and corner brackets. Used in capture and calibration; turns from dashed to solid with a check when aligned |
| `DirectionArrow` | One chunky arrow shape, rotated, with a text label |
| `SpeedLines` | Radial comic lines, pulsed on each beat; canvas or SVG overlay with `pointer-events: none` |
| `Banner` | Slides in with squash-and-stretch |
| `RoomCode` | 5 large characters with copy button |

## 4. The 3D helmet head

- **Shell:** a rounded, toy-like helmet with high gloss (clearcoat), a front opening, ear pods and a small antenna.
- **Face:** a curved plate set into the opening, filled by the captured photo (face, hair and some background), with a thin rim to hide the seam.
- **Outline:** Ink cartoon outline using an inverted hull on the shell and finger, never over the face.
- **Pointing finger:** an original cartoon glove (white, Ink outline, tangerine cuff) beside the
  Attacker's head. It points at the viewer while waiting and swings to the chosen direction on
  reveal ([ARCHITECTURE.md](ARCHITECTURE.md#4-3d-pipeline)). Endless: only the finger moves. Versus:
  the Attacker's head turns too.
- **Lighting:** bright key, cyan rim light, soft fill and a cheap environment for highlights. Keep the face near-unlit so skin tones stay true.
- **Identity:** side accent (tangerine or lime) follows the current role, plus a role icon on the helmet crest.
- **Face:** Endless shows the player's own captured face on the AI's helmet. Versus shows the opponent's face.
- **Arena:** glossy floor disc, cobalt gradient sky, floating rings and sparkles. The optional AR layer replaces the backdrop with the local webcam ([ARCHITECTURE.md](ARCHITECTURE.md#4-3d-pipeline)).

### 4.1 Head animations

All are procedural. Angles are the on-screen mirrored pose. Durations fit inside the phase lengths in
[GAME_DESIGN §4](GAME_DESIGN.md#4-round-timeline).

| Animation | Trigger | Motion | Duration |
|---|---|---|---|
| `idle` | Default | Bob ±0.06 units at about 0.5 Hz, slight roll | loop |
| `windup` | Beats 3, 2, 1 | Pull back and squash, growing each beat | 150 ms per beat |
| `point` | Reveal, Attacker's finger | Swing with overshoot to ±60° yaw or ±45° pitch, then hold | 120 ms, hold to end of `RESOLVE` |
| `snap` | Reveal, a head that turns | Ease with overshoot to ±35° yaw or ±25° pitch | 120 ms, hold to end of `RESOLVE` |
| `impact` | Versus: taking a hit | Squash and stretch, knock-back, magenta flash | 400 ms |
| `dizzy` | After `impact` | Spin and orbiting stars | until the next `READY` |
| `smug` | Scoring a hit | Two bounces and a head tilt | 600 ms |
| `dodge` | Versus: Defender on `SAFE` | Quick sidestep with lime and gold sparkle | 400 ms |
| `miss` | Endless: AI on `SAFE` | Finger droops, small head shake | 500 ms |
| `ko` / `victory` | Match end | Tumble away / loop with confetti | 1200 ms / loop |

**Endless** has no player head on screen. A hit shows the heart breaking, a camera shake (none with
reduced motion) and a magenta edge pulse within the flash limits; the AI head plays `smug`. A dodge
shows `miss`, a gold sparkle and the score pop.

No head moves with a player's live pose during a round. Heads and fingers move only on reveal. There
are no tells or feints.

## 5. Screens and HUD

| Screen | Contents |
|---|---|
| Title | Logo, "Endless" and "Online" buttons, best score, settings, "About & privacy", privacy line. First click unlocks audio |
| Settings | Opened from Title: mute, volume slider, reduced motion (System / On / Off) and AR backdrop (default off). Retake photo and Recalibrate are on Endless start |
| About & privacy | Opened from Title: what stays on the device, what online play sends and who sees an IP address, credits, and a link to the full third-party licences |
| Camera permission | Why the camera is needed; retry and fix-it states |
| Face capture | Mirrored viewfinder, reticle, alignment hints, 3-2-1 snap, preview on the helmet, retake |
| Calibration | Step cards with arrows, live direction indicator, test step, practice beats |
| Endless start | "Start run" button, best score, one-line rules ("Dodge the finger! Turn ON the beat.") |
| Online | Face-sharing notice, optional name, "My photo" or "Stock avatar", calibration if needed, then Host or Join by code |
| Lobby | Room code, both players' status, opponent head preview, connection warning, Ready, Leave |
| Match | See below |
| Results | Endless: score, best score, "New best!" when beaten, play again and exit. The AI plays its victory loop; a new best adds the win fanfare, gold confetti and a star burst, otherwise the lose motif plays with no confetti. Versus: winner and why, lives, rematch and exit |

**Endless HUD:**

```
┌──────────────────────────────────────────────────┐
│ [YOU ♥♥♡]      SCORE 12  BEST 30      [♩ 120 BPM]│
│                  ⟨DODGE!⟩                        │
│                                                  │
│      ( floating head with your face + finger )   │
│                      "2"                         │
│                                                  │
│ [self view + live arrow]      [mute] [pause/leave]│
└──────────────────────────────────────────────────┘
```

**Versus HUD:**

```
┌──────────────────────────────────────────────────┐
│ [YOU ♥♥♥]          Round 7          [RIVAL ♥♥♡] │
│ ⟨ATTACK!⟩                              ⟨DODGE!⟩ │
│                                                  │
│              ( floating rival head )             │
│                      "2"                         │
│                                                  │
│ [self view + live arrow]             [mute] [leave]│
└──────────────────────────────────────────────────┘
```

- The head is the focal point. Do not cover it with the countdown at `T0`; put cues around it.
- The self view is small and mirrored, and shows tracking health.
- During countdown, hide the live direction arrow if playtests show that it distracts.
- Reveal shows both chosen directions as arrows with names ("You: ← LEFT"), then the outcome and any `NEUTRAL` or void reason.
- Pause applies to Endless only. Online shows "Leave" (confirmed, as it forfeits). There is no reconnect overlay.
- Layout must work in landscape and portrait, with controls inside safe areas.

## 6. Audio

All sounds are synthesised with the Web Audio API, so there are no audio files.

| Event | Sound |
|---|---|
| Beats "3", "2", "1" | Woodblock tick plus rising blips (three pitches) |
| "LOOK!" | Loud two-note stab with noise burst |
| Window close | Soft click |
| Hit | Low thud, descending square wave, crunch |
| Safe | Rising whistle and sparkle arpeggio |
| Forfeit | Two-note "womp" |
| Role swap | Whoosh |
| Void / warning | Neutral double beep |
| Life lost | Short pop-crack |
| Dizzy | Wobbly vibrato |
| Win / lose | Major fanfare / descending motif |
| Button | Bubble pop |

- Create or resume the `AudioContext` on a user gesture. If it becomes suspended, show "Tap to enable sound".
- Schedule beats ahead on the audio clock, never with `setTimeout` alone.
- Provide persistent mute and volume (`localStorage`), with mute reachable on every screen.
- The countdown must not rely on speech; synthesised beeps work in every browser.

## 7. Accessibility

- **Colour is never the only signal:** use arrow shape, text, icon and position.
- **Beats are both audio and visual:** large numeral, edge pulse and sound. The game works muted or without colour vision.
- **Reduced motion:** follow `prefers-reduced-motion` and offer a persistent override. Remove screen shake, speed lines, spins, bobbing and confetti; use fades and static poses. Keep countdown numerals and direction snaps without overshoot. Timing does not change.
- **Flashing:** no more than 3 flashes per second; no full-screen saturated red or magenta strobing.
- **Keyboard and screen readers:** all menus are keyboard-usable with a visible focus ring. Announce role, outcome and lives through a polite live region; do not announce each beat over the game audio.
- **Input limits:** webcam play requires head movement. Calibration allows small ranges within its clamps. Alternative inputs are a future provider.
