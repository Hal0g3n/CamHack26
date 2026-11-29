# UI and Theme

> **One look everywhere (2026-11-28, project owner).** Every screen uses the main menu's style, from
> the `dont-look.html` prototype: a cream dotted ground, ink outlines, hard comic shadows and Bungee
> titles. The 3D view has been removed; a 2D helmet will be designed later (§4). Styles are in
> `src/styles/dontlook.css` (classes prefixed `dl-`), shared pieces in `src/ui/dl/`, and local player
> profiles (name, face photo, best, hall of shame) in `src/stores/profileStore.ts`. The Endless chant
> is "READY, SET, LOOK!" (project owner, 2026-11-29; Versus and practice show the same words). On a hit the match
> screen plays an on-device instant replay of the last ~1.6 s of webcam frames, then a goofy picture
> made from the player's face photo; the replay frames never leave the device or get saved. Player
> face photos are stored as circular images with a transparent outside.

All art, sounds and names must be original. Do not copy Nintendo assets, logos or characters, or use
Nintendo names in the shipped product.

Rules and timings are in [GAME_DESIGN.md](GAME_DESIGN.md).

## 1. Colour tokens

`src/styles/theme.css` is the home of the UI's colour values. It uses Tailwind v4 CSS-first config
(`@tailwindcss/vite`; there is no `tailwind.config.js`). `--color-*: initial` removes Tailwind's
default palette. The `--dl-*` variables in `dontlook.css` point at these tokens. Drawn art (SVG and
canvas in `ui/dl/` and the home tiles) repeats some values as literals.

| Token | Value | Use |
|---|---|---|
| `cream` | `#fdf3e1` | Page ground |
| `card` | `#fffaf0` | Cards and pills |
| `ink` | `#1d1a39` | Outlines, hard shadows, text |
| `pop` | `#ff4f6d` | Main action, hit, warnings, focus ring |
| `mint` | `#2ec4b6` | Defender, safe |
| `yellow` | `#ffd23f` | Arena, victory, slow-connection note |
| `orange` | `#ff9f1c` | Attacker, beat cue |
| `sky` | `#a9dcf7` | Information |
| `grape` | `#6c5ce7` | Menu accent |
| `skin` | `#ffcf9e` | Cartoon hand |
| `danger` | `#b00020` | Error text |
| `white` | `#ffffff` | Buttons, fields |

| Meaning | Colour | Always paired with |
|---|---|---|
| Attacker | Orange | "ATTACK!" label and a pointing-arrow badge |
| Defender | Mint | "DODGE!" label and a shield badge |
| Hit / life lost | Pop | "HIT!" and a broken-heart icon |
| Safe / win | Mint and Yellow | "SAFE!" or "WIN!", star |

**Contrast:** ink text on light and bright fills; white text on ink. White display text over a bright
fill needs a thick ink outline or shadow.

## 2. Typography

Both fonts are self-hosted with Fontsource. The build's Content Security Policy blocks font services.

| Use | Font |
|---|---|
| Titles, buttons, badges, countdown, results, room code | Bungee (`--font-display`) |
| Menus, body, hints | Nunito 600 to 900 (`--font-body`) |

## 3. UI kit (`src/ui/kit/`)

| Component | Spec |
|---|---|
| `Button` | The menu's `dl-btn`: ink outline, hard shadow, presses down. `go` (pink) for the main action, `plain` (white) otherwise; `sm` size. Plays the button sound |
| `Panel` | `dl-card`: card fill, ink outline, hard shadow |
| `Page` | Centred column with a `dl-h2` title under the app header |
| `Badge` | Tilted pill; straightens briefly on change. Used for roles |
| `Hearts` | 3 chunky hearts per side. Lost heart cracks, drops and leaves an outlined empty slot. Text alternative "2 of 3 lives" |
| `ScoreCounter` | Endless: points with a pop on change, best score beside it. Text alternative "Score 12, best 30" |
| `TempoMeter` | Endless: small metronome badge showing the current BPM (`60000 / beatMs`), pulsing on each beat |
| `Reticle` | Lock-on ring and corner brackets. Used in capture and calibration; turns from dashed to solid with a check when aligned |
| `DirectionArrow` | One chunky arrow shape, rotated, with a text label |
| `SpeedLines` | Radial comic lines, pulsed on each beat; SVG overlay with `pointer-events: none` |
| `Banner` | Slides in with squash-and-stretch |
| `RoomCode` | 5 large characters with copy button |
| `FacePhoto` | The captured face as a circular picture with an ink rim |

