// @about two shapes circling each other, leaving trails
// @params size 0.18, trail 0.9
shape(40, $size, 0.01).color(0.85, 0.86, 0.9)
  .scrollX(() => Math.sin(time * 0.5) * 0.25).scrollY(() => Math.cos(time * 0.5) * 0.25)
  .add(shape(3, $size * 0.8, 0.01).color(0.1, 0.1, 1).scrollX(() => -Math.sin(time * 0.5) * 0.25).scrollY(() => -Math.cos(time * 0.5) * 0.25))
  .blend(o0, $trail)
  .out()
