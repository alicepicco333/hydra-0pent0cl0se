// slime() written out in plain Hydra: footage: slime mould (not a fungus) spreading its veins. bass = it warps
clip('slime').saturate(0).contrast(1.8)
  .modulate(noise(3, 0.1), () => a.fft[0] * 0.03)
  .blend(o0, () => melt)
  .out()
