# Self-hosted MediaPipe assets

## `face_landmarker.task` (committed, binary)

| | |
|---|---|
| Downloaded | 2026-11-28 |
| URL | `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task` |
| Version | float16, bucket version `1` |
| Size | 3,758,596 bytes |
| SHA-256 | `64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff` |
| Licence | Apache-2.0, as stated on the model card below |

The [Face Landmarker docs](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker)
link this model at
`https://huggingface.co/litert-community/MediaPipe-FaceLandmarker/resolve/main/face_landmarker.task`.
That download was byte-identical to the versioned URL above. The
[model card](https://huggingface.co/litert-community/MediaPipe-FaceLandmarker) states Apache-2.0,
citing Google's bundled model-card PDFs (not checked separately). It also puts surveillance and
identity recognition out of scope.

## `wasm/` (generated, git-ignored)

`scripts/copy-mediapipe.mjs` copies it from the installed `@mediapipe/tasks-vision` before
`npm run dev` and `npm run build`, into a folder named by the package version.

GitHub Pages sets its own cache headers, so URLs carry versions: the WASM folder, and `?v=` (the
start of the SHA-256, `MODEL_VERSION` in `src/vision/faceLandmarker.ts`) on the model.
