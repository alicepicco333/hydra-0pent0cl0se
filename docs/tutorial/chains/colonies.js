// colonies() written out in plain Hydra: mould rings in a dish. bass = they grow
osc(200, -0.1, 0).kaleid(99).thresh(0.6, 0.1)
  .mask(shape(99, () => 0.3 + a.fft[0] * 0.3, 0.05))
  .scale(1, height / width, 1)
  .repeat(3, 2)
  .modulate(noise(2, 0.05), 0.05)
  .blend(o0, () => melt)
  .out()
