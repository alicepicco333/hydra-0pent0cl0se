// hyphae() written out in plain Hydra: footage: hyphae growing under a microscope. bass = they turn blue
clip('hyphae').saturate(0).invert().contrast(3).brightness(-0.25)
  .color(() => 1 - a.fft[0] * 0.8, () => 1 - a.fft[0] * 0.8, 1)
  .blend(o0, () => melt)
  .out()
