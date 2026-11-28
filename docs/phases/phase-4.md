# Phase 4: UI, HUD, effects, audio and accessibility

Goal: the complete look and sound for Endless. Build the HUD parts so Phase 5 can reuse them.
Card format: [IMPLEMENTATION_PLAN.md](../IMPLEMENTATION_PLAN.md#how-to-use-a-task-card).
Standard "Done when": `npm run typecheck`, `npm run lint`, `npm run build` pass.
CLAUDE.md invariants 11 (original assets) and 12 (accessible cues) apply to every card.

## 4.1 UI kit

- **Read:** [UI §1–§3](../UI_AND_THEME.md#3-ui-kit-srcuikit).
- **Files:** `src/ui/kit/*.tsx` (one file per component in the UI §3 table).
- **Do:**
  - [x] Every component in UI §3, with only theme tokens (no raw colours) and the text alternatives.
  - [x] Replace the Phase 0 style page contents with a gallery of the kit (still dev only).
- **Human check:** the gallery matches the spec; focus rings are visible.

## 4.2 Screens and HUD

- **Read:** [UI §5](../UI_AND_THEME.md#5-screens-and-hud).
- **Files:** `src/ui/screens/*.tsx`, `src/ui/hud/*.tsx`.
- **Do:**
  - [x] Restyle every Endless screen in UI §5 with the kit.
  - [x] Endless HUD: hearts, score and best, tempo, role banner, countdown that never covers the head,
        reveal arrows with names, reason text, mute and pause/leave. The live arrow updates through a
        ref.
  - [x] Landscape and portrait layouts within safe areas.
- **Human check:** play a run; nothing covers the head at `T0`.

## 4.3 Effects

- **Read:** [UI §3](../UI_AND_THEME.md#3-ui-kit-srcuikit) `SpeedLines`, [§4.1](../UI_AND_THEME.md#41-head-animations),
  [§7](../UI_AND_THEME.md#7-accessibility).
- **Files:** `src/scene/Effects.tsx`, `src/scene/CameraShake.tsx`, `src/ui/kit/SpeedLines.tsx`.
- **Do:**
  - [x] Speed lines on beats, particles (sparkles, stars, confetti), camera shake, the Endless hit
        and dodge feedback, results effects.
  - [x] Reduced motion removes shake, speed lines, spins, bobbing and confetti. At most 3 flashes per
        second; no full-screen red or magenta strobing.
- **Human check:** 60 fps holds during effects with tracking on.

## 4.4 Sound

- **Read:** [UI §6](../UI_AND_THEME.md#6-audio).
- **Files:** `src/audio/sfx.ts`, `src/audio/audioContext.ts`, `src/ui/kit/MuteButton.tsx`.
- **Do:**
  - [x] A function per row of the UI §6 table, all synthesised (no audio files), wired to its event.
  - [x] "Tap to enable sound" when the context is suspended; persistent mute and volume; mute on
        every screen.
- **Human check:** every event in the table makes its sound, on the beat.

## 4.5 Accessibility and AR backdrop

- **Read:** [UI §7](../UI_AND_THEME.md#7-accessibility); [ARCHITECTURE §4](../ARCHITECTURE.md#4-3d-pipeline) AR backdrop.
- **Files:** `src/ui/kit/LiveRegion.tsx`, `src/scene/ArBackdrop.tsx`, settings screen.
- **Do:**
  - [x] Polite live region for role, outcome, lives and score (not each beat); keyboard navigation
        for all menus; reduced-motion override in settings.
  - [x] AR backdrop toggle (default off).
- **Human check:** play muted; with sound only and numerals; in greyscale; with reduced motion; menus
  by keyboard. Check text contrast at WCAG AA with a contrast tool.

## Phase 4 exit

- [x] All cards done; standard checks pass.
- [ ] Human: the checks above; no Nintendo assets or names ship.
- [x] Update the CLAUDE.md Status line.
