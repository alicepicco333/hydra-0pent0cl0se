// @about a turning grid of thin lines that breathes with the bass
// @params cells 8, turn 0.04
shape(4, 0.92, 0.002).invert().repeat($cells, $cells * 0.56)
  .rotate(0, $turn)
  .scale(() => 1 + a.fft[0] * 0.15)
  .color(0.83, 0.84, 0.86)
  .out()
