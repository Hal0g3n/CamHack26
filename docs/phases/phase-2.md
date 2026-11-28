# Phase 2: 3D helmet, pointing finger and face capture

Goal: the floating helmet with a face, the pointing finger and every animation, driven by the Phase 1
match; then real face capture from the webcam. Cards 2.1–2.2 need no camera (use `DummyFaceSource`).
Card format: [IMPLEMENTATION_PLAN.md](../IMPLEMENTATION_PLAN.md#how-to-use-a-task-card).
Standard "Done when": `npm run typecheck`, `npm run lint`, `npm run build` pass.

## 2.1 Scene, helmet, finger and dummy face

- **Read:** [ARCHITECTURE §4](../ARCHITECTURE.md#4-3d-pipeline); [UI §4](../UI_AND_THEME.md#4-the-3d-helmet-head);
  CLAUDE.md invariants 2, 5 and 11.
- **Files:** `src/scene/GameCanvas.tsx`, `Arena.tsx`, `Helmet.tsx`, `FacePlate.tsx`,
  `PointerFinger.tsx`, `directionRotation.ts`; `src/face/FaceSource.ts`;
  `src/face/dev/DummyFaceSource.ts`.
- **Do:**
  - [x] Procedural shell (front opening, ear pods, antenna), inverted-hull outline, face plate from
        an ellipsoid cap with front-projection UVs computed once.
  - [x] `PointerFinger`: procedural glove from primitives; at rest it points at the viewer.
  - [x] `directionToRotation` and `directionToFingerRotation`: the table in ARCHITECTURE §4, in
        radians, the only direction-to-rotation code in the app.
  - [x] `DummyFaceSource` (dev only, logs the dev marker): draws a distinct cartoon face on a 512×512
        canvas per call (colour and initial vary) and returns a `FaceAsset` with a fitted oval.
  - [x] Lights and arena as UI §4; DPR capped at 2; dispose resources on unmount.
  - [x] Show the scene behind the Phase 1 match screen in keyboard mode.
- **Done when:** standard checks; `npm run build` still passes the dev-exclusion check.
- **Human check:** the head floats with a face, LEFT makes the finger point **screen-left**, and
  idle runs at 60 fps.
- **Not in this card:** animations beyond a static pose (2.2), the camera.

## 2.2 HeadAnimator and match wiring

- **Read:** [UI §4.1](../UI_AND_THEME.md#41-head-animations); [ARCHITECTURE §4](../ARCHITECTURE.md#4-3d-pipeline)
  ("Who moves on reveal").
- **Files:** `src/scene/headAnimator.ts`, `src/scene/HeadRig.tsx`, `src/ui/dev/AnimPanel.tsx`.
- **Do:**
  - [x] `createHeadAnimator()`: pure TS; `trigger(clip, dir?)`, `update(dtMs)` → pose. Base pose,
        additive bob, one-shot clips with damped springs and the durations in UI §4.1.
  - [x] `HeadRig` applies the pose in `useFrame` through refs (no React state per frame).
  - [x] Wire to match events: windup on beats; on reveal in Endless the finger plays `point` and the
        head stays still; `smug` on a hit, `miss` on a dodge; `ko`/`victory` at the end.
  - [x] Reduced motion (from `settingsStore`): no bob, spin or overshoot (UI §7).
  - [x] Dev panel at `?dev=anim` (dev only) with a button per clip and direction.
- **Done when:** standard checks.
- **Human check:** every clip looks right in the dev panel; a keyboard-mode run animates correctly.
- **Not in this card:** Versus head turning (Phase 5 uses `snap` on the same rig).

## 2.3 Camera and MediaPipe loader

- **Read:** [ARCHITECTURE §5.1–§5.2](../ARCHITECTURE.md#51-loading-and-camera), [§9](../ARCHITECTURE.md#9-errors-and-performance);
  CLAUDE.md invariant 3 (privacy) and "Version-sensitive APIs".
- **Files:** `scripts/copy-mediapipe.mjs`, `package.json`, `public/mediapipe/face_landmarker.task`,
  `public/mediapipe/README.md`, `src/vision/camera.ts`, `src/vision/faceLandmarker.ts`,
  `src/vision/frameLoop.ts`, `src/ui/screens/CameraPermissionScreen.tsx`.
- **Do:**
  - [x] Install `@mediapipe/tasks-vision` (not the legacy `@mediapipe/face_mesh`). Check its current
        docs for `FilesetResolver.forVisionTasks` and `FaceLandmarker.createFromOptions`.
  - [x] `copy-mediapipe.mjs` copies the package's `wasm/` folder to `public/mediapipe/wasm/`; wire it
        as `predev` and `prebuild`.
  - [x] Download `face_landmarker.task` from the URL in the current MediaPipe Face Landmarker docs;
        record the URL, version and licence in `public/mediapipe/README.md`.
  - [x] All asset URLs from `import.meta.env.BASE_URL`.
  - [x] `loadFaceLandmarker`: lazy, GPU delegate with CPU fallback, options from §5.1.
  - [x] `openCamera` / `stopCamera` with the constraints in §5.1; the permission screen covers every
        row of §9 that concerns the camera.
  - [x] `startFrameLoop(video, onFrame)`: `requestVideoFrameCallback` with `captureTime`, the
        `requestAnimationFrame` fallback skipping repeated frames, and strictly increasing
        timestamps to `detectForVideo`.
- **Done when:** standard checks; `npm run build` copies the WASM into `dist/`.
- **Human check:** grant and deny the camera; the network panel shows the model and WASM coming from
  the app's own origin and no camera data leaving.
- **Not in this card:** pose, capture UI.

## 2.4 Pose adapter

- **Read:** [ARCHITECTURE §5.3](../ARCHITECTURE.md#53-head-pose-and-classification) steps 1–4.
- **Files:** `src/input/webcam/pose.ts`, `src/ui/dev/PoseOverlay.tsx`.
- **Do:**
  - [x] `matrixToRotation(data)` and `poseFromRotation(R, Rneutral)` → `{ yawDeg, pitchDeg, rollDeg }`.
  - [x] Dev overlay (dev only) showing yaw, pitch, roll and inference fps.
- **Done when:** standard checks.
- **Human check:** turning right gives positive yaw and looking up gives positive pitch. If not, fix
  the element order or the sign in the adapter only, and note which in the Results log.
- **Not in this card:** smoothing and classification (Phase 3).

## 2.5 Face capture

- **Read:** [ARCHITECTURE §5.5](../ARCHITECTURE.md#55-face-capture-and-projection), §7.2 `captureGate`;
  [UI §3](../UI_AND_THEME.md#3-ui-kit-srcuikit) `Reticle`.
- **Files:** `src/face/align.ts`, `src/face/oval.ts`, `src/face/compose.ts`,
  `src/face/cameraFaceSource.ts`, `src/ui/screens/FaceCaptureScreen.tsx`.
- **Do:**
  - [x] Mirrored viewfinder with reticle and the gates (angle magnitudes only).
  - [x] Snapshot the unmirrored frame; align; `orderOvalLoop`; `composeCanonical` (the oval cut-out was
        removed later: see ARCHITECTURE §5.5).
  - [x] Show the face on the helmet with retake; in Endless the AI helmet uses this face.
  - [x] Retakes dispose the old texture and `ImageBitmap`s.
- **Done when:** standard checks.
- **Human check:** several faces, with glasses, tilt and uneven light, fit the plate without manual
  adjustment. Hold up text to confirm the texture is not mirrored. Hair and some background show,
  and the photo fills the helmet opening with the chin inside it. Twenty
  retakes do not grow `renderer.info.memory`.
- **Not in this card:** network encoding (Phase 5).

## Phase 2 exit

- [x] All cards done; standard checks pass.
- [ ] Human: the checks in 2.1, 2.5 and 60 fps with idle animation.
- [x] Update the CLAUDE.md Status line and Open Decision 9 if the head geometry changed.
