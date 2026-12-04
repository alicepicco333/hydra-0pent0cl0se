# Hydra 0pent0cl0se: plan for the open-source version

Status of each part (done, partly, left): `docs/plan-status.md`.

Goal: a free, local Hydra interface for long live-coding sets. You load your own ready-made sketches through the
interface, and each one becomes a single word you can call, change and combine while you play.
It runs on your own computer, offline, with no account and no cloud.

Written 2026-12-04. Nothing in this plan is built yet. Publishing stays with Alice.

## 1. What a coder will do

1. Start it (`start.bat`, `start.sh` or `npx`), open `http://127.0.0.1:5190`, pick the sound input.
2. Drop a folder of sketches on the page, or put them in `sketches/`. The sketch panel (F5) shows each one
   with a small moving picture and its word.
3. During the set, type the word and run it:
   - `drop` on its own line runs the whole sketch, as you wrote it (all outputs, sources, settings).
   - `drop()` returns its image as a chain, so it can be changed and combined:
     `drop().modulate(noise(3)).out()`, `drop().layer(bloom().cut()).out()`.
   - `drop(0.3, 0.8)` fills the sketch's own parameters.
   - `go('drop', 8)` crossfades to it over 8 beats.
4. Keys 1 to 9, a MIDI pad, or a click in the panel do the same as typing the word.
5. A crash or a reload brings back the code, the outputs and the sound settings as they were.

## 2. The sketch file

A sketch is a plain `.js` file written exactly as in the Hydra editor, so any existing sketch works unchanged.
The file name is the word: `sketches/drop.js` gives `drop`. A few optional comments at the top add more:

```js
// @word drop
// @about slow blue tunnel for the break
// @params speed 0.2, depth 0.5
// @tags break, slow
osc(10, $speed, 1).kaleid(4).modulate(noise(3), $depth).out()
```

- `$speed` and `$depth` become the parameters of `drop(speed, depth)`, with the defaults from `@params`.
- If the sketch writes only to `o0`, its last chain is also the image that `drop()` returns.
  Sketches that use several outputs are only run as a whole (`drop`), and say so in the panel.
- Folders are banks: `sketches/set-a/`, `sketches/set-b/`. Only one bank needs to be loaded at a time.
- Also read: a `.json` bank from hydra.ojack.xyz exports and plain `.txt` files, so people can bring what they have.

## 3. Adding anything through the interface

Everything can be added from the page, with no file manager and no code: drop files anywhere on the page, or use
the **Add** button in the media panel (F5), which opens the normal file picker. Several files or a whole folder at
once work too. The file type decides where it goes:

| What | Files | Becomes |
|---|---|---|
| Sketches | `.js`, `.txt`, Hydra editor `.json` banks | a word: `drop` and `drop()` |
| Videos | `.mp4`, `.webm`, `.mov` (H.264), `.m4v` | a word that plays it: `forest()`, also `clip('forest')` |
| Images | `.png`, `.jpg`, `.webp`, `.gif`, `.svg` | a word: `logo()` |
| 3D models | `.obj` (+ `.mtl`), `.stl`, `.gltf`, `.glb` | a word: `skull()` (section 7) |
| Sound to rehearse with | `.wav`, `.mp3`, `.ogg`, `.flac`, `.m4a` | the input of the sound panel (already works) |
| Running order | `setlist.json` | the cues of `timer()` |
| A whole bank | `.zip` made with Export | everything in it, in its own bank |

**Where it is kept:** the local server saves each file into the project folder (`sketches/`, `footage/`,
`images/`, `models/`), so it is still there after a restart, large videos included, and can be backed up by
copying the folder. Files put in those folders by hand show up as well: the server watches them and tells the
page (Server-Sent Events), so a sketch saved in a text editor updates during the set.

**While a file is added:** a progress line for large videos; a picture appears in the panel when it is ready.
A file whose word is already taken gets a number (`forest2`) and can be renamed in the panel. Nothing already
there is replaced without asking.

**In the media panel:** every sketch, video, image and model with its picture or a short loop, its word, its size
and how long it takes to draw. Rename the word, add tags, move it to another bank, preview it on the laptop only,
or remove it (removed files go to a `trash/` folder, never deleted at once).

