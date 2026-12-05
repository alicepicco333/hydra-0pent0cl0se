// @about fine noise like a dead channel, calm until the high end moves it
// @params grain 600, drift 0.4
noise($grain, 0.6).thresh(0.55, 0.1).color(0.8, 0.81, 0.84)
  .mult(osc(2, 0.01, 0).rotate(0.4).brightness(0.2))
  .modulate(noise(2, 0.1), () => $drift * a.fft[3])
  .out()
