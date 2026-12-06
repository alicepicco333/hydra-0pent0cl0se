// Hydra 0pent0cl0se: tools for long sets.
//   F10 or prep()                    a second editor; Ctrl+Enter previews on the laptop only, Ctrl+Shift+Enter sends it
//                                    live with a crossfade (fadeTime seconds, 2 by default)
//   cycle(['drop', 'tunnel', 'gills().out()'], 8)   a new scene every 8 beats, crossfading; cycle() stops it
//                                    Ctrl+] next scene, Ctrl+[ the one before (also with cycle(list, 0): only by hand)
//   mutate('drop')                   6 variations of a sketch, on the laptop; keep one and it becomes a new word
//   macro(1)  macro(2, 4, 200)       8 macro knobs (0..1, or min..max) to use anywhere a number goes; right-click one
//                                    to follow a MIDI knob
//   autopilot(true, { after: 90, words: ['drop', 'tunnel'], every: 16 })
//                                    when you stop typing for 90 s, it slowly moves the sketches' parameters and
//                                    crossfades between them; any key gives control back. autopilot(false) turns it off
;(() => {
  'use strict'
  const F = window.__fungal || {}
  if (!F.hydra || !F.cm || !F.libs || !F.libs.Hidden) return
  const cm = F.cm, proto = Object.getPrototypeOf(window.osc()), regl = F.hydra.regl, Hidden = F.libs.Hidden
  const say = t => { if (F.report) F.report(t) }
  const flag = (k, t) => { if (F.live && F.live.flag) F.live.flag(k, t) }
  const KEY = '0pent0cl0se.'
  const store = {
    get (k, d) { try { const v = JSON.parse(window.localStorage.getItem(KEY + k)); return v === null ? d : v } catch (e) { return d } },
    set (k, v) { try { window.localStorage.setItem(KEY + k, JSON.stringify(v)) } catch (e) { /* private mode */ } }
  }
  const h = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n }
  const btn = (label, title, fn, cls) => { const b = h('button', cls || null, label); b.type = 'button'; if (title) b.title = title; b.addEventListener('click', fn); return b }
  const S = () => F.sketches || { list: {}, lines: c => c, codeOf: sk => sk.text }

  // ---------- crossfades ----------
  // Every chain sent to an output is remembered. F.xfade(seconds) arms the next change of o0: instead of a cut, the
  // old chain (still moving) and the new one are drawn in private outputs and blended, then the new one takes over.
  window.fadeTime = 2
  const last = new Map()
  const realOut = proto.out
  let fading = null, armed = null
  proto.out = function (o) {
    const target = o || window.o0
    const old = last.get(target)
    last.set(target, this)
    if (target === window.o0) {
      fading = null
      const a = armed; armed = null
      if (a && performance.now() - a.at < 6000 && old && old !== this && a.secs > 0) {
        try { return startFade(this, old, a.secs) } catch (e) { /* a chain that cannot be drawn twice: just cut */ }
      }
    }
    return realOut.call(this, o)
  }
  function startFade (next, old, secs) {
    const A = new Hidden(next), B = new Hidden(old)
    const t0 = performance.now(), T = secs * 1000
    const k = () => { const t = Math.min(1, (performance.now() - t0) / T); return 1 - t * t * (3 - 2 * t) }
    const me = fading = { next }
    realOut.call(window.src(A).blend(window.src(B), k), window.o0)
    setTimeout(() => { if (fading === me) { fading = null; realOut.call(next, window.o0) } }, T + 60)
  }
  F.xfade = secs => { armed = { secs: secs === undefined ? Number(window.fadeTime) || 0 : secs, at: performance.now() } }
  F.shown = o => last.get(o || window.o0)

  // run code without showing it: every .out() is caught, nothing changes on screen
  function capture (code) {
    const outs = new Map(), out = proto.out, hush = window.hush, render = window.render
    proto.out = function (o) { outs.set(o || window.o0, this) }
    window.hush = () => {}; window.render = () => {}
    try { (0, eval)(S().lines(code)) } finally { proto.out = out; window.hush = hush; window.render = render }
    return outs.get(window.o0) || outs.values().next().value || null
  }

  // ---------- previews on the laptop only ----------
  // A small output of its own, read back a few times a second into a canvas on the page. The projector gets only the
  // Hydra canvas, so it never sees these.
  const O = F.hydra.o[0], Output = Object.getPrototypeOf(O).constructor
  const previews = F.previews = new Set()
  class Preview {
    constructor (canvas, w = 384, hgt = 216) {
      canvas.width = w; canvas.height = hgt
      this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.img = this.ctx.createImageData(w, hgt)
      this.out = new Output({ regl, precision: O.precision, label: 'preview', width: w, height: hgt })
      this.buf = new Uint8Array(w * hgt * 4); this.n = Math.floor(Math.random() * 3)
    }
    show (chain) { this.out.render(chain.glsl()); previews.add(this) }
    stop () { previews.delete(this); this.out.draw = () => {} }
    read () {
      const { width: w, height: hgt } = this.canvas, row = w * 4, d = this.img.data
      try { regl.read({ framebuffer: this.out.getCurrent(), data: this.buf }) } catch (e) {
        if (this.buf instanceof Uint8Array) { this.buf = new Float32Array(w * hgt * 4); this.float = true } return
      }
      for (let y = 0; y < hgt; y++) {
        const src = (hgt - 1 - y) * row, dst = y * row
        if (this.float) for (let i = 0; i < row; i++) d[dst + i] = this.buf[src + i] * 255
        else d.set(this.buf.subarray(src, src + row), dst)
        for (let i = 3; i < row; i += 4) d[dst + i] = 255
      }
      this.ctx.putImageData(this.img, 0, 0)
    }
  }
  const tick = O.tick.bind(O)
  O.tick = props => {
    for (const p of previews) { try { p.out.tick(Object.assign({}, props, { resolution: [p.canvas.width, p.canvas.height] })); if (++p.n % 3 === 0) p.read() } catch (e) { previews.delete(p); console.warn('preview stopped', e) } }
    return tick(props)
  }

  // ---------- thumbnails for the media panel ----------
  // One small preview, shared: each sketch is drawn with its default parameters for a few frames, copied to a picture,
  // and the next one follows. Nothing reaches the outputs; pictures are kept until the file changes.
  const thumbs = new Map(), queue = []
  let thumbView = null, thumbBusy = false
  // a sketch that changes settings or starts sources when it runs gets no picture: drawing it would change the set
  const SIDE = /\b(speed|bpm|fps|meltTime|fadeTime)\s*=[^=]|\binit(Cam|Video|Image|Screen|Stream)\b|\b(setResolution|accent|playlist|cycle|autopilot|systemSound|hush|render|projector)\s*\(|\bmic\./
  F.thumb = (sk, done) => {
    if (!sk.trusted || sk.error || SIDE.test(sk.text)) return ''
    const key = sk.word + ':' + sk.size + ':' + sk.text.length
    if (thumbs.has(key)) return thumbs.get(key)
    if (!queue.some(q => q.key === key)) queue.push({ key, sk, done })
    if (!thumbBusy) nextThumb()
    return null
  }
  function nextThumb () {
    const q = queue.shift()
    if (!q) { thumbBusy = false; if (thumbView) thumbView.stop(); return }
    thumbBusy = true
    if (!thumbView) thumbView = new Preview(document.createElement('canvas'), 128, 72)
    let chain = null
    try { chain = capture(q.sk.text.replace(/\$([A-Za-z_]\w*)/g, (a, n) => String((q.sk.params.find(p => p.name === n) || { def: 0.5 }).def))) } catch (e) { chain = null }
    if (!chain) { thumbs.set(q.key, ''); q.done && q.done(''); return nextThumb() }
    try { thumbView.show(chain) } catch (e) { thumbs.set(q.key, ''); return nextThumb() }
    setTimeout(() => {
      const url = thumbView.canvas.toDataURL('image/jpeg', 0.7)
      thumbs.set(q.key, url); if (q.done) q.done(url)
      nextThumb()
    }, q.sk.wait || 260)                              // 3D models: time to be built first
  }

  // ---------- prep editor ----------
  const prepEl = h('aside'); prepEl.id = 'prep'; prepEl.hidden = true; prepEl.setAttribute('aria-label', 'prep editor, laptop only')
  const prepBar = h('div', 'p-bar'), prepBox = h('div', 'p-ed'), prepCanvas = h('canvas', 'p-view'), prepMsg = h('div', 'p-msg', 'Ctrl+Enter: preview here   Ctrl+Shift+Enter: send live')
  prepBar.append(h('b', null, 'prep'), h('span', 'p-dim', 'laptop only'),
    btn('preview', 'Ctrl+Enter', () => prepPreview()), btn('send live', 'Ctrl+Shift+Enter: runs it with a crossfade and adds it to your code', () => prepSend(), 'p-go'),
    btn('×', 'close (F10)', () => prep(false), 'p-close'))
  prepEl.append(prepBar, prepBox, prepCanvas, prepMsg)
  document.body.append(prepEl)
  const pcm = window.CodeMirror(prepBox, {
    value: store.get('prep', '// prep: try things here; only you see them\nosc(8, 0.05, 0.6).kaleid(5).modulate(noise(2), 0.2).out()'),
    mode: 'javascript', theme: 'fungal', lineWrapping: true, lineNumbers: false, scrollbarStyle: 'null', tabSize: 2, indentUnit: 2,
    cursorBlinkRate: 0, spellcheck: false, autocorrect: false, autocapitalize: false
  })
  let saveT = 0
  pcm.on('changes', () => { clearTimeout(saveT); saveT = setTimeout(() => store.set('prep', pcm.getValue()), 400) })
  const prepView = new Preview(prepCanvas)
  function prepPreview () {
    try {
      const chain = capture(pcm.getValue())
      if (!chain) { prepMsg.textContent = 'nothing to show: end a chain with .out()'; return }
      prepView.show(chain); prepMsg.textContent = 'preview: only on this screen'; prepMsg.classList.remove('p-bad')
    } catch (e) { prepMsg.textContent = String(e && e.message || e); prepMsg.classList.add('p-bad') }
  }
  function prepSend () {
    const code = pcm.getValue().replace(/\s+$/, '')
    if (!code.trim()) return
    const end = cm.lastLine(), endText = cm.getLine(end)
    cm.replaceRange((endText.trim() ? '\n\n' : '\n') + code, { line: end, ch: endText.length })
    const line = cm.lastLine() - code.split('\n').length + 1
    cm.scrollIntoView({ line: cm.lastLine(), ch: 0 })
    F.xfade()
    F.run(code, line, { line, ch: 0 })
    prepMsg.textContent = 'sent live'
  }
  function prep (open) {
    const want = open === undefined ? prepEl.hidden : !!open
    prepEl.hidden = !want
    if (want) { pcm.refresh(); pcm.focus(); prepPreview() } else { prepView.stop(); cm.focus() }
    return want
  }
  window.prep = prep

  // ---------- scenes in turn ----------
  const beatsMs = b => b * 60000 / (Number(window.bpm) > 0 ? Number(window.bpm) : 120)
  function goTo (item, secs) {
    F.xfade(secs)
    if (typeof item === 'function') return item()
    if (item && item.transforms) return item.out()
    const s = String(item)
    if (S().list[s]) return F.run(`play(${JSON.stringify(s)})`)
    if (/^[a-z]\w*$/.test(s) && F.live && F.live.hasSnap && F.live.hasSnap(s)) return window.recall(s)
    return F.run(s)
  }
  let cyc = null
  function cycle (list, beats = 8, secs) {
    cyc = null; flag('cycle')
    if (!list || !list.length) return 'cycle off'
    cyc = { list: Array.from(list), i: -1, beats: Number(beats) || 0, secs, next: Infinity }
    step(1)
    return `${cyc.list.length} scenes` + (cyc.beats ? `, every ${cyc.beats} beats` : ', Ctrl+] for the next')
  }
  function step (d) {
    if (!cyc) return false
    cyc.i = (cyc.i + d + cyc.list.length) % cyc.list.length
    try { goTo(cyc.list[cyc.i], cyc.secs) } catch (e) { say(e) }
    cyc.next = cyc.beats > 0 ? performance.now() + beatsMs(cyc.beats) : Infinity
    flag('cycle', `scene ${cyc.i + 1}/${cyc.list.length}`)
    return cyc.i + 1
  }
  cycle.next = () => step(1)
  cycle.prev = () => step(-1)
  window.cycle = cycle

  // ---------- mutate ----------
  const ADD = [
    r => `.kaleid(${2 + Math.floor(r() * 6)})`, r => `.rotate(${(r() * 2 - 1).toFixed(2)}, ${(r() * 0.1 - 0.05).toFixed(3)})`,
    r => `.modulate(noise(${(1 + r() * 5).toFixed(1)}), ${(0.05 + r() * 0.3).toFixed(2)})`, r => `.pixelate(${20 + Math.floor(r() * 200)}, ${20 + Math.floor(r() * 200)})`,
    r => `.scale(${(0.5 + r() * 1.5).toFixed(2)})`, r => `.modulateScale(osc(${(2 + r() * 10).toFixed(1)}), ${(0.1 + r() * 0.6).toFixed(2)})`,
    () => '.invert()', r => `.contrast(${(1 + r() * 1.5).toFixed(2)})`, r => `.repeat(${1 + Math.floor(r() * 3)}, ${1 + Math.floor(r() * 3)})`,
    r => `.modulateRotate(osc(${(1 + r() * 6).toFixed(1)}), ${(0.1 + r() * 0.5).toFixed(2)})`
  ]
  function variant (text, r) {
    let changed = 0
    let out = text.replace(/^\s*\/\/\s*@word.*\n?/gm, '').replace(/(["'`])(?:\\.|(?!\1)[^\\])*\1|\/\/.*$|(?<![\w$.])\d+\.?\d*(?![\w.])|(?<![\w$.])\.\d+(?![\w.])/gm, m => {
      if (/^["'`/]/.test(m) || r() > 0.55) return m
      const x = Number(m); changed++
      if (x === 0) return r() < 0.3 ? '0.1' : m
      const y = x * Math.pow(2, (r() * 2 - 1) * 1.2)
      return Number.isInteger(x) && x >= 2 ? String(Math.max(1, Math.round(y))) : String(+y.toFixed(3))
    })
    const at = out.lastIndexOf('.out(')
    if (at > 0 && (r() < 0.6 || !changed)) out = out.slice(0, at) + ADD[Math.floor(r() * ADD.length)](r) + out.slice(at)
    return out
  }
  const mutEl = h('aside'); mutEl.id = 'mutate'; mutEl.hidden = true; mutEl.setAttribute('aria-label', 'variations, laptop only')
  document.body.append(mutEl)
  const mutViews = []
  function mutate (word) {
    const list = S().list
    word = String(word || S().word || '')
    const sk = list[word]
    if (!sk) throw new Error(`mutate: no sketch called '${word}'; mutate('name') with a word from F5`)
    if (!sk.trusted) throw new Error(`mutate: ${word} waits for your OK first (F5)`)
    for (const v of mutViews) v.stop()
    mutEl.textContent = ''
    const bar = h('div', 'p-bar'), grid = h('div', 'mu-grid')
    bar.append(h('b', null, 'mutate ' + word), h('span', 'p-dim', 'laptop only: keep one and it becomes a word'),
      btn('again', 'six new variations', () => mutate(word)), btn('×', 'close (Esc)', () => closeMutate(), 'p-close'))
    mutEl.append(bar, grid)
    let seed = (Date.now() % 100000) + 1
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
    for (let i = 0; i < 6; i++) {
      const text = variant(sk.text, rnd)
      const fig = h('figure', 'mu-cell'), c = h('canvas'), cap = h('figcaption')
      if (!mutViews[i]) mutViews[i] = new Preview(c, 320, 180)
      else { mutViews[i].canvas = c; c.width = 320; c.height = 180; mutViews[i].ctx = c.getContext('2d'); mutViews[i].img = mutViews[i].ctx.createImageData(320, 180) }
      const tmp = { ...sk, text }
      try { const chain = capture(S().codeOf(tmp)); if (chain) mutViews[i].show(chain); else cap.append(h('span', 'p-bad', 'draws nothing on o0 ')) } catch (e) { cap.append(h('span', 'p-bad', String(e.message || e).slice(0, 60) + ' ')) }
      cap.append(btn('keep', 'save as a new sketch word', async () => {
        try {
          const r = await F.api.post('/__new', { word: word + '_m', code: `// @about variation of ${word}\n` + text.replace(/^\s*\/\/\s*@about.*\n?/gm, '') })
          say(`${r.word} saved: type ${r.word} to run it`)
          closeMutate()
          if (S().refresh) S().refresh()
        } catch (e) { say(e) }
      }, 'p-go'), btn('try live', 'send it live with a crossfade, without saving', () => { F.xfade(); try { const ch = capture(S().codeOf(tmp)); if (ch) ch.out() } catch (e) { say(e) } }))
      fig.append(c, cap)
      grid.append(fig)
    }
    mutEl.hidden = false
    return 'six variations of ' + word
  }
  function closeMutate () { mutEl.hidden = true; for (const v of mutViews) v.stop(); cm.focus() }
  window.mutate = mutate

  // ---------- MIDI learn and macro knobs ----------
  const learned = store.get('learn', {})      // label -> MIDI cc number
  const binds = new Map()                    // label -> fn(0..1)
  let waiting = null
  const onCC = (n, v) => {
    pilot.touch()
    if (waiting) {
      for (const k of Object.keys(learned)) if (learned[k] === n) delete learned[k]
      learned[waiting] = n; store.set('learn', learned); say(`${waiting} follows MIDI cc${n}`); flag('learn'); waiting = null
    }
    for (const [label, cc] of Object.entries(learned)) if (cc === n && binds.has(label)) { try { binds.get(label)(v) } catch (e) { /* gone */ } }
  }
  if (F.live) {
    if (F.live.onCC) F.live.onCC(onCC)
    F.live.bind = (label, fn) => binds.set(label, fn)
    F.live.learn = (fn, label) => {
      binds.set(label, fn)
      if (F.live.midiState && !F.live.midiState.asked) F.live.midi()
      waiting = label; flag('learn', 'move a MIDI knob for ' + label)
    }
    F.live.learned = () => ({ ...learned })
  }
  const M = store.get('macros', [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5])
  const macEl = h('aside'); macEl.id = 'macros'; macEl.hidden = true; macEl.setAttribute('aria-label', 'macro knobs')
  const macInputs = []
  let macT = 0
  for (let i = 0; i < 8; i++) {
    const l = h('label', null), s = h('input'), lab = 'm' + (i + 1)
    s.type = 'range'; s.min = 0; s.max = 1; s.step = 'any'; s.value = M[i]; s.title = `macro(${i + 1}); right-click: follow a MIDI knob`
    const set = x => { M[i] = Math.max(0, Math.min(1, x)); s.value = M[i]; clearTimeout(macT); macT = setTimeout(() => store.set('macros', M), 400) }
    s.addEventListener('input', () => set(+s.value))
    s.addEventListener('contextmenu', e => { e.preventDefault(); if (F.live && F.live.learn) F.live.learn(set, 'macro ' + (i + 1)) })
    binds.set('macro ' + (i + 1), set)
    l.append(h('span', null, lab), s)
    macEl.append(l); macInputs.push(s)
  }
  document.body.append(macEl)
  function macro (n = 1, min = 0, max = 1) {
    const i = Math.max(1, Math.min(8, Math.round(n))) - 1
    macEl.hidden = false
    return () => min + (max - min) * M[i]
  }
  window.macro = macro
  window.macros = on => { macEl.hidden = on === undefined ? !macEl.hidden : !on; return !macEl.hidden }

  // ---------- autopilot ----------
  const badge = h('div', null, 'autopilot'); badge.id = 'autopilot'; badge.hidden = true; badge.setAttribute('role', 'status')
  document.body.append(badge)
  const pilot = {
    on: false, active: false, after: 90, every: 16, words: null, lastTouch: performance.now(), next: 0, word: null, t0: 0,
    touch () {
      pilot.lastTouch = performance.now()
      if (pilot.active) { pilot.active = false; badge.classList.remove('on'); badge.textContent = 'autopilot waits'; flag('auto', 'autopilot waits'); say('autopilot: back to you') }
    }
  }
  function autopilot (on = true, opts = {}) {
    if (typeof on === 'object' && on) { opts = on; on = true }
    pilot.on = !!on; pilot.active = false
    if (opts.after !== undefined) pilot.after = Math.max(5, Number(opts.after) || 90)
    if (opts.every !== undefined) pilot.every = Math.max(1, Number(opts.every) || 16)
    if (opts.words) pilot.words = Array.from(opts.words).map(String)
    badge.hidden = !pilot.on; badge.classList.remove('on'); badge.textContent = 'autopilot waits'
    flag('auto', pilot.on ? 'autopilot waits' : null)
    pilot.lastTouch = performance.now()
    return pilot.on ? `autopilot takes over after ${pilot.after} s without typing` : 'autopilot off'
  }
  const pilotWords = () => (pilot.words && pilot.words.length ? pilot.words : Object.values(S().list).filter(s => s.trusted && !s.error).map(s => s.word))
  function pilotStep () {
    const words = pilotWords()
    if (!words.length) { say('autopilot needs sketches: add some (F5) or autopilot(true, { words: [...] })'); pilot.on = false; badge.hidden = true; flag('auto'); return }
    const others = words.filter(w => w !== pilot.word)
    pilot.word = (others.length ? others : words)[Math.floor(Math.random() * (others.length || words.length))]
    pilot.t0 = performance.now()
    try { goTo(pilot.word, 6) } catch (e) { say(e) }
    pilot.next = performance.now() + beatsMs(pilot.every)
  }
  // slow movement around each parameter's default: two slow waves, ±35 %
  function drift (now) {
    const V = window.__sk, sk = S().list[pilot.word]
    if (!V || !sk || !V[sk.word]) return
    const t = (now - pilot.t0) / 1000
    sk.params.forEach((p, i) => {
      const w = Math.sin(t * 0.07 * (1 + i * 0.37) + i) * 0.6 + Math.sin(t * 0.023 * (1 + i * 0.21) + i * 2) * 0.4
      V[sk.word].panel[p.name] = p.def === 0 ? 0.2 * (w + 1) / 2 : p.def * (1 + 0.35 * w)
    })
  }
  window.autopilot = autopilot
  window.addEventListener('keydown', () => pilot.touch(), true)
  window.addEventListener('pointerdown', () => pilot.touch(), true)

  // ---------- every frame ----------
  ;(function loop () {
    requestAnimationFrame(loop)
    const now = performance.now()
    if (cyc && now >= cyc.next) step(1)
    if (pilot.on && !pilot.active && now - pilot.lastTouch > pilot.after * 1000) {
      pilot.active = true; badge.classList.add('on'); badge.textContent = 'autopilot: any key takes over'; flag('auto', 'AUTOPILOT'); pilotStep()
    }
    if (pilot.active) { if (now >= pilot.next) pilotStep(); drift(now) }
  })()

  // ---------- keys (before the kit's own: the prep editor has its own Ctrl+Enter) ----------
  F.onKeyFirst = e => {
    const ctrl = e.ctrlKey || e.metaKey
    if (e.code === 'F10' && !ctrl && !e.altKey && !e.shiftKey) { e.preventDefault(); if (!e.repeat) prep(); return true }
    if (pcm.hasFocus() && (e.key === 'Enter' || e.code === 'NumpadEnter') && ctrl && !e.altKey) {
      e.preventDefault(); if (!e.repeat) { if (e.shiftKey) prepSend(); else prepPreview() } return true
    }
    if (pcm.hasFocus() && e.key === 'Escape') { e.preventDefault(); prep(false); return true }
    if (ctrl && !e.altKey && !e.shiftKey && (e.code === 'BracketRight' || e.code === 'BracketLeft') && cyc) { e.preventDefault(); if (!e.repeat) step(e.code === 'BracketRight' ? 1 : -1); return true }
    if (e.key === 'Escape' && !mutEl.hidden) { e.preventDefault(); closeMutate(); return true }
    if (e.key === 'Escape' && waiting) { waiting = null; flag('learn'); return true }
    return false
  }
})()