**Videos:** they play muted and looped, from the disk, so a set can use many large clips. The kit gives each one a
free Hydra source (`s0` to `s9`, more on demand) only while it is shown, and frees it 10 seconds after. Formats the
browser cannot play (ProRes `.mov`, `.avi`, `.mkv` with some codecs) are refused with a clear message; if `ffmpeg` is
installed, the panel offers to convert them to `.webm` on the computer.

**Moving to another computer:** Export saves a bank (sketches, videos, images, models, running order, keys) as one
`.zip`; dropping that `.zip` on the other computer brings it all back.

**Safety:** the server only listens on `127.0.0.1`, accepts files only from its own page, checks names (no paths
outside the project folder) and has a size limit you can raise in the settings (default 4 GB a file).

When a sketch loads, it is checked once without being shown: syntax, a test compile in a hidden output, and how
many milliseconds a frame it costs. Broken sketches stay listed, in grey, with the error, and are never run.

## 4. Calling a sketch with one word

- Each sketch becomes a global function, as the looks are now (`app/matter.js` `make()` already returns
  chains from names). A sketch run whole goes through the same evaluation as typed code, so `quant`, the flash
  limiter and `melt` still apply.
- Name check when loading: a word that is already used by Hydra, by the kit or by another sketch gets a
  suffix (`noise` becomes `noise2`) and a note in the panel. `test/sheet.mjs` already checks clashes.
- The suggestions (`app/suggest.js`) and the cheatsheet list the sketch words with their `@about` and parameters.
- `sketch('drop')` and the word itself both work, so a word can also be built in code: `sketch(pick('a', 'b'))`.

## 5. The media panel (F5)

Built like the cheatsheet: grey, near-black, electric blue, JetBrains Mono.

- A grid of thumbnails: each sketch is drawn into a small hidden output once and kept as a short loop.
- Search as you type (word, `@about`, tags), banks as tabs, favourites at the top.
- Click to put the word into the code, double-click to run it, Shift-click to preview.
- Preview: the sketch plays in a corner of the laptop screen only (`o3`, never on the projector) before it goes live.
- Order for the set: drag sketches into a running order, saved in `setlist.json`.
  The set clock (`timer()`) already shows the next cue.
- Keys 1 to 9 and MIDI pads: assigned in the panel, saved with the bank.

## 6. Built for very long sets

Some of this is already there (audio restart, frame-rate guard, flash limiter, keep-awake, freeing hidden looks).
To add:

- **History:** every run is saved with its time (IndexedDB). Ctrl+Z on the image goes back to the last one that
  worked; a timeline in the panel goes further back.
- **Crash recovery:** after a reload or a browser crash, the last code, outputs, sources and sound settings come back.
- **WebGL context lost:** caught, the canvas is rebuilt and the last code runs again.
- **Memory:** a slow check every minute (textures, hidden outputs, video sources); old previews and idle sources are
  freed. A long soak test runs a sketch bank for 3 hours, silently, and fails if memory keeps growing.
- **Errors never stop the image:** a broken edit keeps the last image and shows the error line (already the case).
- **Transitions:** `go(word, beats)` crossfades through a spare output, so changing sketch never cuts to black.

## 7. Your own 3D models

Load a model the same way as a sketch, and call it by one word, like the kit's own models (`heart()`, `amanita()`).

- **Formats:** Wavefront OBJ first (text, exported by Blender, Rhino, Cinema 4D, Meshroom, phone 3D scanners).
  Then STL (3D printing, scans) and glTF / GLB (Sketchfab, Blender), in that order.
- **Where:** drop the file on the page or use Add (section 3); it is saved in `models/`. The file name is the word:
  `models/skull.obj` gives `skull()`, with the same parameters as the kit's models (spread, skin, react).
- **How:** the file is read in the background worker (`app/build-worker.js`), so the image never stops while a large
  model loads. Each object or group in the file (`o` and `g` lines) becomes one part of the model, so the
  existing effects work on it: parts drifting apart on the bass, the x-ray and dots skins, the blue accent,
  `.cut()`, turning with the arrow keys. Polygons are split into triangles, missing normals are computed, the
  model is centred and scaled to fit the screen.