Screens may also use the `dl-` classes directly, as the menu screens do.

## 4. Heads and the pointing hand

There is no 3D view (project owner, 2026-11-28). A 2D helmet will be designed separately. Until then
no head is shown:

- **Endless:** the 2D cartoon hand (`ui/dl/Hand.tsx`) is the attacker. It shakes on the beats and
  starts pointing in the AI's direction 160 ms before "LOOK!", and the finger is fully extended on
  "LOOK!" (project owner, 2026-11-29). The direction is visible while it extends, on purpose, to give
  the player time to react. The point stays up until the next countdown starts, and the catch replay
  waits `resolveRevealMs` before it covers the arena.
- **Versus:** the same hand appears in the arena only while the opponent attacks. Both choices appear
  as named arrows on reveal.
- **Face capture:** the confirm step shows the photo as a flat circular picture.
- **Lobby and Versus results:** text only. The opponent's face is still received, but not yet shown.

No hand moves with a player's live pose during a round. In Versus it points only on reveal.

## 5. Screens and HUD

| Screen | Contents |
|---|---|
| Title | Logo, "Endless" and "Online" buttons, best score, settings, "About & privacy", privacy line. First click unlocks audio |
| Settings | Mute, volume slider and reduced motion (System / On / Off). Not currently linked from the menus; Options covers them |
| About & privacy | Opened from Title: what stays on the device, what online play sends and who sees an IP address, credits, and a link to the full third-party licences |
| Camera permission | Why the camera is needed; retry and fix-it states |
| Face capture | Mirrored viewfinder, reticle, alignment hints, 3-2-1 snap, flat photo preview, retake |
| Calibration | Step cards with arrows, live direction indicator, test step, practice beats. Once thresholds are saved, later visits show only "Centre your face" (framing and neutral) |
| Endless start | "Start run" button, best score, one-line rules ("Dodge the finger! Turn ON the beat.") |
| Online | Face-sharing notice, optional name, "My photo" or "Stock avatar", calibration if needed, then Host or Join by code |
| Lobby | Room code, both players' status, connection warning, Ready, Leave |
| Match | See below |
| Results | Endless: score, best score, "New best!" when beaten, play again and exit. The AI plays its victory loop; a new best adds the win fanfare, gold confetti and a star burst, otherwise the lose motif plays with no confetti. Versus: winner and why, lives, rematch and exit |

**Endless HUD:**

```
┌──────────────────────────────────────────────────┐
│ [YOU ♥♥♡]      SCORE 12  BEST 30      [♩ 120 BPM]│
│                  ⟨DODGE!⟩                        │
│                                                  │
│               ( cartoon pointing hand )          │
│                     "SET"                        │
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
│          ( cartoon hand while rival attacks )    │
│                     "SET"                        │
│                                                  │
│ [self view + live arrow]             [mute] [leave]│
└──────────────────────────────────────────────────┘
```

- The hand is the focal point. Do not cover it with the countdown at `T0`; put cues around it.
- The self view is small and mirrored, and shows tracking health.
- During countdown, hide the live direction arrow if playtests show that it distracts.
- Reveal shows both chosen directions as arrows with names ("You: ← LEFT"), then the outcome and any `NEUTRAL` or void reason.
- Pause applies to Endless only. Online shows "Leave" (confirmed, as it forfeits). There is no reconnect overlay.
- Layout must work in landscape and portrait, with controls inside safe areas.

## 6. Audio

All sound effects are synthesised with the Web Audio API, apart from the online win fanfare below. The menu music is
(`public/audio/music.mp3`, a third-party track, `src/audio/music.ts`): it loops on menus and lobbies, through
the master gain so mute and volume apply, and fades out on the play screens (match, practice, versus, battle).

**Online win fanfare** (`src/audio/winFanfare.ts`): when you win a 1v1 Duel (results screen) or a battle
royale (Wall of Shame), "Yippee!" (`public/audio/yippee.m4a`) plays, then the victory jingle
(`public/audio/victory.mp3`), both supplied by the owner (licence not confirmed). They go through the
master gain and duck the menu music while they play. Three waves of stars (`ui/kit/WinBurst.tsx`) shoot
from the window's centre until they leave it at the edges, and confetti (`ui/kit/Confetti.tsx`) falls once over the window;
both are off under reduced motion and on the no-effects quality level. Losers and Endless keep the
synthesised sounds.

