# Hydra 0pent0cl0se: what is done and what is left

Record of the open-source plan (`docs/plan-open-source.md`) against the code. Update it when a step is finished.
Last checked: 2026-12-04, commit after `794261d` on `main`.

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

## Partly

| What | Missing |
|---|---|
| Media panel (plan section 5) | thumbnails or short loops; search; banks as tabs; favourites; double-click to run, Shift-click to preview; drag into a running order (`setlist.json`); keys 1 to 9 and MIDI pads per sketch |
| Words (section 4) | `sketch('drop')` as a function; sketch words in the suggestions and the F1 cheatsheet (they are in the reference, Ctrl+K); a clash gets a note, not an automatic suffix |
| Adding through the interface (section 3) | rename in the panel (the server can, `/__rename`); a whole folder at once; `.zip` export and import of a bank; Hydra editor `.json` banks; optional ffmpeg conversion; formats the browser cannot play are not refused with a clear message yet |
| Loading check (section 3) | a sketch is only checked for syntax; no hidden test compile, no ms-per-frame cost |
| Transitions (section 6) | crossfade is done; `go('drop', 8)` (crossfade over a number of beats) is not a word yet |
| Crash recovery (section 6) | the code comes back after a reload; outputs, sources and sound settings do not |
| Making it general (section 8) | the Scarlett is still preferred by name in `app/audio.js` and `app/kit.js` (should be a setting) |
| Launchers (section 9) | `start.command` for macOS double-click; `npx 0pent0cl0se` |
| Tests | system sound needs a person to pick a screen; MIDI only simulated; projectors not tried on real beamers; nothing tried on a second computer or on macOS / Linux |

## Left

| What | Plan section |
|---|---|
| Your own 3D models: OBJ reader in the worker, parts, normals, fitting, `models/` folder, drop, panel tab, simplifying; then STL and glTF | 7 |
| History of runs (IndexedDB) and Ctrl+Z on the image | 6 |
| WebGL context lost: rebuild the canvas and run the last code again | 6 |
| Memory check every minute, and a 3-hour silent soak test | 6 |
| Core and packs split (`packs/fungi`, `pack.json`) | 8 |
| Interface text in one file, Italian translation | 8 |
| Clean before publishing: `docs/tutorial/tutorial.html` and `test/check.mjs` still have paths to Alice's computer; `docs/tutorial` and the plan still say fungal-set | 9 |
| `LICENSE` file (AGPL-3.0), `CONTRIBUTING.md`, issue templates, GitHub Actions for the tests | 9 |
| Example sketch bank written for the project (`sketches/` is empty) | 9 |
| README video; tutorial PDF rewritten for any user; one-page "first set in 10 minutes" | 9 |
| Ask the Hydra community about the name before release | 9 |
| Test on a second computer | 10, step 9 |
| Publish: create the GitHub repository from a fresh clone and push (Alice's own action) | 10, step 10 |

## Suggested order for what is left

1. Cleaning for publishing (paths, old name, Scarlett setting), `LICENSE`, example sketch bank: small, needed for any release.
2. WebGL context lost and fuller crash recovery: protect long sets.
3. Media panel thumbnails, search, keys 1 to 9: what a performer sees most.
4. OBJ models.
5. Packs split, translation, docs, CI, second-computer test, then publish.
