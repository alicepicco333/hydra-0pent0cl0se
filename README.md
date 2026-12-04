# Hydra 0pent0cl0se

An offline live-coding kit for a visual-only, audio-reactive set on fungi, mycelium networks, moulds and mushrooms.
Hydra for the image, real time-lapse footage, sound from the Scarlett audio interface. Built for Chrome on Windows (Firefox works too, slower).

**Start:** press the Windows key, type `0pent`, press Enter. Or double-click `start.bat` in this folder. Then pick the
Scarlett and press Start.
**Perform:** read `0pent0cl0se-tutorial.pdf` (source and rebuild steps in `docs/tutorial/`).

**Find it:** "Hydra 0pent0cl0se" is in the Start menu (right-click it > Pin to taskbar for one click), and this folder is
pinned under Quick access in File Explorer. Path: `C:\Users\awlic\Projects\fungal-set`.

## What is here

| Path | What |
|---|---|
| `index.html`, `app/` | the performance page: editor, sound panel, cheatsheet, commands |
| `app/fungi.js`, `app/living.js` | the primitives and functions, used like `osc()` and `.modulate()`: `gills()`, `slime()` ... |
| `setlist.json` | the cues of the set for `timer()` |
| `footage/` | eleven time-lapse and microscope clips (webm) and `CREDITS.md` |
| `vendor/` | Hydra, p5, CodeMirror and JetBrains Mono, copied in so nothing needs the internet |
| `server.mjs`, `start.bat` | a small local server on `http://127.0.0.1:5190` and its launcher |
| `0pent0cl0se-tutorial.pdf` | the performance tutorial, with examples |
| `0pent0cl0se-three-beamers.pdf` | playing a venue with three beamers: what to ask, wiring, test card, `three()` |
| `0pent0cl0se-library.pdf` | every primitive, effect and clip with its picture and call (`library()`) |
| `docs/plan-open-source.md` | the plan for the open-source version: sketches called by one word |
| `docs/tutorial/` | the tutorial's source (HTML, screenshots, fonts) and the scripts that rebuild it |
| `test/` | headless checks used while building |

Needs Node.js (installed) and Chrome. `start.bat` opens Chrome on the strong graphics card; `start-firefox.bat` opens Firefox. No `npm install`.

## Looks

No ready-made scenes: you build the image live from primitives, footage and effects.
Every look is also a short name that returns a Hydra chain. **Primitives** make an image, like `osc()`: fungi
(`spores net gills colonies fur glow rings pores caps lichen coral puff bracket`), living (`grow physarum`), diagrams
(`grid scan radar wave life graph glyphs bars`), diagrams drawn with p5.js (`tree flow spiral contour matrix plot polar
chord arc venn loop sankey orbit isotype timeline`, `app/diagrams.js`), tech diagrams and charts (`neural cables circuit logic ridge lissa wire smith dials magnet punch steps flowchart sunburst treemap parallel stream candle`,
`app/tech.js`), esoteric diagrams (`sigil zodiac sefirot metatron star moons iching runes seal eye kamea geomancy`, `app/esoteric.js`),
GLSL patterns (`chladni moire truchet hexes tunnel flower mandala ripple weave gasket`, `app/shaders.js`) and footage (`hyphae slime mould mushrooms dish veins ink berries
shiitake crust nucleus honey sponge antler maze fractal`, `clip('name')`).
**Functions** change the image before them, like `.modulate()`: `.melt() .halftone() .dither()` ...
Every parameter goes from 0 to 1; the last one, `react`, is how much the music moves it. Chapters 08, 15 and 16.

In the code: `slider()`, `pick(6, 3, 6, 12)` and `toggle(0)` put controls in the line and write the value back.
Snippets: type `ff`, `sin1`, `sl` ... and press Tab (`app/snippets.js`).

On screen: the **sound panel** bottom right (a.fft values, Hydra's bars, cutoff/scale/smooth/bins with live marks) and
the **cheatsheet**, hidden until you press `F1`. `0pent0cl0se-library.pdf` lists every primitive, effect and clip
with its picture and call (`library()` opens it; source in `docs/library/`). `F2` cycles the views (code, code only, panel, clean), `F4` leaves only the code and the bins, `F3` shows all four
outputs (`render()`).

Live tools (`app/live.js`, chapter 10 of the tutorial): `projector()` opens a second window with the clean image for
the projector; `timer()` starts the set clock with cues from `setlist.json`; the tempo follows the kicks or
`tap()`, with `quant`, `pulse()`, `phase()`; `midi()` and `knob(21)` for a controller;
`snap('name')` / `recall('name')`; `rec()` records a WebM; keep-awake, a frame-rate guard (`res()`) and a flash limiter
are on by default.

Footage (CC BY or CC BY-SA, from Wikimedia Commons) and its credit lines: `footage/CREDITS.md`.
Land outlines (`data/land.json`): Natural Earth, public domain.
Library licences: `vendor/LICENSES.md`.

## New
- Suggestions while you type: Tab takes one, arrows choose, Escape closes. `F7` or `suggest(false)` switches them off.
- Filters go after an image: `heart().edge().out()`. The older `edge(o1)` still works.
- `F6` or `turn('heart')`: the arrow keys turn only that model. `turn()` is all of them again.
- Libraries tab: hyper-hydra and hydra-antlia by geikha (GPL-3, `vendor/hydra-libs`). They never replace a word of the kit.
- `heart().accent('red')` changes the accent of one element.
- `calm` in the sound panel, or `a.setCalm(0.5)`: 0 is plain Hydra `a.fft`, 1 is very slow.
- The project folder and the saved settings keep the old name `fungal-set`.