- **Look:** textures and colours from the file are not used: the model gets the kit's grey surfaces and blue light,
  so it matches everything else. An optional line in a small `skull.json` (or in the panel) picks the material:
  stone, bone, wet, metal, glass or lines.
- **Size limit:** above about 2 million triangles the model is simplified on loading, and the panel says so.
  The memory limit for models already in the kit (about 400 MB) applies to loaded models too.
- **In the panel:** models get their own tab with a turning picture. A broken file shows the line where reading
  stopped.

## 8. Making it general

What is Alice's own set now, and what a stranger needs:

- **Core** (for everyone): editor, sound panel, audio watchdog, live tools, sketch system, projector window,
  overlays, `.cut()`, `.track()`, suggestions, cheatsheet.
- **Packs** (optional folders in `packs/`): the fungi looks, worlds, models, esoteric and tech diagrams. Each pack
  is a folder with its scripts and a `pack.json`. The fungi pack ships as the example pack.
- Settings move from the `fungal-set.*` keys to `0pent0cl0se.*`, read once from the old keys so nothing is lost.
- Any sound input works; the Scarlett preference becomes a setting.
- English interface; text in one file so it can be translated (Italian first).

## 9. Open source

- **Licence:** hydra-synth is AGPL-3.0 and hyper-hydra / hydra-antlia are GPL-3, so the project must be
  **AGPL-3.0** as well (AGPL-3.0 code may be combined with GPL-3 code). p5 (LGPL), CodeMirror (MIT) and the
  fonts (OFL) are fine with it.
- **Footage:** not in the repository. `footage/` stays, empty, with a note on how to add your own clips.
- **Remove before publishing:** paths to Alice's computer, the Windows-only key lock (`lock.ps1`, kept as an option),
  the Start menu notes, anything about Alice's own gigs.
- **The name:** "Hydra" is Olivia Jack's project. Other tools use the name as well (hydra-synth, hyper-hydra), but
  asking the Hydra community before release is polite.
- **Runs on:** Windows, macOS and Linux with Node 22 and Chrome or Firefox. Launchers `start.bat`, `start.sh`,
  `start.command`; later `npx 0pent0cl0se`.
- **Repository:** README with a short video, CONTRIBUTING, an example sketch bank written for the project (no
  copied sketches without their authors' licence), issue templates, and the headless tests in GitHub Actions.
- **Docs:** the tutorial PDF rewritten for any user, plus a one-page "first set in 10 minutes".

## 10. Order of work

| Step | What | Size |
|---|---|---|
| 1 | Sketch format and parser; server: upload, saving into folders, watching, size and name checks | 2 days |
| 2 | Adding through the interface: drop anywhere, Add button, file types, progress, videos and images as words, sources freed when hidden, rename and remove, `.zip` export and import, optional ffmpeg conversion | 3 days |
| 3 | Words: functions, whole runs, parameters, name checks, suggestions, cheatsheet | 1 day |
| 4 | Media panel: thumbnails, search, banks, preview, keys, MIDI, running order | 2 to 3 days |
| 5 | Long sets: history, crash recovery, context lost, memory check, `go()` crossfade, 3-hour soak test | 2 days |
| 6 | 3D models: OBJ reader in the worker, parts, normals, fitting, `models/` folder, drop, panel tab, simplifying; then STL and glTF | 3 days |
| 7 | Core and packs split, settings move, Italian text file | 2 days |
| 8 | Licence, cleaning, launchers for macOS and Linux, example bank, README, CONTRIBUTING, CI | 2 days |
| 9 | Tutorial and first-set guide, test on a second computer | 1 to 2 days |
| 10 | Alice creates the GitHub repository `hydra-0pent0cl0se` and publishes | Alice |

Every step is tested silently (no sound out) and kept working on its own, so the kit stays usable for gigs in between.

## 11. Decided (2026-12-04)

- The fungi looks ship as the example pack.
- No footage in the repository: users add their own videos through the interface (section 3), and the pack's footage
  looks say so when their clip is missing.
- Repository name: `hydra-0pent0cl0se`.
