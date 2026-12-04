// fixture scene two: uses P5 the way the set does
window.__sceneTwoRan = (window.__sceneTwoRan || 0) + 1
p5 = new P5()
p5.hide()
p5.background(0)
p5.draw = () => {
  p5.noStroke()
  p5.fill(26, 26, 255)
  p5.circle(p5.width / 2, p5.height / 2, 200 + mic.level * 200)
}
s0.init({ src: p5.canvas })
src(s0).out()
