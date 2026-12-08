// Hydra 0pent0cl0se page: Hydra, the P5 helper, the editor, evaluation, commands, error line, blackout, persistence.
// Everything is inside this function so nothing here collides with globals made by evaluated code.
;(() => {
  'use strict'

  const F = window.__fungal = window.__fungal || {}
  const $ = sel => document.querySelector(sel)
  const root = document.documentElement
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform)

  const CODE_KEY = '0pent0cl0se.code'
  const storage = {
    get (k) { try { return window.localStorage.getItem(k) } catch (e) { return null } },
    set (k, v) { try { window.localStorage.setItem(k, v) } catch (e) { /* private mode or full: ignore */ } }
  }

  // ---------- error line ----------
  const errEl = $('#err')
  let errText = ''

  const isErrorLike = x => !!x && typeof x === 'object' && typeof x.message === 'string' && 'name' in x

  function evalLine (e) {
    if (!e) return 0
    if (typeof e.lineNumber === 'number' && / > eval$/.test(String(e.fileName || ''))) return e.lineNumber   // Firefox
    const stack = String(e.stack || '')
    const m = /> eval:(\d+):\d+/.exec(stack) || /<anonymous>:(\d+):\d+/.exec(stack)
    return m ? Number(m[1]) : 0
  }

  function fmt (x) {
    if (x == null) return String(x)
    if (isErrorLike(x)) return (x.name && x.name !== 'Error' ? x.name + ': ' : '') + x.message
    if (typeof x === 'string') return x
    if (typeof x === 'object') {
      try { const s = JSON.stringify(x); return s && s.length > 160 ? s.slice(0, 160) + '...' : String(s) } catch (e) { return Object.prototype.toString.call(x) }
    }
    return String(x)
  }

  function report (...args) {
    let msg = args.map(fmt).join(' ').replace(/%c/g, '').trim()
    if (!msg) return
    if (msg.length > 600) msg = msg.slice(0, 600) + '...'
    if (msg === errText) return                 // repeated every frame by hydra: write the DOM once
    errText = msg
    errEl.textContent = msg
    errEl.hidden = false
  }
  // name the editor line when the error comes from the code just run
  function reportEval (e, offset, lines) {
    const line = evalLine(e)
    report(fmt(e) + (line > 0 && line <= lines ? `  (line ${offset + line})` : ''))
  }
  function clearError () {
    errText = ''
    errEl.textContent = ''
    errEl.hidden = true
  }
  // click the error line to dismiss it, without taking focus from the editor
  errEl.addEventListener('mousedown', e => { e.preventDefault(); clearError() })

  F.report = report
  F.clearError = clearError

  // forward what hydra-synth and the browser log
  for (const level of ['error', 'warn']) {
    const orig = console[level].bind(console)
    console[level] = (...args) => {
      orig(...args)
      // hydra prefixes errors in uniform functions with 'ERROR'
      try { report(...(args[0] === 'ERROR' && args.length > 1 ? args.slice(1) : args)) } catch (e) { /* never throw from a log */ }
    }
  }
  const origLog = console.log.bind(console)
  console.log = (...args) => {
    origLog(...args)
    // hydra logs errors in update() with console.log(e)
    try { if (args.some(isErrorLike)) report(...args) } catch (e) { /* ignore */ }
  }
  window.addEventListener('error', e => report(e.error || e.message))
  window.addEventListener('unhandledrejection', e => report(e.reason))

  // ---------- hydra ----------
  const canvas = $('#hydra')
  // the screen's real pixels: Windows scaling (125 %, 150 % ...) makes innerWidth smaller than the screen. At most 4K
  const winSize = () => {
    const k = Math.min(window.devicePixelRatio || 1, 2160 / Math.max(1, window.innerHeight), 3840 / Math.max(1, window.innerWidth))
    return [window.innerWidth, window.innerHeight].map(v => Math.max(1, Math.round(v * Math.max(1, k))))
  }
  ;[canvas.width, canvas.height] = winSize()
  const hydra = new window.Hydra({
    canvas,
    detectAudio: false,
    makeGlobal: true,
    enableStreamCapture: false,
    numSources: 80,             // s0..s73 (s28: free; s29..s43: app/diagrams.js; s44..s61: app/tech.js; s62..s73: app/esoteric.js): s1 camera, s2..s7, s12..s16 and s22..s27 the clips (app/fungi.js), s8 s9 own clips,
                                // s10 s11 living sources (app/living.js), s17..s21 drawn sources (app/algo.js), s0 free
    width: canvas.width,
    height: canvas.height
  })
  F.hydra = hydra
  // a framebuffer given its own texture (regl.framebuffer({ color: regl.texture() })) does not free that texture when
  // it is destroyed: this frees both, so a look, an echo or a hidden output given back really gives its memory back
  F.dropFbo = f => {
    if (!f) return
    const colors = (f.color || []).slice()
    try { f.destroy() } catch (e) { /* already gone */ }
    for (const c of colors) { try { if (c && c._texture && c._texture.texture) c.destroy() } catch (e) { /* already gone */ } }
  }

  // shader compile errors: regl's production build does not check them, so ask WebGL directly
  const badFrag = new Map()
  let compileFailed = false
  const gl = hydra.regl && hydra.regl._gl
  if (gl) {
    const sources = new WeakMap()
    const shaderSource = gl.shaderSource.bind(gl)
    const compileShader = gl.compileShader.bind(gl)
    gl.shaderSource = (sh, src) => { sources.set(sh, src); shaderSource(sh, src) }
    gl.compileShader = sh => {
      compileShader(sh)
      if (gl.isContextLost() || gl.getShaderParameter(sh, gl.COMPILE_STATUS)) return
      const log = String(gl.getShaderInfoLog(sh) || '').split('\n').filter(l => /error/i.test(l)).slice(0, 2).join('\n')
      const msg = 'shader did not compile: ' + (log || 'unknown GLSL error')
      const src = sources.get(sh)
      if (src) badFrag.set(src, msg)
      compileFailed = true
      report(msg)
    }
  }
  // A shader that does not compile keeps the output's last good program on screen (Hydra alone goes black).
  // regl caches shaders, so running the same broken code again must report it again.
  const outProto = hydra.o && hydra.o[0] && Object.getPrototypeOf(hydra.o[0])
  if (outProto && typeof outProto.render === 'function') {
    const render = outProto.render
    outProto.render = function (passes) {
      const frag = passes && passes[0] && passes[0].frag
      if (frag && badFrag.has(frag)) { report(badFrag.get(frag)); return }
      const lastGood = this.draw
      compileFailed = false
      render.call(this, passes)
      if (compileFailed) {
        this.draw = lastGood
        if (frag) badFrag.set(frag, errText)
      }
    }
  }

  // F.resScale (app/live.js: res(), the frame-rate guard) renders smaller and lets the browser scale it up
  function applyRes () {
    const [ww, wh] = winSize()
    const k = Math.max(0.25, Math.min(1, Number(F.resScale) || 1))
    const w = Math.max(1, Math.round(ww * k)), h = Math.max(1, Math.round(wh * k))
    if (w === canvas.width && h === canvas.height) return
    const log = console.log
    console.log = () => {}                 // setResolution logs the width twice
    try { hydra.setResolution(w, h) } catch (e) { report(e) } finally { console.log = log }
  }
  F.applyRes = applyRes
  let resizeTimer = 0
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer)
    resizeTimer = setTimeout(applyRes, 120)
  })

  // ---------- P5, as in the Hydra editor ----------
  const P5Lib = window.p5                    // captured now: a scene may reuse the global name p5
  const p5Layer = $('#p5-layer')

  class P5 extends P5Lib {
    constructor ({ width = window.innerWidth, height = window.innerHeight, mode = 'P2D' } = {}) {
      // p5 listens to motion sensors it never needs here, and Firefox logs a deprecation warning for each
      const listen = window.addEventListener
      window.addEventListener = function (type, ...rest) {
        if (type === 'deviceorientation' || type === 'devicemotion') return
        return listen.call(this, type, ...rest)
      }
      try {
        super(p => {
          p.setup = () => {
            p.pixelDensity(1)
            p.createCanvas(width, height, p[mode] || p.P2D)
          }
          p.draw = () => {}
        }, p5Layer)
      } finally {
        window.addEventListener = listen
      }
      // p5 waits for window load before setup; the canvas must exist right after `new P5()`
      if (!this.canvas && this._startListener) {
        window.removeEventListener('load', this._startListener, false)
        this._start()
      }
      this.mode = mode
      const c = this.canvas
      c.style.position = 'absolute'
      c.style.top = '0px'
      c.style.left = '0px'
      // like in the Hydra editor, every sketch keeps drawing until .remove(): scenes guard with `if (!window.myc)`
    }

    hide () { this.canvas.style.visibility = 'hidden'; return this }
    show () { this.canvas.style.visibility = 'visible'; return this }
    // clear() is p5's own: a transparent canvas

    // an error in draw() is shown and skipped, the sketch keeps looping
    redraw (n) {
      try { return super.redraw(n) } catch (e) { report(e) }
    }
  }
  window.P5 = P5

  // ---------- editor ----------
  const DEFAULT_CODE = [
    '// Hydra 0pent0cl0se',
    '// Ctrl+Enter         run line or selection',
    '// Alt+Enter          run block',
    '// Ctrl+Shift+Enter   run all',
    '// Ctrl+Shift+H       hide / show code',
    '// F1 cheatsheet   F2 views (code, code only, panel, clean)   F4 code + bars   blackout(s)  library()',
    '// end a chain with .blend(o0, () => melt) so new code dissolves in over meltTime seconds',
    '// looks, like osc(): gills() net() spores() graph() radar() hyphae() slime() ... all in library()',
    '//   e.g. gills().modulate(hyphae(), 0.1).melt().out()',
    '// slider(value, min, max) anywhere a number goes: a slider appears in the line when you run it',
    '// sound without tuning, 0..1: () => mic.low  mic.mid  mic.high  mic.air  mic.level  mic.kick (1 on a kick)',
    '//   mic.grown: 0 to 1 over the set, never back (mic.grown = 0 restarts)   e.g. gills().scale(() => 1 + mic.kick * 0.2)',
    '',
    'solid(0, 0, 0).out()',
    ''
  ].join('\n')

  const saved = storage.get(CODE_KEY)
  const restored = saved != null && saved.trim() !== ''

  const cm = window.CodeMirror($('#editor'), {
    value: restored ? saved : DEFAULT_CODE,
    mode: 'javascript',
    theme: 'fungal',
    lineWrapping: true,
    lineNumbers: false,
    gutters: [],
    scrollbarStyle: 'null',
    tabSize: 2,
    indentUnit: 2,
    indentWithTabs: false,
    cursorBlinkRate: 0,
    spellcheck: false,
    autocorrect: false,
    autocapitalize: false,
    extraKeys: {
      Tab: c => (c.somethingSelected() ? c.indentSelection('add') : c.execCommand('insertSoftTab')),
      'Shift-Tab': 'indentLess'
    }
  })
  F.cm = cm
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => cm.refresh())

  // selected text drawn as marks, so it shows above each line's dark background
  let selMarks = []
  cm.on('cursorActivity', () => {
    cm.operation(() => {
      selMarks.forEach(m => m.clear())
      selMarks = cm.listSelections()
        .filter(r => !r.empty())
        .map(r => cm.markText(r.from(), r.to(), { className: 'cm-sel' }))
    })
  })

  function flash (from, to) {
    const m = cm.markText(from, to, { className: 'cm-eval' })
    setTimeout(() => m.clear(), 320)
  }

  // ---------- melt: smooth changes ----------
  // Scenes end with .blend(o0, () => melt). Running code that contains .out( sets melt to 1 and eases it to 0 over
  // meltTime seconds, so the old image dissolves into the new one instead of cutting. meltTime = 0: hard cuts.
  // The per-frame keep factor 1 - dt / (T - t) makes the old image fade linearly over T seconds.
  window.melt = 0
  window.meltTime = 3
  let meltStart = -1, meltPrev = performance.now()
  function startMelt () {
    const T = +window.meltTime
    if (!(T > 0)) { window.melt = 0; meltStart = -1; return }
    window.melt = 1
    meltStart = performance.now()
  }
  // F.meltFloor (the flash limiter in app/live.js) keeps melt above a minimum: every .melt() chain then smooths
  // its frames over time, which takes the edge off flashing
  const floor = () => Math.max(0, Math.min(0.95, Number(F.meltFloor) || 0))
  function stopMelt () { window.melt = floor(); meltStart = -1 }
  ;(function meltLoop () {
    requestAnimationFrame(meltLoop)
    const now = performance.now(), dt = Math.min(0.1, (now - meltPrev) / 1000)
    meltPrev = now
    if (meltStart < 0) { window.melt = floor(); return }
    const T = +window.meltTime, t = (now - meltStart) / 1000
    if (!(T > 0) || t >= T) { stopMelt(); return }
    window.melt = Math.max(floor(), Math.min(1, 1 - dt / (T - t)))
  })()

  // ---------- evaluation ----------
  // Indirect eval runs in global scope, so `x = ...` at top level makes a global, as in the Hydra editor.
  // `from` is where the code starts in the editor; app/sliders.js uses it to place inline sliders
  function run (code, lineOffset = 0, from = null) {
    if (F.onRun) { try { F.onRun(code) } catch (e) { /* keeping is optional */ } }
    if (from && F.preprocess) { try { code = F.preprocess(code, from) } catch (e) { report(e) } }
    // quant (app/live.js): code that changes the image waits for the next beat or bar
    const melts = /\.out\s*\(/.test(code)
    const wait = melts && F.live && F.live.quantDelay ? F.live.quantDelay() : 0
    if (wait > 30) {
      if (F.live.waiting) F.live.waiting(wait)
      setTimeout(() => evalNow(code, lineOffset, melts), wait)
      return
    }
    evalNow(code, lineOffset, melts)
  }
  function evalNow (code, lineOffset, melts) {
    const lines = code.split('\n').length
    clearError()
    if (melts) startMelt()
    const ran = ok => { if (F.onRan) { try { F.onRan(code, ok) } catch (e) { /* history is optional */ } } }
    try {
      const r = (0, eval)(code)
      if (r && typeof r.then === 'function') r.then(null, e => report(e))
      ran(true)
    } catch (e) {
      ran(false)
      if (melts) stopMelt()
      // top-level await: run again inside an async function
      if (e instanceof SyntaxError && (/await/i.test(e.message) || /\bawait\b/.test(code))) {
        try {
          const p = (0, eval)('(async () => {\n' + code + '\n})()')
          p.then(null, err => reportEval(err, lineOffset - 1, lines + 1))
        } catch (e2) { reportEval(e2, lineOffset - 1, lines + 1) }
      } else {
        reportEval(e, lineOffset, lines)
      }
    }
  }
  F.run = run

  const lineEnd = l => ({ line: l, ch: cm.getLine(l).length })
  const blank = l => !/\S/.test(cm.getLine(l))

  function runLine () {
    if (cm.somethingSelected()) {
      const ranges = cm.listSelections().filter(r => !r.empty())
      ranges.forEach(r => flash(r.from(), r.to()))
      run(cm.getSelections().filter(Boolean).join('\n'), ranges[0].from().line, ranges.length === 1 ? ranges[0].from() : null)
      return
    }
    const l = cm.getCursor().line
    if (blank(l)) return
    const [a, b] = statement(l)
    flash({ line: a, ch: 0 }, lineEnd(b))
    run(cm.getRange({ line: a, ch: 0 }, lineEnd(b)), a, { line: a, ch: 0 })
  }
  // the lines of the statement the cursor is on: one line, or more when brackets stay open across lines
  // (a 3D look's call written out by Tab); within its block, between blank lines
  function statement (l) {
    let top = l, bot = l
    while (top > 0 && !blank(top - 1)) top--
    while (bot < cm.lastLine() && !blank(bot + 1)) bot++
    const depth = [0]                                        // open brackets at the start of each line of the block
    for (let i = top; i <= bot; i++) {
      let d = depth[i - top], q = ''
      const s = cm.getLine(i)
      for (let j = 0; j < s.length; j++) {
        const c = s[j]
        if (q) { if (c === String.fromCharCode(92)) j++; else if (c === q) q = ''; continue }
        if (c === '/' && s[j + 1] === '/') break
        if (c === '"' || c === "'" || c === '`') q = c
        else if ('([{'.includes(c)) d++
        else if (')]}'.includes(c)) d--
      }
      depth.push(d)
    }
    let a = l, b = l
    while (a > top && depth[a - top] > 0) a--
    while (b < bot && depth[b - top + 1] > 0) b++
    return depth[a - top] === 0 && depth[b - top + 1] <= 0 ? [a, b] : [l, l]
  }

  function runBlock () {
    const l = cm.getCursor().line
    if (blank(l)) return
    let a = l, b = l
    while (a > 0 && !blank(a - 1)) a--
    while (b < cm.lastLine() && !blank(b + 1)) b++
    const from = { line: a, ch: 0 }, to = lineEnd(b)
    flash(from, to)
    run(cm.getRange(from, to), a, from)
  }

  function runAll () {
    const from = { line: cm.firstLine(), ch: 0 }, to = lineEnd(cm.lastLine())
    flash(from, to)
    run(cm.getValue(), 0, from)
  }

  // ---------- commands ----------
  const blackEl = $('#black')
  let isBlack = false
  function blackout (seconds = 2) {
    isBlack = !isBlack
    const s = Math.max(0, Number(seconds) || 0)
    blackEl.style.transitionDuration = s + 's'
    root.classList.toggle('black', isBlack)
    if (F.onBlackout) F.onBlackout(isBlack, s)        // the projector window follows (app/live.js)
  }

  function full () {
    try {
      if (document.fullscreenElement) {
        const p = document.exitFullscreen()
        if (p && p.catch) p.catch(e => report('fullscreen: ' + fmt(e)))
      } else {
        const p = document.documentElement.requestFullscreen({ navigationUI: 'hide' })
        if (p && p.catch) p.catch(e => report('fullscreen: ' + fmt(e)))
      }
    } catch (e) { report('fullscreen: ' + fmt(e)) }
  }

  function meter (on) {
    return F.audio ? F.audio.setMeter(on) : undefined
  }

  const pad = n => String(n).padStart(2, '0')
  function shot () {
    const d = new Date()
    const name = `0pent0cl0se-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.png`
    // hydra hands over the canvas right after it renders the next frame, so no preserveDrawingBuffer is needed
    hydra.getScreenImage(blob => {
      if (!blob) { report('shot: the frame could not be saved'); return }
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = name
      link.style.display = 'none'
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 2000)
    })
    return name
  }

  // help(): open or collapse the cheatsheet (app/cheats.js); help(true) / help(false) to set it
  function help (open) {
    return F.cheats ? F.cheats.toggle(open) : undefined
  }

  // with the projector window open, Ctrl+Shift+H shows or hides the code there; the laptop keeps it
  function toggleCode () {
    if (F.live && F.live.toggleProjectorCode && F.live.toggleProjectorCode()) return
    root.classList.remove('view-clean', 'view-bins')
    root.classList.toggle('code-hidden')
  }

  // views, cycled with F2 or Alt+0, or set with view('code') view('panel') view('clean') view('bins'):
  //   code  = the code and the sound panel;  only = the code alone;  panel = the image and the sound panel;
  //   clean = the image only;  bins = the code and Hydra's bars only: F4 goes there and back
  // The editor keeps the keyboard in every view, so you can still type and run blind.
  const VIEWS = ['code', 'only', 'panel', 'clean']
  let beforeBins = 'code'
  function currentView () {
    if (root.classList.contains('view-bins')) return 'bins'
    if (!root.classList.contains('code-hidden')) return root.classList.contains('view-only') ? 'only' : 'code'
    return root.classList.contains('view-clean') ? 'clean' : 'panel'
  }
  function view (mode) {
    const cur = currentView()
    const next = mode === 'bins' || VIEWS.includes(mode) ? mode
      : VIEWS[(VIEWS.indexOf(cur === 'bins' ? beforeBins : cur) + 1) % VIEWS.length]
    if (next === 'bins' && cur !== 'bins') beforeBins = cur
    root.classList.toggle('code-hidden', next !== 'code' && next !== 'only' && next !== 'bins')
    root.classList.toggle('view-only', next === 'only')
    root.classList.toggle('view-clean', next === 'clean')
    root.classList.toggle('view-bins', next === 'bins')
    cm.focus()
    return next
  }
  const binsView = () => view(currentView() === 'bins' ? beforeBins : 'bins')

  // size(24): code size in px for this screen; size() goes back to the automatic size
  function size (px) {
    if (px === undefined) root.style.removeProperty('--code-size')
    else root.style.setProperty('--code-size', Math.max(10, Math.min(64, +px)) + 'px')
    cm.refresh()
  }

  // library(): 0pent0cl0se-library.pdf in a new tab, every primitive, effect and clip with its picture
  function library () {
    const w = window.open('0pent0cl0se-library.pdf', '_blank')
    if (!w) report('library(): Firefox blocked the new tab; allow pop-ups for this page, then run it again')
    return '0pent0cl0se-library.pdf'
  }

  Object.assign(window, { blackout, full, meter, shot, help, size, view, library })

  // ---------- keys ----------
  // Only these keys; other Ctrl+Shift+letter and Alt+letter combos open Firefox menus and windows.
  const startEl = $('#start')
  function onKey (e) {
    if (e.isComposing) return
    if (F.onKeyFirst && F.onKeyFirst(e)) return            // app/perform.js: the prep editor and scene keys
    // Firefox shows its menu bar on a lone Alt tap; keep the keyboard on the page during a set
    if (e.key === 'Alt') { e.preventDefault(); return }
    const ctrl = isMac ? e.metaKey : e.ctrlKey
    const alt = e.altKey
    const shift = e.shiftKey
    const altGr = (e.getModifierState && e.getModifierState('AltGraph')) || (e.ctrlKey && e.altKey && !isMac)
    const code = e.code

    if (startEl.hidden && document.activeElement === document.body && !ctrl && !alt) cm.focus()

    let act = null
    if (code === 'Enter' || code === 'NumpadEnter' || e.key === 'Enter') {
      if (ctrl && shift && !alt) act = runAll
      else if (ctrl && !shift && !alt) act = runLine
      else if (alt && !ctrl && !shift && !altGr) act = runBlock
    } else if (ctrl && shift && !alt && code === 'KeyH') {
      act = e.repeat ? () => {} : toggleCode
    } else if (code === 'F1' && !ctrl && !alt && !shift) {
      act = e.repeat ? () => {} : () => help()                              // the cheatsheet, instead of Firefox's help
    } else if (code === 'F4' && !ctrl && !alt && !shift) {
      act = e.repeat ? () => {} : binsView                                   // the code and the bars only, and back
    } else if (code === 'F3' && !ctrl && !alt && !shift) {
      act = e.repeat ? () => {} : () => { if (F.live && F.live.renderAll) F.live.renderAll() }   // all four outputs
    } else if ((code === 'F2' && !ctrl && !alt && !shift) || (alt && !altGr && !ctrl && !shift && code === 'Digit0')) {
      act = e.repeat ? () => {} : () => view()       // code -> code only -> panel -> clean
    } else if (ctrl && !shift && !alt && code === 'KeyS') {
      act = saveNow                       // instead of the browser's Save Page dialog
    } else if (e.key === 'Escape' && F.cheats && F.cheats.isOpen()) {
      act = () => help(false)
    }
    if (!act) return
    e.preventDefault()
    e.stopPropagation()
    act()
  }
  window.addEventListener('keydown', onKey, true)
  window.addEventListener('keyup', e => { if (e.key === 'Alt') e.preventDefault() }, true)

  // ---------- persistence ----------
  let dirty = false
  cm.on('changes', () => { dirty = true })
  function saveNow () {
    dirty = false
    storage.set(CODE_KEY, cm.getValue())
  }
  setInterval(() => { if (dirty) saveNow() }, 2000)
  window.addEventListener('pagehide', saveNow)
  window.addEventListener('beforeunload', saveNow)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveNow() })

  // ---------- start screen ----------
  const sel = $('#s-input')
  const statusEl = $('#s-status')
  const goBtn = $('#s-go')
  const silentBtn = $('#s-silent')
  let started = false

  const isVirtual = d => !d.deviceId || d.deviceId === 'default' || d.deviceId === 'communications'

  async function fillInputs (ask) {
    if (!F.audio) return
    if (ask) statusEl.textContent = 'asking for microphone access'
    try {
      const devs = await F.audio.listInputs({ ask })
      const keep = sel.value
      sel.textContent = ''
      sel.add(new Option('default input', ''))
      devs.filter(d => !isVirtual(d)).forEach((d, i) => sel.add(new Option(d.label || `input ${i + 1}`, d.deviceId)))
      const pref = F.audio.preferred(devs)
      const want = ask ? (pref && !isVirtual(pref) ? pref.deviceId : '') : keep
      sel.value = [...sel.options].some(o => o.value === want) ? want : ''
      const chosen = sel.options[sel.selectedIndex]
      const n = sel.options.length - 1
      statusEl.textContent = n === 0 ? 'no named inputs: the default input will be used'
        : pref && chosen.value && chosen.value === pref.deviceId ? `${chosen.text} chosen`
        : `${n} input${n === 1 ? '' : 's'} found`
    } catch (e) {
      statusEl.textContent = e && e.name === 'NotAllowedError'
        ? 'microphone access was refused: drop an audio file, or allow it in the address bar and reload'
        : 'audio input: ' + fmt(e)
    }
    // the computer's own sound, through screen sharing (Chrome, Edge): works even without a microphone
    if (navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia && ![...sel.options].some(o => o.value === '__system')) sel.add(new Option('system sound (share screen audio)', '__system'))
  }

  function begin (startAudio) {
    if (started) return
    started = true
    startEl.hidden = true
    try { startAudio() } catch (e) { report(e) }
    cm.focus()
  }
  goBtn.addEventListener('click', () => begin(() => (sel.value === '__system' ? F.audio.useSystem() : F.audio.useInput(sel.value))))
  silentBtn.addEventListener('click', () => begin(() => {}))
  if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
    navigator.mediaDevices.addEventListener('devicechange', () => { if (!started) fillInputs(false) })
  }

  // ---------- drop an audio file anywhere to rehearse ----------
  let dragDepth = 0
  const hasFiles = e => !!e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')
  const endDrag = () => { dragDepth = 0; root.classList.remove('dragging') }
  window.addEventListener('dragenter', e => {
    if (!hasFiles(e)) return
    e.preventDefault(); e.stopPropagation()
    dragDepth++
    root.classList.add('dragging')
  }, true)
  window.addEventListener('dragover', e => {
    if (!hasFiles(e)) return
    e.preventDefault(); e.stopPropagation()       // also keeps CodeMirror from inserting the file as text
    e.dataTransfer.dropEffect = 'copy'
  }, true)
  window.addEventListener('dragleave', e => {
    if (!hasFiles(e)) return
    dragDepth = Math.max(0, dragDepth - 1)
    if (!dragDepth) root.classList.remove('dragging')
  }, true)
  window.addEventListener('drop', e => {
    if (!hasFiles(e)) return
    e.preventDefault(); e.stopPropagation()
    endDrag()
    const files = Array.from(e.dataTransfer.files || [])
    const file = files.find(f => F.audio.isAudioFile(f))
    if (file && F.audio.useFile(file)) begin(() => {})
    if (F.sketches && F.sketches.add) F.sketches.add(files)
  }, true)

  // ---------- go ----------
  if (!restored) run('solid(0, 0, 0).out()')
  goBtn.focus()
  fillInputs(true)
})()
