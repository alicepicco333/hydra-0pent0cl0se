# Hydra 0pent0cl0se: what is done and what is left

Record of the open-source plan (`docs/plan-open-source.md`) against the code. Update it when a step is finished.
Last checked: 2026-12-08.

Legend: **done**, **partly** (what is missing is said), **left**.

## Done

| What | Where | Test |
|---|---|---|
| Server: only 127.0.0.1, Host check, token for every write, CSP on every page, user files served as data, name checks, size limit, free-space check, removed files go to `trash/` | `server.mjs`, `SECURITY.md` | `test/security.mjs` |
| Library fingerprints (SHA-256 file + SRI on the page), `vendor/` kept byte for byte by git | `tools/fingerprints.mjs`, `vendor/CHECKSUMS.txt`, `.gitattributes` | `test/security.mjs` |
| Sketches added through the page wait for approval: code, warnings, preview in a sandbox | `app/sketches.js`, `sandbox.html`, `app/sandbox.js` | `test/sketches.mjs` |
| Sketch file: `@about`, `@params`, `$name`; `drop` runs it whole, `drop()` gives its image, `drop(0.3, def)` | `app/sketches.js` | `test/sketches.mjs` |
| Drop anywhere and Add (F5): sketches, videos, images, sounds into their folders; upload progress; the same file twice is not copied | `app/sketches.js`, `app/kit.js` | `test/security.mjs` |
| Videos and images as words (`forest()`, `logo()`); old video stopped when a source is reused | `app/sketches.js`, `app/fungi.js` | |
| Your own 3D models: drop an `.obj`, `.stl` (text or binary, z up) or glTF (`.glb`, `.gltf` with its data inside) (or put it in `models/`), the server turns it into `models/<word>.js` (data only, never run) in a process of its own; parts, centring, fitting, simplifying above 300 000 triangles, the line of a broken file; drawn by the build worker like the kit's models; a picture and run in F5 | `tools/model2js.mjs`, `server.mjs`, `app/build.js`, `app/build-worker.js`, `app/sketches.js` | `test/models.mjs` |
| Memory check every minute: spare hidden outputs given back, videos not shown for a minute paused (they play again when shown), a warning if browser memory, images or framebuffers keep growing for half an hour; `memory()` | `app/memory.js`, `app/libs.js` (`trim`) | `test/memory.mjs` |
| A texture leak fixed: a 3D look, a world or an `.echo()` ring given back kept its texture (one, or 32 for echo, each time); `F.dropFbo` frees both | `app/kit.js`, `app/matter.js`, `app/worlds.js`, `app/pages.js`, `app/libs.js` | `test/memory.mjs` |
| Every test in one go, each with its own arguments: `node test/all.mjs` | `test/all.mjs` | |
| Long run: a bank of scenes (sketches, 3D looks, your own model, cuts, filters, a clip) for hours, muted, memory every minute, fails if it keeps growing or stops drawing | `test/soak.mjs` (`node test/soak.mjs . 180`) | |
| Hands (branch `hands`, waiting for Alice to try it before it goes into main): `hands()` starts the camera and MediaPipe's hand landmarker, offline from `vendor/mediapipe` (Apache-2.0, fingerprinted, WebAssembly allowed in the page's CSP); `hand.x`, `y`, `pinch`, `open`, `turn`, `near`, `seen`, `tips`, `hand.left`/`right`, smoothed, back to rest without a hand; `hand.cam` the camera as a source, mirrored; `hands.show()` a corner with the points; slows itself when frames are slow; on again after a reload; snippets `hx hy hp ho ht hn` | `app/hands.js`, `vendor/mediapipe/` | `test/hands.mjs` (Chrome's fake camera fed with an ffmpeg test picture; hand numbers from made-up points) |
| History of runs: every image run kept with its time (IndexedDB, last 3000); Ctrl+Alt+Z back to the run before that worked, Ctrl+Alt+Shift+Z forward, Ctrl+Z outside the editor; `runs()` timeline with search, click to run again | `app/history.js`, `app/kit.js` (`F.onRan`) | `test/history.mjs` |
| Every look with its settings by name (`gills({ count, size, react, spin, tilt, distance, polygons, cut })`, 3D models also `material`; `polygons` simplifies models in the build worker with flat facets, or draws surfaces on a coarser grid), word + Tab writes them, and so does Tab on a call already written (`gills()`, `gills(0.7)`, `gills({ spin: 0.2 })`, values kept) or a look picked in the suggestions; snippets (`ff1`) still expand inside the call; suggestions, Ctrl+K, F1 and the library list every setting; `settings('gills')` | `app/named.js`, `app/snippets.js`, `app/suggest.js`, `app/cheats.js` | `test/named.mjs`, `test/ui.mjs` |
| Server watches the folders: files saved by hand appear in the page | `server.mjs` (`/__events`) | |
| Media panel (F5): list, run, remove, review; sliders for `@params`, linkable to MIDI | `app/sketches.js` | `test/sketches.mjs` |
| Preview on the laptop only, never on the projector (prep editor, mutate) | `app/perform.js` | `test/perform.mjs` |
| Crossfade between any two chains (`fadeTime`) | `app/perform.js` | `test/perform.mjs` |
| Prep editor (F10), `cycle()`, `mutate()`, `macro()` + MIDI learn, `autopilot()` | `app/perform.js` | `test/perform.mjs` |
| `systemSound()`, `playlist()` | `app/audio.js` | `test/projector.mjs` (playlist only) |
| Projectors: 1 to 3 windows, corner pin, masks, brightness / contrast / gamma / RGB, edge blend | `app/projector.js`, `projector.html`, `app/live.js` | `test/projector.mjs` |
| Offline reference (Ctrl+K, `ref()`) | `app/help.js` | `test/perform.mjs` |
| USB stick with its own Node and browser profile | `tools/usb.mjs`, `start.bat` | tried on a folder, without Node on the PATH |
| Releases: zip of the commit + SHA-256 | `tools/release.mjs` | tried once |
| Launchers: `start.bat`, `start-firefox.bat`, `start.sh` | | `test/server-ports.mjs` |
| Own port (5290) and storage keys (`0pent0cl0se.*`), so it never touches fungal-set | | |
| No footage in the repository; `footage/` has a README | | |
| README for strangers, SECURITY.md | | |
| Also: `.material()`, `def`, accent with 0..255 RGB and `accent(def)` | `app/cut.js`, `app/accent.js` | |
| Clean for publishing: no paths to Alice's computer, preferred input as a setting (`mic.prefer('Scarlett')`) | `app/audio.js`, `test/check.mjs`, `docs/tutorial` | |
| `LICENSE` (AGPL-3.0, the text Hydra ships) | `LICENSE`, `README.md` | |
| Eight example sketches, copied into `sketches/` on the first start | `examples/sketches`, `server.mjs` | rendered and checked by eye |
| Resume the set after a reload or crash (outputs, sources, settings, projectors); a lost graphics context reloads and resumes by itself | `app/recover.js` | `test/recover.mjs` |
| Media panel: a picture of each sketch and image, search, Alt+1 to Alt+9 | `app/sketches.js`, `app/perform.js` | `test/media.mjs` |
| Three-beamer mode removed at Alice's request (2026-12-05): `app/three.js`, `docs/three`, `testcard()`, `three()`; `.melt(o1)` kept in `app/fungi.js` | | |

## Partly

| What | Missing |
|---|---|
| Media panel (plan section 5) | short loops instead of still pictures; banks as tabs; favourites; Shift-click to preview; drag into a running order (`setlist.json`); MIDI pads per sketch |
| Words (section 4) | `sketch('drop')` as a function; sketch words in the suggestions and the F1 cheatsheet (they are in the reference, Ctrl+K); a clash gets a note, not an automatic suffix |
| Adding through the interface (section 3) | rename in the panel (the server can, `/__rename`); a whole folder at once; `.zip` export and import of a bank; Hydra editor `.json` banks; optional ffmpeg conversion; formats the browser cannot play are not refused with a clear message yet |
| Loading check (section 3) | a sketch is only checked for syntax; no hidden test compile, no ms-per-frame cost |
| Transitions (section 6) | crossfade is done; `go('drop', 8)` (crossfade over a number of beats) is not a word yet |
| Crash recovery (section 6) | the sound input is started again but its fine settings (gain, cut-off) come from the browser's own memory; tried only with a simulated context loss |
| Launchers (section 9) | `start.command` for macOS double-click; `npx 0pent0cl0se` |
| The same settings for every 3D look (decided 2026-12-08) | being built: `x`, `y`, `scale`, `color`, `light`, `fog`, `listen` for all 3D looks, `material` also for looks that are not models, `polygons` also for particles; Tab writes the call one group per line with short notes; Ctrl+Enter runs a call that spans lines |
| Tests | system sound needs a person to pick a screen; MIDI only simulated; projectors not tried on real beamers; nothing tried on a second computer or on macOS / Linux |

## Left

| What | Plan section |
|---|---|
| The full 3-hour soak run (`node test/soak.mjs . 180`); two 15-minute runs pass, with flat memory | 6 |
| Core and packs split (`packs/fungi`, `pack.json`) | 8 |
| Interface text in one file, Italian translation | 8 |
| The tutorial (`docs/tutorial`) is still written for Alice's own set (Scarlett, fungal words): rewrite for any user | 9 |
| `CONTRIBUTING.md`, issue templates, GitHub Actions for the tests | 9 |
| README video; tutorial PDF rewritten for any user; one-page "first set in 10 minutes" | 9 |
| Ask the Hydra community about the name before release | 9 |
| Test on a second computer | 10, step 9 |
| Publish: create the GitHub repository from a fresh clone and push (Alice's own action) | 10, step 10 |

## Suggested order for what is left

1. Finish the shared 3D settings (above).
2. The 3-hour soak run; the old failing tests brought up to date. They already failed on 2026-12-07 morning's version: check (mic preselection), fungi (the 309-name list, clip reuse), diagrams (`flowchart`, `hexes` ... not defined), lock (unlock on reload), ui (the live mark on the slider).
3. Packs split, translation, tutorial for any user, CONTRIBUTING and CI.
4. Second-computer test, then publish (Alice).
