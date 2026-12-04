// Hydra 0pent0cl0se for three beamers (docs/three: 0pent0cl0se-three-beamers.pdf).
//   testcard()      a test card in the image, so it reaches the beamers: grid, circle, corner marks, colour patches
//   testcard(3)     three numbered cards side by side, for a venue system that sends each third to a beamer
//   three()         the same layout for your code: o1 left, o2 centre, o3 right, each in its own third
//   three(a, b, c)  any three chains:  three(gills(), hyphae(), graph()).out()
//   blackout(3, 2)  fade only beamer 2 (in three() mode); blackout(3) still fades everything
//   .melt(o1)       melt against its own output: gills().melt(o1).out(o1)
// Each third is drawn squeezed to a third of the width: the venue's system stretches it back to a full beamer,
// so circles stay round there (on the laptop they look narrow, which is right).
;(() => {
  'use strict'

  const F = window.__fungal || (window.__fungal = {})
  const SRC = 's28'                                  // the test card's source (numSources is 80)
  const HAIR = '#4A4B52', GREY = '#D5D6DB', DIM = '#9D9EA5', INK = '#0E0E10', BLUE = '#1A1AFF'

  // ---------- .melt(o1): against its own output ----------
  const proto = Object.getPrototypeOf(osc())
  Object.defineProperty(proto, 'melt', {
    value: function (output) { return this.blend(output || window.o0, () => window.melt) },
    writable: true, configurable: true
  })

  // ---------- per-beamer levels, faded by blackout(seconds, n) ----------
  const level = [1, 1, 1], fade = [null, null, null]
  function lv (i) {
    const f = fade[i]
    if (!f) return level[i]
    const k = f.ms > 0 ? Math.min(1, (performance.now() - f.t0) / f.ms) : 1
    level[i] = f.from + (f.to - f.from) * k
    if (k >= 1) fade[i] = null
    return level[i]
  }
  const kitBlackout = window.blackout
  window.blackout = function (seconds = 2, n) {
    if (n === undefined) return kitBlackout(seconds)
    const i = Math.round(Number(n)) - 1
    if (!(i >= 0 && i < 3)) return 'blackout(seconds, beamer): beamer is 1, 2 or 3'
    const to = level[i] > 0.5 ? 0 : 1
    fade[i] = { from: lv(i), to, t0: performance.now(), ms: Math.max(0, Number(seconds) || 0) * 1000 }
    return to ? `beamer ${n} fades in` : `beamer ${n} fades out`
  }

  // ---------- three(): each chain in its own third, squeezed for the venue's stretch ----------
  // the band of third i, white in it and black elsewhere (from the x coordinate, as Hydra's gradient gives it)
  const band = i => gradient(0).r().thresh(i / 3, 0).diff(gradient(0).r().thresh((i + 1) / 3, 0))
  const place = (chain, i) => chain.scale(1, 1 / 3, 1, i / 2, 0.5).mask(band(i)).color(() => lv(i), () => lv(i), () => lv(i))
  // an output averaged over three pixels side by side: squeezed to a third, every column still counts
  const px = () => 1 / (document.getElementById("hydra") || { width: 1280 }).width
  const soft = o => src(o).add(src(o).scrollX(px), 1).add(src(o).scrollX(() => -px()), 1).color(1 / 3, 1 / 3, 1 / 3)
  function three (left, centre, right) {
    const a = left || soft(window.o1), b = centre || soft(window.o2), c = right || soft(window.o3)
    return place(a, 0).add(place(b, 1)).add(place(c, 2))
  }

  // ---------- the test card ----------
  let canvas = null, ctx = null, mode = null, t0 = performance.now(), timer = null
  function card (x0, w, h, num, total) {
    ctx.save()
    ctx.translate(x0, 0)
    ctx.scale(w / 1920, h / 1080)                      // every card is drawn at 1920 x 1080, squeezed into its third
    ctx.fillStyle = INK; ctx.fillRect(0, 0, 1920, 1080)
    ctx.lineWidth = 1; ctx.strokeStyle = HAIR
    ctx.beginPath()
    for (let i = 1; i < 16; i++) { ctx.moveTo(i * 120 + 0.5, 0); ctx.lineTo(i * 120 + 0.5, 1080) }
    for (let i = 1; i < 9; i++) { ctx.moveTo(0, i * 120 + 0.5); ctx.lineTo(1920, i * 120 + 0.5) }
    ctx.stroke()
    ctx.strokeStyle = DIM; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(960, 0); ctx.lineTo(960, 1080); ctx.moveTo(0, 540); ctx.lineTo(1920, 540); ctx.stroke()
    ctx.strokeStyle = GREY; ctx.lineWidth = 3
    ctx.strokeRect(1.5, 1.5, 1917, 1077)
    ctx.beginPath(); ctx.arc(960, 540, 432, 0, Math.PI * 2); ctx.stroke()          // round on the beamer = right shape
    ctx.strokeStyle = F.accent.css; ctx.lineWidth = 6                                     // corners: where the image ends
    for (const [x, y, dx, dy] of [[0, 0, 1, 1], [1920, 0, -1, 1], [0, 1080, 1, -1], [1920, 1080, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(x + dx * 90, y + dy * 3); ctx.lineTo(x + dx * 3, y + dy * 3); ctx.lineTo(x + dx * 3, y + dy * 90); ctx.stroke()
    }
    // fine lines for focus, top right
    ctx.fillStyle = GREY
    for (let i = 0; i < 24; i++) ctx.fillRect(1500 + i * 8, 150, i % 2 ? 0 : 2, 120)
    for (let i = 0; i < 24; i++) ctx.fillRect(1500 + i * 8 + 220, 150, i % 2 ? 0 : 1, 120)
    // the number and the words
    ctx.textBaseline = 'alphabetic'
    ctx.font = '700 300px "JetBrains Mono", monospace'
    ctx.textAlign = 'center'; ctx.fillStyle = GREY
    ctx.fillText(total > 1 ? String(num) : 'all', 960, 650)
    ctx.textAlign = 'left'; ctx.font = '400 30px "JetBrains Mono", monospace'; ctx.fillStyle = DIM
    ctx.fillText('HYDRA 0PENT0CL0SE TEST CARD', 70, 110)
    ctx.fillText(total > 1 ? `beamer ${num} of ${total}` : 'one image, all beamers', 70, 155)
    ctx.font = '400 24px "JetBrains Mono", monospace'
    ctx.fillText('circle round = right shape · fine lines sharp = in focus · corners visible = whole image', 70, 1000)
    // colours: the kit's blue and greys, then a grey ramp; all must look alike on every beamer
    const sw = [[BLUE, 'blue'], ['#3D3DFF', 'blue hi'], [GREY, 'grey'], [DIM, 'dim'], [HAIR, 'rail'], ['#FFFFFF', 'white']]
    sw.forEach(([c, name], k) => {
      ctx.fillStyle = c; ctx.fillRect(70 + k * 150, 760, 130, 80)
      ctx.fillStyle = DIM; ctx.font = '400 20px "JetBrains Mono", monospace'; ctx.fillText(name, 70 + k * 150, 870)
    })
    for (let k = 0; k <= 10; k++) {
      const g = Math.round(k * 25.5)
      ctx.fillStyle = `rgb(${g},${g},${g})`; ctx.fillRect(1000 + k * 76, 760, 70, 80)
    }
    ctx.fillStyle = DIM; ctx.fillText('0 %', 1000, 870); ctx.fillText('100 %', 1000 + 10 * 76, 870)
    // live: if this stops counting, the beamer shows a frozen image
    const s = (performance.now() - t0) / 1000
    ctx.font = '400 26px "JetBrains Mono", monospace'; ctx.fillStyle = F.accent.css; ctx.textAlign = 'right'
    ctx.fillText(`live ${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, 1850, 1000)
    ctx.restore()
  }
  function draw () {
    if (!ctx) return
    const n = mode === 3 ? 3 : 1, w = canvas.width / n
    for (let k = 0; k < n; k++) card(k * w, w, canvas.height, k + 1, n)
    const s = window[SRC]
    if (s && s.tex) { try { s.tex.subimage(canvas) } catch (e) { /* sizes changed: init below takes over */ } }
  }
  function testcard (n = 1) {
    const want = Number(n) === 3 ? 3 : 1
    if (!canvas) { canvas = document.createElement('canvas'); canvas.width = 1920; canvas.height = 1080; ctx = canvas.getContext('2d') }
    const s = window[SRC]
    if (!s) throw new Error(`testcard() needs ${SRC}: Hydra needs numSources: 80 (app/kit.js)`)
    if (mode !== want) {
      mode = want
      draw()
      s.init({ src: canvas, dynamic: false })          // uploaded twice a second by draw(), not every frame
    }
    if (!timer) timer = setInterval(draw, 500)
    return src(s)
  }
  testcard.off = () => { clearInterval(timer); timer = null; return 'test card stopped' }

  Object.assign(window, { three, testcard })
  F.three = { level: () => level.slice(), three, testcard }
})()
