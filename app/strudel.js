// Hydra 0pent0cl0se: the pictures Strudel draws, fed by the notes heard in your sound.
//   inside the code, under the line:  osc(10)._punchcard().out()   also _pianoroll _wordfall _pitchwheel _spiral _scope _spectrum
//   on the whole screen:              punchcard().out()            also pianoroll wordfall pitchwheel scope spectrum
// Strudel knows its notes from the pattern; here they are guessed from the spectrum (mic.notes(), app/audio.js).
;(() => {
  'use strict'
  const F = window.__fungal || {}
  const K = F.diagramKit, cm = F.cm
  if (!K || !cm) { console.warn('strudel.js needs diagrams.js'); return }
  const { diagram, add, p01 } = K
  const GREY = '#D5D6DB', MID = '#6d6e76', HAIR = '#2b2c32', TAU = Math.PI * 2
  const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
  const LO = 36, HI = 96, KEEP = 8

  // the last seconds as notes with a start and an end
  let notes = [], lastT = 0
  function listen () {
    const now = performance.now() / 1000
    if (now - lastT < 1 / 40) return now
    lastT = now
    const kick = window.mic && now - mic.hitTime < 0.06
    for (const n of (window.mic && mic.notes ? mic.notes() : [])) {
      const open = notes.find(q => q.midi === n.midi && now - q.end < 0.09)
      if (open) { open.end = now; open.v = Math.max(open.v * 0.97, n.v) } else notes.push({ midi: n.midi, v: n.v, start: now, end: now, kick })
    }
    notes = notes.filter(n => now - n.end < KEEP).slice(-600)
    return now
  }
  const Y = (m, h) => h - (m - LO + 0.5) / (HI - LO) * h

  // each drawing: (g, w, h, now, a, b, react); a = how much time (or size), b = the second parameter
  const DRAW = {
    pianoroll (g, w, h, now, a, b) {
      const span = 2 + a * 6, head = w * (0.5 + b * 0.5), px = head / span, nh = Math.max(3, h / (HI - LO) * 1.6)
      g.strokeStyle = HAIR; g.lineWidth = 1; for (let o = LO; o <= HI; o += 12) { g.beginPath(); g.moveTo(0, Y(o, h)); g.lineTo(w, Y(o, h)); g.stroke() }
      for (const n of notes) { const on = now - n.end < 0.1, x = head - (now - n.start) * px; g.fillStyle = on ? (n.kick ? F.accent.css : GREY) : MID; g.globalAlpha = 0.35 + 0.65 * Math.min(1, n.v); g.fillRect(x, Y(n.midi, h) - nh / 2, Math.max(4, (n.end - n.start) * px), nh) }
      g.globalAlpha = 1; g.strokeStyle = GREY; g.lineWidth = Math.max(1.5, h / 400); g.beginPath(); g.moveTo(head, 0); g.lineTo(head, h); g.stroke()
    },
    punchcard (g, w, h, now, a, b) {
      const span = 2 + a * 6, rows = 12, cols = Math.round(16 + 48 * b), cw = w / cols, rh = h / rows, step = span / cols, at = Math.floor(now / step)
      for (let c = 0; c < cols; c++) {
        const t0 = (at - (cols - 1 - c)) * step
        for (let r = 0; r < rows; r++) {
          const n = notes.find(q => q.midi % 12 === r && q.start < t0 + step && q.end >= t0), x = c * cw, y = h - (r + 1) * rh
          if (n) { g.fillStyle = c === cols - 1 ? GREY : n.kick ? F.accent.css : '#9D9EA5'; g.fillRect(x + cw * 0.1, y + rh * 0.12, cw * 0.8, rh * 0.76) } else { g.fillStyle = HAIR; g.fillRect(x + cw * 0.42, y + rh * 0.42, cw * 0.16, rh * 0.16) }
        }
      }
    },
    wordfall (g, w, h, now, a, b) {
      const span = 2 + a * 6, py = h * 0.88 / span, nw = w / (HI - LO) * (1.2 + b * 2)
      g.textAlign = 'center'; g.font = `${Math.max(9, nw * 0.55)}px 'JetBrains Mono'`
      for (const n of notes) { const on = now - n.end < 0.1, x = (n.midi - LO + 0.5) / (HI - LO) * w, y0 = h * 0.88 - (now - n.end) * py, hh = Math.max(nw * 0.8, (n.end - n.start) * py); g.globalAlpha = 0.3 + 0.7 * Math.min(1, n.v); g.fillStyle = on ? (n.kick ? F.accent.css : GREY) : HAIR; g.fillRect(x - nw / 2, y0 - hh, nw, hh); g.fillStyle = on ? '#000' : GREY; g.fillText(NAMES[n.midi % 12], x, y0 - nw * 0.2) }
      g.globalAlpha = 1; g.textAlign = 'left'; g.fillStyle = GREY; g.fillRect(0, h * 0.88, w, Math.max(1.5, h / 400))
    },
    pitchwheel (g, w, h, now, a, b) {
      const R = h * (0.28 + 0.16 * a), x0 = w / 2, y0 = h / 2; g.lineWidth = Math.max(1, h / 500); g.strokeStyle = MID; g.beginPath(); g.arc(x0, y0, R, 0, TAU); g.stroke()
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${Math.max(8, h * 0.026)}px 'JetBrains Mono'`
      for (let i = 0; i < 12; i++) { const q = TAU * i / 12 - TAU / 4; g.fillStyle = MID; g.beginPath(); g.arc(x0 + R * Math.cos(q), y0 + R * Math.sin(q), h * 0.006, 0, TAU); g.fill(); g.fillText(NAMES[i], x0 + R * 1.1 * Math.cos(q), y0 + R * 1.1 * Math.sin(q)) }
      const on = notes.filter(n => now - n.end < 0.25 + b)
      for (const n of on) { const q = TAU * (n.midi % 12) / 12 - TAU / 4, k = 1 - (now - n.end) / (0.25 + b); g.globalAlpha = Math.max(0.05, k); g.strokeStyle = g.fillStyle = n.kick ? F.accent.css : GREY; g.lineWidth = Math.max(1.5, h / 250 * (1 + n.v)); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + R * Math.cos(q), y0 + R * Math.sin(q)); g.stroke(); g.beginPath(); g.arc(x0 + R * Math.cos(q), y0 + R * Math.sin(q), h * (0.012 + 0.02 * n.v), 0, TAU); g.fill() }
      g.globalAlpha = 1; g.textAlign = 'left'; g.textBaseline = 'alphabetic'
    },
    spiral (g, w, h, now, a, b) {
      const turns = 3 + a * 3, R = h * 0.46, rate = 0.25 + b * 0.5, P = age => { const u = age * rate, r = R * (1 - u / turns); return [w / 2 + r * Math.cos(-u * TAU - TAU / 4), h / 2 + r * Math.sin(-u * TAU - TAU / 4), r] }
      const seg = (t0, t1, c, lw, al) => { g.strokeStyle = c; g.lineWidth = lw; g.globalAlpha = al; g.beginPath(); let first = true; for (let t = t0; ; t = Math.min(t + 0.02 / rate, t1)) { const [x, y, r] = P(t); if (r > 0) { if (first) g.moveTo(x, y); else g.lineTo(x, y); first = false } if (t >= t1) break } g.stroke() }
      seg(0, turns / rate, HAIR, Math.max(1, h / 300), 1)
      for (const n of notes) seg(now - n.end, Math.max(now - n.end + 0.02, now - n.start), now - n.end < 0.1 ? (n.kick ? F.accent.css : GREY) : MID, h / 60 * (0.3 + n.v), 0.8)
      g.globalAlpha = 1
    },
    scope (g, w, h, now, a, b, react) {
      const d = window.mic && mic.wave ? mic.wave() : [], n = d.length, use = Math.max(64, Math.floor(n * (0.2 + 0.5 * a))); let s = 0
      for (let i = 1; i < n - use; i++) if (d[i - 1] < 0 && d[i] >= 0) { s = i; break }            // start on a rising edge, so it stands still
      g.strokeStyle = HAIR; g.lineWidth = 1; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke()
      g.strokeStyle = window.mic && mic.kick > 0.2 ? F.accent.css : GREY; g.lineWidth = Math.max(1.5, h / 300 * (1 + 2 * b)); g.lineJoin = 'round'; g.beginPath()
      for (let i = 0; i < use; i++) { const x = w * i / (use - 1), y = h / 2 - (d[s + i] || 0) * h * (0.4 + 2.4 * react); if (i) g.lineTo(x, y); else g.moveTo(x, y) } g.stroke()
    },
    spectrum (g, w, h, now, a, b, react, S) {
      const N = 96, f = window.mic && mic.spectrum ? mic.spectrum(N) : []; S.h = S.h || []; S.h.push(f); if (S.h.length > 30 + 130 * a) S.h.splice(0, S.h.length - Math.round(30 + 130 * a))
      const L = S.h.length, rw = w / N
      for (let j = 0; j < L; j++) { const y = h * j / L, v = S.h[j]; for (let i = 0; i < N; i++) { const q = Math.min(1, (v[i] || 0) * (0.4 + 1.2 * react)); if (q < 0.06 + b * 0.4) continue; const now1 = j === L - 1; g.fillStyle = q > 0.85 ? F.accent.css : `rgba(213,214,219,${now1 ? 1 : q * 0.9})`; g.fillRect(i * rw, y, rw * 0.86, Math.max(1, h / L * 0.8)) } }
    }
  }

  // ---------- on the whole screen ----------
  const SLOT = { punchcard: 's74', pianoroll: 's75', wordfall: 's76', pitchwheel: 's77', scope: 's78', spectrum: 's79' }
  const names = {}
  for (const name in SLOT) {
    names[name] = diagram(name, SLOT[name], 3, null, (p, d) => {
      const now = listen(); p.background(0)
      const g = p.drawingContext; g.save(); DRAW[name](g, K.W, K.H, now, d.arg(0), d.arg(1), d.arg(2), d.state); g.restore()
    })
  }
  add(names)

  // ---------- inside the code: ._punchcard(a, b, react) draws under its line ----------
  const proto = Object.getPrototypeOf(window.osc())
  for (const name in DRAW) proto['_' + name] = function () { return this }      // the picture does not change
  let inline = []
  const clear = (from, to) => { inline = inline.filter(w => { const n = w.widget.line.lineNo(); if (n === null || (n >= from && n <= to)) { w.widget.clear(); return false } return true }) }
  const before = F.preprocess
  F.preprocess = (code, from) => {
    const lines = code.split('\n')
    clear(from.line, from.line + lines.length - 1)
    lines.forEach((text, k) => {
      const re = /\._(punchcard|pianoroll|wordfall|pitchwheel|spiral|scope|spectrum)\s*\(([^()]*)\)/g; let m
      while ((m = re.exec(text.replace(/\/\/.*$/, '')))) {
        const c = document.createElement('canvas'), tall = m[1] === 'pitchwheel' || m[1] === 'spiral'
        c.className = 'cm-strudel'; c.width = tall ? 400 : 1000; c.height = tall ? 400 : 140; c.style.width = (tall ? 200 : 500) + 'px'; c.style.height = (tall ? 200 : 70) + 'px'
        const nums = m[2].split(',').map(s => (s.trim() === '' || isNaN(s) ? 0.5 : p01(+s)))
        inline.push({ name: m[1], c, a: nums[0] ?? 0.5, b: nums[1] ?? 0.5, r: nums[2] ?? 0.5, S: {}, widget: cm.addLineWidget(from.line + k, c, { coverGutter: false, handleMouseEvents: true }) })
      }
    })
    return before ? before(code, from) : code
  }
  ;(function loop () {
    requestAnimationFrame(loop)
    if (!inline.length) return
    const now = listen()
    for (const w of inline) { if (!w.c.isConnected) continue; const g = w.c.getContext('2d'); g.clearRect(0, 0, w.c.width, w.c.height); g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(0, 0, w.c.width, w.c.height); g.save(); DRAW[w.name](g, w.c.width, w.c.height, now, w.a, w.b, w.r, w.S); g.restore() }
  })()
  const hush = window.hush
  window.hush = () => { clear(0, Infinity); return hush() }
  F.strudel = { inline: () => inline.length, notes: () => notes }
})()
