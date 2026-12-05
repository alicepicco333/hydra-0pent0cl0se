// @about slow grey stripes folding over themselves, for openings
// @params speed 0.03, fold 0.25
osc(14, $speed, 0).color(0.85, 0.86, 0.9)
  .modulate(osc(3, 0.02).rotate(1.2), $fold)
  .modulate(noise(1.5, 0.05), 0.15)
  .contrast(1.3)
  .out()
