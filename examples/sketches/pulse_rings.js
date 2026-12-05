// @about rings from the centre, pushed out by the kicks, one ring in electric blue
// @params rings 30, push 0.3
osc($rings, -0.08, 0).kaleid(64).color(0.8, 0.8, 0.84)
  .scale(() => 1 - a.fft[0] * $push)
  .add(osc($rings, -0.08, 0).kaleid(64).thresh(0.92, 0.02).color(0.1, 0.1, 1), 1)
  .out()
