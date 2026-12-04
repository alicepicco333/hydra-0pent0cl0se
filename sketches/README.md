# sketches

Each `.js` (or `.txt`) file here is a word. `drop.js` gives:

- `drop` on its own line: the whole sketch, as written
- `drop()`: its o0 image, to change further: `drop().modulate(noise(3)).out()`
- `drop(0.3, 0.8)`: fills its parameters

Optional comments at the top:

```js
// @about slow tunnel for the break
// @params speed 0.2, depth 0.5
osc(10, $speed, 1).kaleid(4).modulate(noise(3), $depth).out()
```

Files you put here yourself run at once. Files added through the page (drop or Add in F5) wait until you
approve them in F5, which shows the code, what it reaches for, and a preview in a sandbox.
