// net() written out in plain Hydra: a mycelium net. bass = it turns blue
voronoi(10, 0.05, 0).thresh(0.5, 0)
  .diff(voronoi(10, 0.05, 0).thresh(0.5, 0).scroll(0.003, 0.003))
  .modulate(noise(3, 0.05), 0.08)
  .color(() => 0.84 - a.fft[0] * 0.7, () => 0.84 - a.fft[0] * 0.7, 0.9)
  .blend(o0, () => melt)
  .out()
