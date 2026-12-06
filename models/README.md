# models/

Your 3D models. Drop an `.obj`, `.stl`, `.glb` or `.gltf` file on the page (or put it here) and it becomes a word that draws like the kit's own
models: `skull.obj` gives `skull()`.

- The server turns each model file into `<word>.js` here, with `tools/model2js.mjs` (also by hand:
  `node tools/model2js.mjs skull.obj`). The `.js` is data only: the points and triangles in a `model3d({...})` call.
  The kit reads it as data and never runs it, so a model file cannot do anything but be drawn.
- Each object or group in an `.obj` (`o` and `g` lines), and each mesh in a glTF, is a part: `spread` moves the parts
  apart. An `.stl` is one part, and is turned from z up (3D printing) to the kit's y up.
- glTF: `.glb`, or `.gltf` with its data inside. Compressed files (Draco, meshopt) cannot be read: export again without.
- The model is centred, scaled to fit and turned to face the camera. Above 300 000 triangles it is simplified.
- Colours, textures and normals in the file are not used: the kit lights it in its own grey and blue.
  `material: 'metal'` in the call (or `.material('metal')`) picks another surface.
- `polygons: 2000` (or `0.2`, a fifth) draws it with fewer triangles: faceted, low-poly, lighter for a weak laptop.
- Settings, by name or in order: `skull({ spread, skin, react, spin, tilt, distance, polygons, material, cut })`; `skull` + Tab
  writes them all.
- Delete the `.js` to make it again from the model file. Remove in the media panel (F5) moves both to `trash/`.
