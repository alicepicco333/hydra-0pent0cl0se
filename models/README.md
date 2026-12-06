# models/

Your 3D models. Drop an `.obj` file on the page (or put it here) and it becomes a word that draws like the kit's own
models: `skull.obj` gives `skull()`.

- The server turns each `.obj` into `<word>.js` here, with `tools/obj2js.mjs` (also by hand:
  `node tools/obj2js.mjs skull.obj`). The `.js` is data only: the points and triangles in a `model3d({...})` call.
  The kit reads it as data and never runs it, so a model file cannot do anything but be drawn.
- Each object or group in the `.obj` (`o` and `g` lines) is a part: `spread` moves the parts apart.
- The model is centred, scaled to fit and turned to face the camera. Above 300 000 triangles it is simplified.
- Colours, textures and normals in the file are not used: the kit lights it in its own grey and blue.
  `.material('metal')` picks another surface.
- Settings, by name or in order: `skull({ spread, skin, react, spin, tilt, distance })`; `skull` + Tab writes them all.
- Delete the `.js` to make it again from the `.obj`. Remove in the media panel (F5) moves both to `trash/`.
