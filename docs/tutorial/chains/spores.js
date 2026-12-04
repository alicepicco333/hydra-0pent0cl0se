// spores() written out in plain Hydra: bass = more spores
noise(200, 0.05).thresh(() => 0.8 - a.fft[0] * 0.15, 0.01)
  .mult(noise(1.5, 0.05).thresh(0.1, 0.3))
  .add(src(o0).scrollY(-0.002).brightness(-0.12))
  .blend(o0, () => melt)
  .out()
