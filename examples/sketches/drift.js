// @about soft slow clouds, a resting scene between parts
// @params scale 3, speed 0.04
noise($scale, $speed).brightness(0.1).color(0.55, 0.56, 0.6)
  .add(noise($scale * 3, $speed * 2).thresh(0.4, 0.5).color(0.06, 0.06, 0.5), 0.6)
  .out()