| Event | Sound |
|---|---|
| "READY", "SET" | Woodblock tick plus rising blips (two pitches) |
| "LOOK!" | Loud two-note stab with noise burst |
| Window close | Soft click |
| Hit | Low thud, descending square wave, crunch |
| Safe | Rising whistle and sparkle arpeggio |
| Forfeit | Two-note "womp" |
| Role swap | Whoosh |
| Void / warning | Neutral double beep |
| Life lost | Short pop-crack |
| Dizzy | Wobbly vibrato |
| Win / lose | Major fanfare / descending motif (online wins use the fanfare clips above) |
| Button | Bubble pop |
| Unique round banner | Square-wave three-note siren |
| "Faster!" banner (full screen, one "FASTER" per beat) | The "READY", "SET" and "LOOK!" sounds, one per "FASTER" |

- Create or resume the `AudioContext` on a user gesture. If it becomes suspended, show "Tap to enable sound".
- Schedule beats ahead on the audio clock, never with `setTimeout` alone.
- Provide persistent mute and volume (`localStorage`), with mute reachable on every screen.
- The game uses no speech; synthesised beeps work in every browser.

## 7. Accessibility

- **Colour is never the only signal:** use arrow shape, text, icon and position.
- **Beats are both audio and visual:** large numeral, edge pulse and sound. The game works muted or without colour vision. The DESYNC unique round delays the sound on purpose; its banner says to watch, not listen.
- **Reduced motion:** follow `prefers-reduced-motion` and offer a persistent override. Remove speed lines, spins, bobbing and other movement; use fades and static poses. Keep countdown numerals and direction snaps without overshoot. Timing does not change.
- **Flashing:** no more than 3 flashes per second; no full-screen saturated red or magenta strobing. The beat edge pulse is skipped when `beatMs` is under 334 ms (`HudEffects.tsx`).
- **Keyboard and screen readers:** all menus are keyboard-usable with a visible focus ring. Announce role, outcome and lives through a polite live region; do not announce each beat over the game audio.
- **Input limits:** webcam play requires head movement. Calibration allows small ranges within its clamps. Alternative inputs are a future provider.

## Hall of Shame and WANTED posters (added 2026-11-29)

- **Caught picture:** taken from the real camera frame ~300 ms after "LOOK!" (the replay buffer),
  lined up by the tracker's eye points like a profile photo (`face/caughtFace.ts`), then made goofy
  (`makeGoofy(…, { faceOnly: true })`). Falls back to the profile photo. It stays on the device.
- **Poster** (`ui/kit/WantedPoster.tsx`): old paper, "WANTED · for being in sync", the face, a red
  stamp (100% IN SYNC, FROZE SOLID, TOO EARLY, a unique round's name, KNOCKED OUT), the name,
  Looked / Finger chips and round · reaction time. Shown on the catch flash, the results screen,
  the Hall of Shame and the battle royale finale. "Save poster" draws it as a JPEG
  (`ui/dl/posterImage.ts`).
- **Storage:** posters' details in the profile store (persist version 2); pictures in IndexedDB
  (`stores/shameImages.ts`). Each player keeps their 8 newest posters plus up to 8 pinned ones.
- **Hall of Shame screen** (`ui/screens/ShameScreen.tsx`): opens on the selected player. A face strip
  (sorted by most shame, with counts) switches players, also with Q / E; a search box appears above 8
  players; "Everyone" is a leaderboard (rank, face, tell, catches, cover poster). A player's wall shows
  their stats (caught, their tell, quickest catch, freezes) and a cork board of posters; a poster
  opens big to pin, save or tear down.
- **Home:** Options is the small tile in the right-hand column's first row; the Hall of Shame tile (a
  small WANTED poster with the player's latest face) sits beside it.
- **Battle royale play** uses the Endless arena, early finger and round announcements, with no
  points text. The host's settings popup is the Solo menu's (`ui/screens/GameSettingsMenu.tsx`).
- **Battle royale finale** (`ui/screens/BattleFinale.tsx`): when a battle ends, the lobby opens on a
  Wall of Shame: the winner, joke awards (Most predictable, Frozen solid, Perfectly in sync,
  Professional dodger) and one poster per caught player, made locally from the room's snapshots.
