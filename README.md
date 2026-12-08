# Hydra 0pent0cl0se

An offline kit around [Hydra](https://hydra.ojack.xyz) for long live-coding sets: hours of visuals from one browser
window, with no other software. Load your own sketches and call each with one word, prepare the next scene on the
laptop while the projector shows the current one, let scenes follow each other, and fix the picture for the room.
It reacts to a microphone, an audio interface, a sound file or the computer's own sound.

Everything runs on your computer: no account, no internet, nothing to install but Node.js. See `SECURITY.md`.

## Start

- **Windows:** double-click `start.bat` (`start-firefox.bat` for Firefox). It opens `http://127.0.0.1:5290` in Chrome
  or Edge, on the strong graphics card.
- **macOS, Linux:** `./start.sh`.
- **From a USB stick:** `node tools/usb.mjs E:\` puts the kit, a copy of Node and a browser profile on the stick;
  on any Windows computer double-click `Hydra-0pent0cl0se\start.bat`. `--media` also copies your files.

Needs Node.js 22 or newer and a recent Chrome, Edge or Firefox. No `npm install`.

## Your files become words

Drop files anywhere on the page, or press `F5` (media panel) and **add**. Each file goes into its folder and becomes a word:

| File | Folder | Word |
|---|---|---|
| Hydra code, `.js` or `.txt` | `sketches/` | `drop` runs the whole sketch; `drop()` is its image, to change further: `drop().kaleid(4).out()` |
| Video, `.mp4` `.webm` `.mov` | `footage/` | `forest()` |
| Image, `.png` `.jpg` `.svg` | `images/` | `logo()` |
| Sound, `.wav` `.mp3` `.flac` | `sounds/` | played to rehearse, or in a `playlist()` |
| Your hands, through the camera | `hands()` | `gills({ size: () => hand.pinch })`: `hand.x`, `hand.y`, `pinch`, `open`, `turn`; offline, nothing leaves the page |
| 3D model, `.obj` `.stl` `.glb` `.gltf` | `models/` | `skull()`, drawn like the kit's own models (`models/README.md`) |

A sketch can start with `// @about what it is` and `// @params speed 0.2, depth 0.5`: then `$speed` and `$depth` in the
code are its parameters, `drop(0.4)` fills them in order, `def` keeps a default, and `F5` shows a slider for each (right-click a
slider to link it to a MIDI knob). Sketches added through the page wait for your approval: `F5` shows the code, what it
reaches for and a preview in a sandbox. Files you put in `sketches/` yourself run at once.

The first start copies eight example sketches from `examples/sketches/` into `sketches/`: `tide_lines`, `line_grid`,
`pulse_rings`, `static_field`, `twin_orbit`, `scanline`, `fold`, `drift`. Delete them when you have your own.

Your audio interface can be picked first on the start screen: `mic.prefer('Scarlett')` (any part of its name).

## For long sets

| | |
|---|---|
| `F10` or `prep()` | a second editor. `Ctrl+Enter` previews on the laptop only; `Ctrl+Shift+Enter` sends it live with a crossfade (`fadeTime` seconds) |
| `cycle(['drop', 'tunnel', 'gills().out()'], 8)` | a new scene every 8 beats, crossfading; `Ctrl+]` and `Ctrl+[` by hand; `cycle()` stops |
| `mutate('drop')` | six variations of a sketch, on the laptop; **keep** one and it becomes a new word |
| `macro(1, 4, 60)` | eight macro knobs at the bottom, anywhere a number goes; right-click one to follow a MIDI knob |
| `autopilot(true, { after: 90, every: 16 })` | when you stop typing, it slowly moves your sketches' parameters and crossfades between them; any key takes over |
| `systemSound()` | react to the computer's own sound (share a screen or tab with "share audio") |
| `playlist()` | the files in `sounds/` one after the other; `playlist.next()`, `{ shuffle: true }` |
| `projector()` / `projector(2)` / `projector(3)` | clean windows for one to three projectors side by side, with soft overlaps |
| `projector.setup()` | in each projector window: drag the corners (keystone), Shift+click black masks, `S` when done |
| `projector.look({ brightness: 0.9, gamma: 1.1 }, 1)` | brightness, contrast, gamma and red, green, blue of one projector |
| `F5` and `Alt+1` to `Alt+9` | the media panel: a picture of each sketch, search (Enter runs the first found); the first nine sketches run with Alt and their number |
| after a reload or a crash | the start screen offers **Resume the set**: the same outputs, sources and settings, and the projectors reconnect. If the graphics card resets, the page does this by itself |
| `Ctrl+K` or `ref('kaleid')` | the reference: every word, searchable, offline; Enter puts the example in your code |

Also: `timer()` and `setlist.json` for a set clock with cues; the tempo follows the kicks or `tap()`; `snap('name')` and
`recall('name')`; `rec()` records a WebM; keep-awake, a frame-rate guard (`res()`) and a flash limiter are on by default.

## The fungi pack

The kit comes with one example pack of looks on fungi, mycelium networks, moulds and mushrooms. Every look is a word that
returns a Hydra chain: primitives like `gills() spores() net() grow() physarum()`, 3D models like `amanita() heart()`
(`.material('metal')` changes their material), diagrams, GLSL patterns, and effects like `.melt() .halftone() .cut()`.
Every parameter goes from 0 to 1; the last one, `react`, is how much the music moves it. `F1` shows them all with pictures;
`library()` opens the full library. The pack's video clips are not included: drop your own.

`.accent('red')` changes the accent colour of one image, `accent(255, 45, 85)` the whole kit's; `accent(def)` is no colour.

## What is here

| Path | What |
|---|---|
| `index.html`, `app/` | the page: editor, sound panel, cheatsheet, media panel, prep editor, reference |
| `server.mjs` | the local server (Node only, no dependencies): files, uploads, security rules |
| `projector.html`, `app/projector.js` | the projector windows: corner pin, masks, colour, edge blend |
| `sandbox.html`, `app/sandbox.js` | the box where sketches waiting for approval are previewed |
| `vendor/` | Hydra, p5, CodeMirror, hydra libraries, fonts; `CHECKSUMS.txt` has their fingerprints |
| `sketches/ footage/ images/ sounds/ models/` | your files (not in the repository) |
| `tools/` | `fingerprints.mjs`, `usb.mjs`, `release.mjs` |
| `test/` | headless checks: `node test/security.mjs`, `sketches.mjs`, `perform.mjs`, `projector.mjs` (need Playwright) |
| `docs/` | the library, the tutorial source and the plan |

## Licences

Hydra 0pent0cl0se is free software under the GNU Affero General Public License, version 3 (`LICENSE`).
Copyright (C) 2026 the Hydra 0pent0cl0se authors. If you run a changed version for others over a network, offer them
its source.

Hydra (hydra-synth) is AGPL-3.0; the hydra libraries in `vendor/hydra-libs` are GPL-3.0; see `vendor/LICENSES.md` for
every library and font. Land outlines (`data/land.json`): Natural Earth, public domain.
