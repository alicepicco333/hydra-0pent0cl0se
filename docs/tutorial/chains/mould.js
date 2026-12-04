// mould() written out in plain Hydra: footage: a Penicillium colony grows from a spot. bass = it breathes
clip('penicillium').saturate(0).contrast(1.6).brightness(-0.15)
  .scale(() => 1 + a.fft[0] * 0.05)
  .modulate(noise(2, 0.1), () => a.fft[0] * 0.02)
  .blend(o0, () => melt)
  .out()
