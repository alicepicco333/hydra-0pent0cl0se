// fur() written out in plain Hydra: dense mould fur. bass = denser
noise(120, 0.05).thresh(() => 0.75 - a.fft[0] * 0.15, 0.02)
  .mult(noise(1.5, 0.05).thresh(0.1, 0.3))
  .add(src(o0).scrollY(-0.002).modulate(noise(2, 0.1), 0.003).brightness(-0.04))
  .blend(o0, () => melt)
  .out()
