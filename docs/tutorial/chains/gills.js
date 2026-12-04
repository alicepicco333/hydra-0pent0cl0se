// gills() written out in plain Hydra: under the cap. bass = it swells
osc(400, 0, 0).rotate(1.57).kaleid(60)
  .mask(shape(99, () => 0.4 + a.fft[0] * 0.1, 0.01))
  .scale(1, height / width, 1)
  .color(0.84, 0.84, 0.86)
  .blend(o0, () => melt)
  .out()
