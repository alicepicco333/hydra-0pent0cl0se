// @about a bright line sweeping down over a dim grid, like a scanner
// @params speed 0.15, glow 0.04
shape(4, 0.98, 0.001).invert().repeat(16, 9).color(0.25, 0.25, 0.28)
  .add(shape(2, $glow, 0.04).color(0.2, 0.2, 1).scrollY(() => (time * $speed) % 1), 1)
  .out()
