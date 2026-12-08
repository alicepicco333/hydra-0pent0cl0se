# Vendored libraries

Copied unchanged from npm so the page runs offline. No CDN, no font service.

| File | Library | Version | License | Source |
|---|---|---|---|---|
| `hydra-synth.js` | hydra-synth (dist build) | 1.4.0 | AGPL-3.0 | https://github.com/hydra-synth/hydra-synth |
| `mediapipe/` (`vision_bundle.mjs`, `vision_wasm_internal.js`, `vision_wasm_internal.wasm`) | @mediapipe/tasks-vision (npm) | 1.3.0 | Apache-2.0 (`mediapipe/LICENSE`, `mediapipe/NOTICE`) | https://www.npmjs.com/package/@mediapipe/tasks-vision |
| `mediapipe/hand_landmarker.task` | MediaPipe hand landmarker model, float16, version 1 | 1 | Apache-2.0 | https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task |
| `p5.min.js` | p5.js | 1.11.3 | LGPL-2.1 | https://github.com/processing/p5.js |
| `codemirror/codemirror.js`, `codemirror/codemirror.css`, `codemirror/javascript.js` | CodeMirror 5 (core + javascript mode) | 5.65.21 | MIT | https://github.com/codemirror/codemirror5 |
| `fonts/jetbrains-mono-latin-400-normal.woff2`, `fonts/jetbrains-mono-latin-700-normal.woff2` | JetBrains Mono (via @fontsource/jetbrains-mono 5.3.0, Google Fonts build v24, latin subset) | 5.3.0 (package) | OFL-1.1 | https://github.com/JetBrains/JetBrainsMono |

Notes

- hydra-synth is AGPL-3.0: if this page is published on a server, its source (this folder) must be offered to the people who use it.
- p5.js is LGPL-2.1: the library file is unmodified and can be replaced by any other p5 1.x build.
- The `@font-face` rules for JetBrains Mono are written in `app/kit.css`.
