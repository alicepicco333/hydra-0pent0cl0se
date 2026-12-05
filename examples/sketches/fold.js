// @about mirrored ink, slowly unfolding; the mids open it
// @params sides 6, open 0.3
noise(2.5, 0.06).brightness(0.15).contrast(1.6).color(0.84, 0.85, 0.88)
  .kaleid($sides)
  .modulateScale(osc(4, 0.02), () => $open + a.fft[1] * 0.3)
  .out()
