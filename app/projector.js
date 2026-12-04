// Hydra 0pent0cl0se projector window (projector.html), driven by the kit window (app/live.js).
// It shows the kit's canvas stream, and fixes the picture for the room:
//   corner pin (keystone), black masks, brightness / contrast / gamma / red green blue, and for 2 or 3 projectors
//   side by side: each window shows its slice of the wall, with soft edges where they overlap (edge blend).
// Setup: press S in this window (or projector.setup() in the kit). Drag the 4 corners; Shift+click adds a mask point,
// Enter closes the mask, Backspace removes the last mask, R resets this projector, S or Esc ends the setup.
// Settings are kept in this browser, one set per projector.
;(() => {
  'use strict'
  const $ = id => document.getElementById(id)
  const v = $('v'), code = $('code'), dim = $('dim'), black = $('black'), hint = $('hint')
  const stage = $('stage'), wall = $('wall'), bl = $('blend-l'), br = $('blend-r'), grid = $('grid'), masks = $('masks'), handles = $('handles')
  const fr = $('fr'), fg = $('fg'), fb = $('fb')
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  const line = l => {
    const i = l.indexOf('//')
    return i < 0 ? `<span>${esc(l) || ' '}</span>` : `<span>${esc(l.slice(0, i))}<i class="c">${esc(l.slice(i))}</i></span>`
  }
  const DEF = () => ({ corners: [[0, 0], [1, 0], [1, 1], [0, 1]], masks: [], brightness: 1, contrast: 1, gamma: 1, red: 1, green: 1, blue: 1 })
  let index = 0, count = 1, overlap = 0.15, setup = false, drawing = []
  let S = DEF()
  const KEY = () => '0pent0cl0se.projector.' + (index + 1)
  const load = () => { try { S = Object.assign(DEF(), JSON.parse(window.localStorage.getItem(KEY())) || {}) } catch (e) { S = DEF() } }
  const save = () => { try { window.localStorage.setItem(KEY(), JSON.stringify(S)) } catch (e) { /* private mode */ } }

  // ---------- corner pin: the CSS matrix that sends the window's corners to S.corners ----------
  function solve (A, b) {                                   // Gaussian elimination, 8x8
    const n = b.length
    for (let i = 0; i < n; i++) {
      let m = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[m][i])) m = r
      ;[A[i], A[m]] = [A[m], A[i]]; [b[i], b[m]] = [b[m], b[i]]
      for (let r = i + 1; r < n; r++) { const f = A[r][i] / A[i][i]; for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]; b[r] -= f * b[i] }
    }
    const x = Array(n).fill(0)
    for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c]; x[i] = s / A[i][i] }
    return x
  }
  function pin () {
    const W = window.innerWidth, H = window.innerHeight
    const from = [[0, 0], [W, 0], [W, H], [0, H]], to = S.corners.map(([x, y]) => [x * W, y * H])
    const A = [], b = []
    for (let i = 0; i < 4; i++) {
      const [x, y] = from[i], [u, w] = to[i]
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u)
      A.push([0, 0, 0, x, y, 1, -w * x, -w * y]); b.push(w)
    }
    const [a, bb, c, d, e, f, g, hh] = solve(A, b)
    stage.style.transform = `matrix3d(${[a, d, 0, g, bb, e, 0, hh, 0, 0, 1, 0, c, f, 0, 1].join(',')})`
    // the handles sit on the corners, in screen space
    ;[...handles.children].forEach((el, i) => { el.style.left = to[i][0] + 'px'; el.style.top = to[i][1] + 'px' })
  }

  // ---------- the wall: this projector's slice, and soft edges where projectors overlap ----------
  function layout () {
    const n = Math.max(1, count), ov = n > 1 ? Math.max(0, Math.min(0.5, overlap)) : 0
    const w = 1 / (n - (n - 1) * ov), start = index * w * (1 - ov)
    wall.style.left = (-start / w * 100) + '%'
    wall.style.width = (100 / w) + '%'
    const ramp = side => {
      // light from each projector adds up: each fades along a smooth curve, corrected for the projector's gamma
      const stops = []
      for (let k = 0; k <= 12; k++) {
        const t = k / 12, s = t * t * (3 - 2 * t), a = 1 - Math.pow(s, 1 / 2.2)
        stops.push(`rgba(0,0,0,${a.toFixed(3)}) ${(t * 100).toFixed(1)}%`)
      }
      return `linear-gradient(to ${side}, ${stops.join(', ')})`
    }
    bl.style.width = br.style.width = (ov * 100) + '%'
    bl.hidden = !(index > 0 && ov > 0); br.hidden = !(index < n - 1 && ov > 0)
    bl.style.background = ramp('right'); br.style.background = ramp('left')
    code.hidden = code.hidden || index > 0
  }

  // ---------- colour ----------
  function look () {
    for (const [el, k] of [[fr, 'red'], [fg, 'green'], [fb, 'blue']]) { el.setAttribute('amplitude', S[k]); el.setAttribute('exponent', 1 / Math.max(0.2, S.gamma)) }
    stage.style.filter = `brightness(${S.brightness}) contrast(${S.contrast}) url(#tone)`
  }

  // ---------- masks: black shapes in screen space ----------
  function drawMasks () {
    const W = window.innerWidth, H = window.innerHeight
    masks.setAttribute('viewBox', `0 0 ${W} ${H}`)
    const poly = (pts, cls) => `<polygon class="${cls}" points="${pts.map(([x, y]) => (x * W).toFixed(1) + ',' + (y * H).toFixed(1)).join(' ')}"/>`
    masks.innerHTML = S.masks.map(m => poly(m, 'm')).join('') + (drawing.length ? poly(drawing, 'd') + drawing.map(([x, y]) => `<circle cx="${x * W}" cy="${y * H}" r="5"/>`).join('') : '')
  }
  function apply () { pin(); layout(); look(); drawMasks() }

  // ---------- setup ----------
  function setSetup (on) {
    setup = on === undefined ? !setup : !!on
    document.documentElement.classList.toggle('setup', setup)
    grid.toggleAttribute('hidden', !setup); handles.hidden = !setup
    if (!setup) { drawing = []; save() }
    hint.textContent = setup ? `projector ${index + 1}: drag the corners · Shift+click: mask point, Enter: close it, Backspace: remove last mask · R: reset · S: done`
      : 'drag this window to the projector, then double-click for fullscreen · S: setup'
    hint.style.opacity = 1
    drawMasks()
  }
  let drag = -1
  handles.addEventListener('pointerdown', e => { const i = [...handles.children].indexOf(e.target); if (i >= 0) { drag = i; e.target.setPointerCapture(e.pointerId); e.preventDefault() } })
  window.addEventListener('pointermove', e => {
    if (drag < 0) return
    S.corners[drag] = [Math.max(-0.5, Math.min(1.5, e.clientX / window.innerWidth)), Math.max(-0.5, Math.min(1.5, e.clientY / window.innerHeight))]
    pin()
  })
  window.addEventListener('pointerup', () => { if (drag >= 0) { drag = -1; save() } })
  window.addEventListener('click', e => {
    if (!setup || !e.shiftKey) return
    drawing.push([e.clientX / window.innerWidth, e.clientY / window.innerHeight]); drawMasks()
  })
  window.addEventListener('keydown', e => {
    const k = e.key.toLowerCase()
    if (k === 's' && !e.ctrlKey && !e.altKey) { setSetup(); return }
    if (!setup) return
    if (e.key === 'Escape') setSetup(false)
    else if (e.key === 'Enter' && drawing.length >= 3) { S.masks.push(drawing); drawing = []; save(); drawMasks() }
    else if (e.key === 'Backspace') { if (drawing.length) drawing.pop(); else S.masks.pop(); save(); drawMasks() }
    else if (k === 'r') { S = DEF(); save(); apply() }
    else if (e.key.startsWith('Arrow') && document.activeElement && handles.contains(document.activeElement)) {
      const i = [...handles.children].indexOf(document.activeElement), d = e.shiftKey ? 0.01 : 0.001
      const [x, y] = S.corners[i]
      S.corners[i] = [x + (e.key === 'ArrowLeft' ? -d : e.key === 'ArrowRight' ? d : 0), y + (e.key === 'ArrowUp' ? -d : e.key === 'ArrowDown' ? d : 0)]
      pin(); save(); e.preventDefault()
    }
  })
  window.addEventListener('resize', apply)

  window.__proj = {
    setStream (stream) { v.srcObject = stream; v.play().catch(() => {}) },
    setCode (text, show) { code.innerHTML = String(text).split('\n').map(line).join('\n'); code.hidden = !show || index > 0 },
    setBlack (on, seconds) { black.style.transitionDuration = (seconds || 0) + 's'; black.style.opacity = on ? 1 : 0 },
    setDim (opacity) { dim.style.opacity = opacity },
    setLayout (o) { index = o.index || 0; count = o.count || 1; if (o.overlap !== undefined) overlap = o.overlap; load(); apply(); document.title = 'Hydra 0pent0cl0se projector ' + (index + 1) },
    setLook (o) { for (const k of ['brightness', 'contrast', 'gamma', 'red', 'green', 'blue']) if (typeof o[k] === 'number' && isFinite(o[k])) S[k] = o[k]; save(); look(); return { ...S } },
    setup: setSetup,
    reset () { S = DEF(); save(); apply() },
    get: () => JSON.parse(JSON.stringify(S))
  }
  document.addEventListener('dblclick', () => {
    if (setup) return
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    else document.documentElement.requestFullscreen().catch(() => {})
  })
  setTimeout(() => { if (!setup) hint.style.opacity = 0 }, 5000)
  document.addEventListener('mousemove', () => { hint.style.opacity = 1; clearTimeout(window.__h); window.__h = setTimeout(() => { if (!setup) hint.style.opacity = 0 }, 2500) })
  load(); apply()
  if (window.opener && window.opener.__fungal && window.opener.__fungal.projectorReady) window.opener.__fungal.projectorReady(window)
})()
