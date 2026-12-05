// Hydra 0pent0cl0se live tools. Everything is a command you type and run, and shows in the top of the sound panel.
//   projector()        a second window with the clean image (drag it to the projector, double-click = fullscreen);
//                      Ctrl+Shift+H then shows or hides the code there, the laptop keeps it
//   timer()            start the set clock; the panel shows the next cue from setlist.json (timer(false) hides it)
//   tap()  follow()    tap the tempo, or follow the kicks again (default). Sets Hydra's bpm.
//   quant = 4          code that changes the image waits for the next bar (1 = next beat, 0 = off)
//   pulse(0.1)         a value that jumps on every beat and fades: .modulate(noise(3), pulse(0.1))
//   phase(4)           0 to 1 over 4 beats: .rotate(() => phase(4)() * 6.28)
//   midi()  knob(21, 0, 1)  onNote(36, fn)       MIDI controller knobs and pads
//   snap('drop')  recall('drop')  unsnap('drop') save and bring back the code and the sound settings
//   rec()              record the image to a WebM file (again to stop and save it)
//   res(0.75)  res()   render smaller; res() = full size and the automatic frame-rate guard again
//   limiter(false)     the flash limiter is on by default
;(() => {
  'use strict'

  const F = window.__fungal || {}
  const cm = F.cm
  const report = msg => (F.report ? F.report(msg) : console.warn(msg))
  const canvas = document.getElementById('hydra')
  const root = document.documentElement
  const store = {
    get (k) { try { return JSON.parse(window.localStorage.getItem(k)) } catch (e) { return null } },
    set (k, v) { try { window.localStorage.setItem(k, JSON.stringify(v)) } catch (e) { /* private mode */ } }
  }
  const clock = s => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') }
  const stamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}` }
  const safe = fn => { try { fn() } catch (e) { report(e) } }
  const flags = {}
  const setFlag = (k, text) => { if (text) flags[k] = text; else delete flags[k] }

  let stream = null
  const getStream = () => stream || (stream = canvas.captureStream(60))

  // ---------- panel: clock, next cue, beat, status ----------
  const meterEl = document.getElementById('meter')
  const block = document.createElement('div')
  block.className = 'l-block'
  block.innerHTML = `
    <div class="l-row l-set" hidden><span class="l-k">set</span><span class="l-v" id="l-clock">--:--</span><span class="l-n" id="l-next">timer() starts the clock</span></div>
    <div class="l-do l-set" id="l-do" hidden></div>
    <div class="l-row"><span class="l-k" id="l-fps">-- fps</span><span class="l-flags" id="l-flags"></span><button type="button" id="l-render" aria-pressed="false" title="all four outputs at once, like render(); again: back (F3)">render()</button></div>`
  if (meterEl) meterEl.insertBefore(block, meterEl.firstChild)
  const el = id => document.getElementById(id)
  const dim = document.createElement('div')
  dim.id = 'limiter'
  document.body.appendChild(dim)

  // ---------- render(): all four outputs ----------
  // The render() button and F3 show o0 o1 o2 o3 at once (Hydra's own render()), and go back to the output
  // you were on. Instant, no melt. In the grid, a label shows that output full screen. Typed render() and
  // render(o1) work as always; the button follows them. Hydra's grid: o0 top left, o1 bottom left,
  // o2 top right, o3 bottom right. The labels sit at the inner corners, away from the code and the panel.
  const renderBtn = el('l-render')
  const grid = document.createElement('div')
  grid.id = 'render-grid'
  grid.hidden = true
  grid.innerHTML = [0, 1, 2, 3].map(i => `<button type="button" class="rg-o rg-${i}" data-o="${i}" title="show o${i} full screen">o${i}</button>`).join('')
  document.body.appendChild(grid)
  const outputs = () => [window.o0, window.o1, window.o2, window.o3]
  function renderAll (on) {
    const h = F.hydra
    if (!h || typeof window.render !== 'function') return false
    const all = on === undefined ? !h.isRenderingAll : !!on
    if (all) window.render(); else window.render(h.output || window.o0)
    syncRender()
    return all
  }
  function show (i) { const o = outputs()[i]; if (o) window.render(o); syncRender() }
  const shown = { all: null, cur: -1 }
  function syncRender () {
    const h = F.hydra
    if (!h) return
    const all = !!h.isRenderingAll, cur = outputs().indexOf(h.output)
    if (shown.all === all && shown.cur === cur) return
    shown.all = all; shown.cur = cur
    if (renderBtn) renderBtn.setAttribute('aria-pressed', String(all))
    grid.hidden = !all
    grid.querySelectorAll('.rg-o').forEach(b => b.classList.toggle('rg-cur', Number(b.dataset.o) === cur))
  }
  const keepKeys = b => b.addEventListener('mousedown', e => e.preventDefault())   // the code keeps the keys
  if (renderBtn) { keepKeys(renderBtn); renderBtn.addEventListener('click', () => renderAll()) }
  grid.querySelectorAll('.rg-o').forEach(b => { keepKeys(b); b.addEventListener('click', () => show(Number(b.dataset.o))) })

  // ---------- projector window ----------
  // projector() one window; projector(2) or projector(3): one per projector, side by side, with soft overlaps
  // projector.setup() corners, masks (in the projector windows: S)   projector.look({ brightness: 0.9, gamma: 1.1, red: 0.95 }, 1)
  // projector.overlap(0.15) the share of each window that overlaps the next   projector.reset(1)   projector(false) closes them
  let projs = [], projCode = true, dimLevel = 0, overlap = 0.15
  try { overlap = Number(JSON.parse(window.localStorage.getItem('0pent0cl0se.overlap'))) || 0.15 } catch (e) { /* default */ }
  const alive = () => projs.filter(w => w && !w.closed && w.__proj)
  const projOk = () => alive().length > 0
  function pushCode () { if (cm) for (const w of alive()) w.__proj.setCode(cm.getValue(), projCode) }
  F.projectorReady = win => {
    if (!win || !win.__proj) return
    const i = projs.indexOf(win)
    win.__proj.setLayout({ index: Math.max(0, i), count: projs.length, overlap })
    win.__proj.setStream(getStream())
    win.__proj.setBlack(root.classList.contains('black'), 0)
    win.__proj.setDim(dimLevel)
    if (cm) win.__proj.setCode(cm.getValue(), projCode)
  }
  function projector (open) {
    const n = typeof open === 'number' ? Math.max(1, Math.min(3, Math.round(open))) : null
    const isOpen = projs.some(w => w && !w.closed)
    const want = n ? true : open === undefined ? !isOpen : !!open
    if (!want) { for (const w of projs) if (w && !w.closed) w.close(); projs = []; setFlag('proj'); return false }
    const count = n || Math.max(1, projs.length)
    for (let i = count; i < projs.length; i++) if (projs[i] && !projs[i].closed) projs[i].close()
    projs.length = count
    for (let i = 0; i < count; i++) {
      if (projs[i] && !projs[i].closed) continue
      const w = window.open('projector.html', '0pent0cl0se-projector-' + (i + 1), `popup=yes,width=1280,height=720,left=${80 + i * 60},top=${80 + i * 60}`)
      if (!w) { report('a projector window was blocked: allow pop-ups for this page (icon in the address bar), then run projector() again'); projs.length = i; break }
      projs[i] = w
    }
    for (const w of alive()) F.projectorReady(w)
    setFlag('proj', projs.length > 1 ? projs.length + ' projectors' : 'projector')
    return projs.length
  }
  const each = (which, fn) => { const list = alive(); return (which ? [list[which - 1]].filter(Boolean) : list).map(fn) }
  projector.setup = on => { each(0, w => w.__proj.setup(on)); return 'in each projector window: drag the corners; Shift+click masks; S when done' }
  projector.look = (o = {}, which) => each(which, w => w.__proj.setLook(o))
  projector.reset = which => { each(which, w => w.__proj.reset()); return 'reset' }
  projector.overlap = x => {
    overlap = Math.max(0, Math.min(0.5, Number(x) || 0))
    try { window.localStorage.setItem('0pent0cl0se.overlap', JSON.stringify(overlap)) } catch (e) { /* private mode */ }
    for (const w of alive()) F.projectorReady(w)
    return overlap
  }
  if (cm) {
    let t = 0
    cm.on('changes', () => { clearTimeout(t); t = setTimeout(pushCode, 120) })
  }
  F.onBlackout = (on, s) => { for (const w of alive()) w.__proj.setBlack(on, s) }
  setInterval(() => { if (projs.length && projs.every(w => !w || w.closed)) { projs = []; setFlag('proj') } }, 1000)

  // ---------- set clock and setlist ----------
  let cues = [], t0 = null
  const parseAt = s => {
    if (typeof s === 'number') return s * 60
    const m = /^(\d+):(\d{1,2})$/.exec(String(s).trim())
    return m ? Number(m[1]) * 60 + Number(m[2]) : NaN
  }
  async function loadSetlist () {
    try {
      const list = await fetch('setlist.json', { cache: 'no-store' }).then(r => (r.ok ? r.json() : []))
      cues = (Array.isArray(list) ? list : [])
        .map(c => ({ t: parseAt(c.at), do: c.do || '' }))
        .filter(c => isFinite(c.t)).sort((x, y) => x.t - y.t)
    } catch (e) { report('setlist.json: ' + (e.message || e)) }
  }
  function timer (on = true) {
    document.querySelectorAll('.l-set').forEach(n => { n.hidden = on === false })
    if (on === false) { t0 = null; return false }
    t0 = performance.now()
    loadSetlist()
    return true
  }

  // ---------- keep the screen awake ----------
  let lock = null
  async function wake () {
    if (!('wakeLock' in navigator)) { setFlag('awake', 'no keep-awake: set Windows sleep to never'); return }
    if (lock && !lock.released) return
    try {
      lock = await navigator.wakeLock.request('screen')
      setFlag('awake')
      lock.addEventListener('release', () => { if (document.visibilityState === 'visible') setFlag('awake', 'screen may sleep') })
    } catch (e) { setFlag('awake', 'keep-awake refused: set Windows sleep to never') }
  }
  const firstGesture = () => { wake(); window.removeEventListener('pointerdown', firstGesture, true); window.removeEventListener('keydown', firstGesture, true) }
  window.addEventListener('pointerdown', firstGesture, true)
  window.addEventListener('keydown', firstGesture, true)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && lock) wake() })

  // ---------- frame rate and resolution ----------
  let frames = 0, fps = 0, lastSec = performance.now(), slow = 0, autoRes = true
  F.resScale = 1
  function res (k) {
    if (k === undefined) { autoRes = true; F.resScale = 1 } else { autoRes = false; F.resScale = Math.max(0.25, Math.min(1, Number(k) || 1)) }
    if (F.applyRes) F.applyRes()
    setFlag('res', F.resScale < 1 ? `res ${F.resScale}` : '')
    return F.resScale
  }

  // ---------- flash limiter ----------
  // the average brightness of the image, measured on a tiny copy; more than 3 flashes in a second
  // (6 big opposite changes) turns on 2 s of smoothing (melt floor) and dimming, here and on the projector
  const probe = document.createElement('canvas')
  probe.width = 24; probe.height = 14
  const pctx = probe.getContext('2d', { willReadFrequently: true })
  let lastL = null, lastDir = 0, changes = [], limitOn = true, limitUntil = 0
  function limiter (on = true) { limitOn = !!on; if (!limitOn) limitUntil = 0; return limitOn }
  function measure (now) {
    let L
    try {
      pctx.drawImage(canvas, 0, 0, probe.width, probe.height)
      const d = pctx.getImageData(0, 0, probe.width, probe.height).data
      let s = 0
      for (let i = 0; i < d.length; i += 4) s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]
      L = s / (d.length / 4) / 255
    } catch (e) { return }
    if (lastL !== null) {
      const dl = L - lastL
      if (Math.abs(dl) > 0.1) {
        const dir = Math.sign(dl)
        if (dir !== lastDir) { changes.push(now); lastDir = dir }
      }
    }
    lastL = L
    changes = changes.filter(t => now - t < 1000)
    if (limitOn && changes.length >= 6) limitUntil = now + 2000
    const active = now < limitUntil
    F.meltFloor = active ? 0.85 : 0
    const want = active ? 0.45 : 0
    if (want !== dimLevel) {
      dimLevel = want
      dim.style.opacity = String(want)
      for (const w of alive()) w.__proj.setDim(want)
    }
    setFlag('limit', active ? 'flash limiter' : '')
  }

  // ---------- beat ----------
  const beat = { bpm: 0, t0: 0, auto: true, taps: [], kicks: [], hits: 0, lastTime: 0, count: 0, flash: 0 }
  const beatMs = () => (beat.bpm ? 60000 / beat.bpm : 0)
  const beatPos = now => (beat.bpm ? (now - beat.t0) / beatMs() : 0)
  function setBpm (b) {
    while (b > 180) b /= 2
    while (b < 70) b *= 2
    beat.bpm = b
    window.bpm = Math.round(b)               // Hydra's bpm: arrays like [1, 2, 3] step with the music
  }
  function tap () {
    const now = performance.now()
    beat.auto = false
    beat.taps = beat.taps.filter(t => now - t < 2500)
    beat.taps.push(now)
    beat.t0 = now
    if (beat.taps.length >= 2) {
      const iv = beat.taps.slice(1).map((t, i) => t - beat.taps[i])
      setBpm(60000 / (iv.reduce((s, x) => s + x, 0) / iv.length))
    }
    return beat.bpm ? Math.round(beat.bpm) : 'tap again'
  }
  function follow () { beat.auto = true; beat.kicks = []; return 'following the kicks' }
  function kickNow (now) {
    if (!beat.auto) return
    beat.kicks.push(now)
    beat.kicks = beat.kicks.filter(t => now - t < 8000).slice(-12)
    const iv = beat.kicks.slice(1).map((t, i) => t - beat.kicks[i]).filter(x => x > 250 && x < 1500)
    if (iv.length >= 4) {
      const sorted = iv.slice().sort((x, y) => x - y)
      setBpm(60000 / sorted[Math.floor(sorted.length / 2)])
      beat.t0 = now                          // the kick is on the beat
    }
  }
  const pulse = (amount = 1, div = 1) => () => {
    if (!beat.bpm) return amount * (window.mic ? mic.kick : 0)
    const p = beatPos(performance.now()) / div
    return amount * Math.exp(-6 * (p - Math.floor(p)))
  }
  const phase = (div = 1) => () => {
    if (!beat.bpm) return 0
    const p = beatPos(performance.now()) / div
    return p - Math.floor(p)
  }
  window.quant = 0
  function quantDelay () {
    const q = Number(window.quant) || 0
    if (q <= 0 || !beat.bpm) return 0
    const pos = beatPos(performance.now())
    const next = Math.ceil(pos / q + 1e-6) * q
    return (next - pos) * beatMs()
  }
  let waitUntil = 0
  const waiting = ms => { waitUntil = performance.now() + ms }

  // ---------- MIDI ----------
  const cc = {}, notes = {}, ccFns = []           // ccFns: listeners for MIDI learn
  const midiState = { access: null, asked: false, name: '', last: '' }
  async function midi () {
    if (!navigator.requestMIDIAccess) { report('this browser has no MIDI'); return false }
    midiState.asked = true
    try {
      const access = await navigator.requestMIDIAccess()
      midiState.access = access
      const hook = () => {
        const list = []
        access.inputs.forEach(inp => { inp.onmidimessage = onMidi; list.push(inp.name) })
        midiState.name = list.length ? list.join(', ') : 'no MIDI device connected'
      }
      hook()
      access.onstatechange = hook
      return midiState.name
    } catch (e) {
      report('MIDI ' + (e && (e.name === 'SecurityError' || e.name === 'NotAllowedError')
        ? 'was not allowed: allow it when the browser asks, then run midi() again' : (e && e.message) || e))
      return false
    }
  }
  function onMidi (ev) {
    const [st, d1, d2] = ev.data
    const type = st & 0xf0
    if (type === 0xb0) { cc[d1] = d2 / 127; midiState.last = `cc${d1} ${(d2 / 127).toFixed(2)}`; for (const fn of ccFns) safe(() => fn(d1, d2 / 127)) }
    else if (type === 0x90 && d2 > 0) { midiState.last = `note ${d1}`; (notes[d1] || []).forEach(fn => safe(fn)) }
  }
  function knob (n, min = 0, max = 1) {
    if (!midiState.asked) midi()
    return () => min + (max - min) * (cc[n] === undefined ? 0 : cc[n])
  }
  function onNote (n, fn) {
    if (!midiState.asked) midi()
    if (typeof fn === 'function') (notes[n] = notes[n] || []).push(fn)
    return n
  }

  // ---------- snapshots ----------
  const SNAP_KEY = '0pent0cl0se.snaps'
  const allSnaps = () => store.get(SNAP_KEY) || {}
  const showSnaps = () => { if (F.cheats && F.cheats.setSnaps) F.cheats.setSnaps(allSnaps()) }
  function snap (name) {
    name = String(name || 'snap ' + stamp())
    const all = allSnaps()
    all[name] = {
      code: cm ? cm.getValue() : '',
      a: { cutoff: a.cutoff, scale: a.scale, smooth: a.smooth, bins: a.fft.length },
      meltTime: window.meltTime, at: Date.now()
    }
    store.set(SNAP_KEY, all)
    showSnaps()
    return name
  }
  function recall (name) {
    const s = allSnaps()[name]
    if (!s) { report(`no snapshot called '${name}': snap('${name}') saves one`); return false }
    if (s.a) { a.setCutoff(s.a.cutoff); a.setScale(s.a.scale); a.setSmooth(s.a.smooth); a.setBins(s.a.bins) }
    if (isFinite(s.meltTime)) window.meltTime = s.meltTime
    if (cm && F.run) {
      cm.setValue(s.code)
      cm.setCursor({ line: 0, ch: 0 })
      F.run(cm.getValue(), 0, { line: 0, ch: 0 })
    }
    return true
  }
  function unsnap (name) {
    const all = allSnaps()
    const had = name in all
    delete all[name]
    store.set(SNAP_KEY, all)
    showSnaps()
    return had
  }

  // ---------- recording ----------
  let recorder = null, recStart = 0
  function rec () {
    if (recorder) { recorder.stop(); return false }
    const type = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
      .find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t))
    if (!type) { report('recording is not supported in this browser'); return false }
    const chunks = []
    const r = new MediaRecorder(getStream(), { mimeType: type, videoBitsPerSecond: 12e6 })
    r.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data) }
    r.onstop = () => {
      const blob = new Blob(chunks, { type: 'video/webm' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `0pent0cl0se-rec-${stamp()}.webm`
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 10000)
      recorder = null
      setFlag('rec')
    }
    r.onerror = e => { report('recording: ' + ((e.error && e.error.message) || 'stopped')); recorder = null; setFlag('rec') }
    r.start(1000)
    recorder = r
    recStart = performance.now()
    return true
  }

  // ---------- every frame ----------
  let tick = 0, lastText = 0, beatIdx = -1
  ;(function loop () {
    requestAnimationFrame(loop)
    const now = performance.now()
    tick++
    try {
      // frame rate, and the automatic guard: under 40 fps for 4 s renders 25% smaller (down to half)
      frames++
      if (now - lastSec >= 1000) {
        fps = Math.round(frames * 1000 / (now - lastSec))
        frames = 0
        lastSec = now
        if (autoRes) {
          slow = fps < 40 ? slow + 1 : 0
          if (slow >= 4 && F.resScale > 0.5) {
            F.resScale = Math.max(0.5, Math.round(F.resScale * 0.75 * 100) / 100)
            if (F.applyRes) F.applyRes()
            setFlag('res', `res ${F.resScale} (frame rate)`)
            slow = 0
          }
        }
      }
      if (tick % 2 === 0) measure(now)
      // kicks from the analysis, then the beat clock
      if (window.mic && mic.hits !== beat.hits) {
        const n = mic.hits - beat.hits
        beat.hits = mic.hits
        if (n > 0 && n < 4) kickNow(now)
      }
      if (beat.bpm) {
        const idx = Math.floor(beatPos(now))
        if (idx !== beatIdx && now - beat.lastTime > beatMs() * 0.5) {
          beatIdx = idx
          beat.lastTime = now
          beat.count++
          beat.flash = 1
        } else if (idx !== beatIdx) beatIdx = idx
      }
      beat.flash *= 0.85
      // text, ten times a second
      if (now - lastText > 100) { lastText = now; drawText(now) }
    } catch (e) { report(e) }
  })()

  function drawText (now) {
    const set = (id, text, cls) => { const n = el(id); if (n && n.textContent !== text) n.textContent = text; if (n && cls !== undefined) n.classList.toggle('l-soon', cls) }
    if (t0 === null) {
      set('l-clock', '--:--'); set('l-next', 'timer() starts the clock', false); set('l-do', '')
    } else {
      const s = (now - t0) / 1000
      set('l-clock', clock(s))
      const next = cues.find(c => c.t > s)
      const cur = cues.slice().reverse().find(c => c.t <= s)
      if (next) {
        set('l-next', `next in ${clock(next.t - s)}`, next.t - s <= 15)
        set('l-do', `${clock(next.t)} ${next.do}`)
      } else {
        set('l-next', cur ? 'last cue' : 'no cues: setlist.json', false)
        set('l-do', cur ? `${clock(cur.t)} ${cur.do}` : '')
      }
    }
    set('l-fps', fps ? `${fps} fps` : '-- fps')
    if (recorder) setFlag('rec', `rec ${clock((now - recStart) / 1000)}`)
    if (midiState.access) setFlag('midi', `midi ${midiState.name}${midiState.last ? ' · ' + midiState.last : ''}`)
    if (now < waitUntil) setFlag('wait', `waits for the ${Number(window.quant) >= 4 ? 'bar' : 'beat'}`); else setFlag('wait')
    if (Number(window.quant) > 0) setFlag('quant', `quant ${window.quant}`); else setFlag('quant')
    set('l-flags', Object.values(flags).join(' · '))
    syncRender()
  }

  F.live = {
    quantDelay, waiting, flag: setFlag, projectorCount: () => alive().length, hasSnap: n => Object.prototype.hasOwnProperty.call(allSnaps(), n),
    toggleProjectorCode () { if (!projOk()) return false; projCode = !projCode; pushCode(); return true },
    renderAll,
    beat, getStream, beatPos, midiState, midi,
    onCC: fn => { if (typeof fn === 'function') ccFns.push(fn) },
    _cc: (n, v) => onMidi({ data: [0xb0, n, Math.round(v * 127)] }),   // tests: a knob turned without hardware
    nextCue () {                                  // { t, scene, do } or null, for the scene strip
      if (t0 === null) return null
      const s = (performance.now() - t0) / 1000
      return cues.find(c => c.t > s) || null
    }
  }
  Object.assign(window, { projector, timer, tap, follow, pulse, phase, midi, knob, onNote, snap, recall, unsnap, rec, res, limiter })
  showSnaps()
})()
