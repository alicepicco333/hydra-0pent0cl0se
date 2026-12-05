// Hydra 0pent0cl0se audio: live input or a rehearsal file, band analysis into `mic`, the `a` shim, the meter.
// Everything is inside this function so nothing here collides with globals made by evaluated code.
;(() => {
  'use strict'

  const F = window.__fungal = window.__fungal || {}
  const report = msg => (F.report ? F.report(msg) : console.warn(msg))

  const RAW = { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
  // an input to pick first on the start screen, by part of its name: mic.prefer('Scarlett'); mic.prefer('') forgets it
  const PREFER_KEY = '0pent0cl0se.prefer'
  const INPUT_KEY = '0pent0cl0se.input'
  const AUDIO_EXT = /\.(mp3|wav|ogg|oga|opus|m4a|aac|flac|webm|aif|aiff)$/i

  const storage = {
    get (k) { try { return window.localStorage.getItem(k) } catch (e) { return null } },
    set (k, v) { try { window.localStorage.setItem(k, v) } catch (e) { /* private mode or full: ignore */ } }
  }

  // ---------- mic ----------
  const mic = {
    low: 0, mid: 0, high: 0, air: 0, level: 0,
    kick: 0, hits: 0, hitTime: 0,
    grown: 0, rate: 0.00004,
    kickRatio: 1.3, kickFloor: 0.5,
    source: 'none'
  }
  // methods are non-enumerable so Object.entries(mic) stays a list of values
  const hide = (obj, name, value) => Object.defineProperty(obj, name, { value, enumerable: false, writable: true, configurable: true })
  // `on` keeps an old "if (!window.mic || !window.mic.on)" snippet from replacing this mic
  hide(mic, 'on', true)
  window.mic = mic

  // ---------- audio graph ----------
  let ctx = null, an = null, db = null, hz = 0
  let anA = null, td = null      // 512-sample analyser for Hydra's `a` (see below)
  let node = null, stream = null, fileEl = null, fileUrl = null
  let gen = 0            // bumps on every source change, so a slow getUserMedia cannot win over a newer choice
  let lastWant           // the input used last in this session; mic.useInput() goes back to it

  const bands = { low: [30, 150], mid: [150, 1500], high: [1500, 6000], air: [6000, 14000] }
  const peak = { low: 1e-4, mid: 1e-4, high: 1e-4, air: 1e-4 }
  let avgLow = 0, cool = 0

  function makeCtx (sampleRate) {
    if (ctx && ctx.state !== 'closed') ctx.close().catch(() => {})
    ctx = sampleRate ? new AudioContext({ sampleRate }) : new AudioContext()
    an = ctx.createAnalyser()
    an.fftSize = 2048
    an.smoothingTimeConstant = 0.5
    db = new Float32Array(an.frequencyBinCount)
    hz = ctx.sampleRate / an.fftSize
    anA = ctx.createAnalyser()
    anA.fftSize = 512
    td = new Float32Array(anA.fftSize)
    bbLimits = barkLimits(ctx.sampleRate)
    resume()
    return ctx
  }

  // for app/strudel.js: the waveform, n bars of the spectrum on a musical scale, and the notes heard now
  hide(mic, 'wave', () => { if (!anA || !node) return []; anA.getFloatTimeDomainData(td); return td })
  hide(mic, 'spectrum', (n = 96) => {
    if (!db || !node) return []
    return Array.from({ length: n }, (_, i) => { const hzI = 40 * Math.pow(300, i / (n - 1)), k = Math.min(db.length - 1, hzI / hz), lo = Math.floor(k), v = db[lo] + (db[Math.min(lo + 1, db.length - 1)] - db[lo]) * (k - lo); return Math.max(0, Math.min(1, (v + 92) / 70)) })
  })
  hide(mic, 'notes', () => {
    if (!db || !node) return []
    const out = []
    let top = -120
    for (let k = 2; k < 180; k++) top = Math.max(top, db[k])
    if (top < -78) return []
    for (let k = 2; k < Math.min(180, db.length - 1); k++) {
      if (db[k] < top - 22 || db[k] < db[k - 1] || db[k] <= db[k + 1]) continue              // a peak, not far below the loudest
      const a = db[k - 1], b = db[k], c = db[k + 1], f = (k + 0.5 * (a - c) / ((a - 2 * b + c) || 1)) * hz
      const midi = Math.round(69 + 12 * Math.log2(f / 440))
      if (midi >= 36 && midi <= 96 && !out.some(q => q.midi === midi)) out.push({ midi, v: Math.max(0.15, 1 - (top - b) / 24) })
    }
    return out.sort((x, y) => y.v - x.v).slice(0, 8)
  })

  function ensureCtx () {
    if (!ctx || ctx.state === 'closed') makeCtx()
    else resume()
    return ctx
  }

  // Browsers keep an AudioContext suspended until the page has had a click or key press.
  let gestureArmed = false
  function resume () {
    if (!ctx || ctx.state !== 'suspended') return
    ctx.resume().catch(() => {})
    setTimeout(() => { if (ctx && ctx.state === 'suspended') armGesture('click anywhere or press a key to start the audio') }, 400)
  }
  function armGesture (msg) {
    if (gestureArmed) return
    gestureArmed = true
    report(msg)
    const go = () => {
      gestureArmed = false
      window.removeEventListener('pointerdown', go, true)
      window.removeEventListener('keydown', go, true)
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {})
      if (fileEl && fileEl.paused) fileEl.play().catch(() => {})
      if (F.clearError) F.clearError()
    }
    window.addEventListener('pointerdown', go, true)
    window.addEventListener('keydown', go, true)
  }

  function zero () {
    mic.low = mic.mid = mic.high = mic.air = mic.level = mic.kick = kickRaw = 0
  }
  function resetLevels () {
    for (const k in peak) peak[k] = 1e-4
    avgLow = 0
    cool = 0
  }

  function stopSources () {
    watch.since = watch.next = watch.step = watch.good = 0; watch.label = ''
    if (node) { try { node.disconnect() } catch (e) { /* already gone */ } node = null }
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null }
    if (fileEl) {
      fileEl.pause()
      fileEl.removeAttribute('src')
      try { fileEl.load() } catch (e) { /* nothing to unload */ }
      fileEl = null
    }
    if (fileUrl) { URL.revokeObjectURL(fileUrl); fileUrl = null }
    zero()
  }

  function describe (e) {
    switch (e && e.name) {
      case 'NotAllowedError': return 'microphone access was refused: allow it from the icon in the address bar, then run mic.useInput()'
      case 'NotFoundError': return 'no audio input found'
      case 'NotReadableError': return 'the audio input is busy or unavailable (another program may be using it)'
      case 'OverconstrainedError': return 'that audio input is not available'
      default: return e ? (e.name ? e.name + ': ' : '') + (e.message || String(e)) : 'unknown error'
    }
  }

  // ---------- inputs ----------
  async function listInputs ({ ask = true } = {}) {
    const md = navigator.mediaDevices
    if (!md || !md.enumerateDevices || !md.getUserMedia) {
      throw new Error('audio input is not available on this page (open it from http://127.0.0.1)')
    }
    const inputs = list => list.filter(d => d.kind === 'audioinput')
    let devs = inputs(await md.enumerateDevices())
    // labels only appear after permission: ask once, list while the stream is live, then release it
    if (ask && !devs.some(d => d.label)) {
      const s = await md.getUserMedia({ audio: RAW })
      try { devs = inputs(await md.enumerateDevices()) } finally { s.getTracks().forEach(t => t.stop()) }
    }
    return devs
  }

  const isVirtual = d => !d.deviceId || d.deviceId === 'default' || d.deviceId === 'communications'

  function remembered (devs) {
    let r = null
    try { r = JSON.parse(storage.get(INPUT_KEY) || 'null') } catch (e) { r = null }
    if (!r) return undefined
    if (!r.id && !r.label) return null                      // the default input was chosen on purpose
    return devs.find(d => r.id && d.deviceId === r.id) ||
      devs.find(d => r.label && d.label === r.label) || undefined
  }

  // Start-screen preselection: the input named with mic.prefer(), else the one used last, else the default.
  function preferred (devs) {
    const name = String(storage.get(PREFER_KEY) || '').toLowerCase()
    if (name) {
      const real = devs.filter(d => !isVirtual(d))
      const hit = real.find(d => d.label.toLowerCase().includes(name)) || devs.find(d => d.label.toLowerCase().includes(name))
      if (hit) return hit
    }
    const r = remembered(devs)
    return r || null
  }

  // want: undefined (last used, else preferred), '' (default input), a deviceId, a label fragment, or a RegExp
  function pick (devs, want) {
    if (want === undefined) want = lastWant
    if (want === undefined) return preferred(devs)
    if (want === '' || want === null) return null
    const real = devs.filter(d => !isVirtual(d))
    if (want instanceof RegExp) return real.find(d => want.test(d.label)) || devs.find(d => want.test(d.label)) || false
    const w = String(want)
    return devs.find(d => d.deviceId === w) ||
      real.find(d => d.label.toLowerCase().includes(w.toLowerCase())) || false
  }

  function connectStream (s, track) {
    try {
      node = ctx.createMediaStreamSource(s)
    } catch (e) {
      // Firefox: NotSupportedError when the input runs at another sample rate than the AudioContext
      if (!e || e.name !== 'NotSupportedError') throw e
      const settings = track && track.getSettings ? track.getSettings() : {}
      const rates = [...new Set([settings.sampleRate || 48000, 48000, 44100])].filter(r => r !== ctx.sampleRate)
      let err = e
      for (const rate of rates) {
        makeCtx(rate)
        try { node = ctx.createMediaStreamSource(s); err = null; break } catch (e2) { err = e2 }
      }
      if (err) throw err
    }
    node.connect(an)            // analysed only: the live input is never sent to the speakers
    node.connect(anA)
  }

  async function useInput (want) {
    const my = ++gen
    try { ensureCtx() } catch (e) { report('audio: ' + describe(e)); return }
    stopSources()
    mic.source = 'starting input'
    try {
      const devs = await listInputs()
      if (my !== gen) return
      let dev = pick(devs, want)
      if (dev === false) { report(`audio input "${want}" not found, using the default input`); dev = null }
      let s, fellBack = false
      try {
        s = await navigator.mediaDevices.getUserMedia({ audio: dev ? { ...RAW, deviceId: { exact: dev.deviceId } } : RAW })
      } catch (e) {
        if (!dev || !/OverconstrainedError|NotFoundError|NotReadableError/.test(e.name)) throw e
        report(`${dev.label || 'that input'} is not available (${e.name}), using the default input: run mic.useInput() to try it again`)
        fellBack = true
        s = await navigator.mediaDevices.getUserMedia({ audio: RAW })
      }
      if (my !== gen) { s.getTracks().forEach(t => t.stop()); return }
      const track = s.getAudioTracks()[0]
      connectStream(s, track)
      stream = s
      resetLevels()
      const label = (track && track.label) || (!fellBack && dev && dev.label) || 'default input'
      mic.source = label
      // remember what was asked for, so a fallback to the default does not overwrite the choice
      lastWant = dev ? dev.deviceId : ''
      if (!fellBack) storage.set(INPUT_KEY, JSON.stringify(dev ? { id: dev.deviceId, label: dev.label } : { id: '', label: '' }))
      onLost(s, track, label)
      if (ctx.state === 'suspended') resume()
    } catch (e) {
      if (my !== gen) return
      stopSources()
      mic.source = 'no input'
      report('audio input: ' + describe(e))
    }
  }

  // ---------- keeps the live input alive ----------
  // A live input is never perfectly still: the same samples for 2.5 s, or only zeros, mean the sound has stopped coming.
  // First the analysis is rebuilt on the same input (no permission needed), then the input is opened again, ever more rarely.
  const watch = { since: 0, next: 0, step: 0, last: '', good: 0, busy: false, label: '', poll: 0 }
  function watchInput (now, seen) {
    if (!stream) {
      if (mic.source === 'input lost' && now > watch.poll && !watch.busy) { watch.poll = now + 2000; reconnect() }
      watch.since = 0
      return
    }
    if (document.hidden || watch.busy) { watch.since = 0; return }
    if (seen !== watch.last) {
      watch.last = seen; watch.since = now
      if (watch.label) { mic.source = watch.label; watch.label = '' }
      if (watch.step) { if (!watch.good) watch.good = now; if (now - watch.good > 3000) { watch.step = 0; watch.next = 0 } }
      return
    }
    watch.good = 0
    if (!watch.since) { watch.since = now; return }
    if (now - watch.since < 2500 || now < watch.next) return
    if (!watch.label) { watch.label = mic.source; mic.source = 'no signal, restarting' }
    const step = watch.step++
    watch.next = now + [3000, 5000, 10000, 20000, 30000][Math.min(step, 4)]
    if (step === 0) rebuild(stream); else reopen()
  }
  function rebuild (s) {
    if (node) { try { node.disconnect() } catch (e) { /* already gone */ } node = null }
    try { makeCtx(); connectStream(s, s.getAudioTracks()[0]); resetLevels() } catch (e) { report('audio input: ' + describe(e)) }
  }
  async function reopen () {
    const my = gen, old = stream
    watch.busy = true
    try {
      const was = old && old.getAudioTracks()[0] && old.getAudioTracks()[0].getSettings(), id = lastWant || (was && was.deviceId)
      const s = await navigator.mediaDevices.getUserMedia({ audio: id ? { ...RAW, deviceId: { exact: id } } : RAW })
      if (my !== gen || stream !== old) { s.getTracks().forEach(x => x.stop()); return }
      stream = s
      onLost(s, s.getAudioTracks()[0], watch.label || mic.source)
      rebuild(s)
      if (old) old.getTracks().forEach(x => x.stop())
    } catch (e) { /* tried again later */ } finally { watch.busy = false }
  }
  async function reconnect () {
    const my = gen
    watch.busy = true
    try {
      const devs = await listInputs({ ask: false })
      if (my === gen && mic.source === 'input lost' && (lastWant ? devs.some(d => d.deviceId === lastWant) : devs.length)) await useInput(lastWant)
      if (F.clearError && stream) F.clearError()
    } catch (e) { /* tried again later */ } finally { watch.busy = false }
  }
  function onLost (s, track, label) {
    if (track) track.addEventListener('ended', () => {
      if (stream !== s) return
      stopSources()
      mic.source = 'input lost'
      report(`audio input "${label}" stopped (unplugged?): it reconnects by itself when it is back`)
    })
  }

  function isAudioFile (file) {
    return !!file && ((file.type && file.type.startsWith('audio/')) || AUDIO_EXT.test(file.name || ''))
  }

  function useFile (file) {
    if (!file) return false
    if (!isAudioFile(file)) { report(`${file.name} is not an audio file`); return false }
    return playUrl(null, file.name, { file })
  }
  // a sound from sounds/ (or a dropped file): plays through the speakers and is analysed. loop = false: onEnd at the end
  function playUrl (url, name, { file = null, loop = true, onEnd = null } = {}) {
    ++gen
    try { ensureCtx() } catch (e) { report('audio: ' + describe(e)); return false }
    stopSources()
    const el = new Audio()
    el.loop = loop
    el.preload = 'auto'
    if (file) { fileUrl = URL.createObjectURL(file); el.src = fileUrl } else el.src = url
    fileEl = el
    if (onEnd) el.addEventListener('ended', () => { if (fileEl === el) onEnd() })
    file = file || { name }
    try {
      node = ctx.createMediaElementSource(el)
      node.connect(an)
      node.connect(anA)
      node.connect(ctx.destination)          // audible: the rehearsal file plays through the default output
    } catch (e) {
      stopSources()
      report('audio file: ' + describe(e))
      return false
    }
    resetLevels()
    mic.source = file.name
    el.addEventListener('error', () => {
      if (fileEl !== el) return
      report(`cannot play ${file.name}: ${(el.error && el.error.message) || 'format not supported'}`)
      mic.source = file.name + ' (error)'
    })
    el.play().catch(e => {
      if (fileEl !== el) return
      if (e.name === 'NotAllowedError') armGesture(`click anywhere or press a key to play ${file.name}`)
      else if (e.name !== 'AbortError') report('audio file: ' + describe(e))
    })
    return true
  }

  function stop () {
    ++gen
    stopSources()
    mic.source = 'none'
  }

  // ---------- the computer's own sound ----------
  // Browsers give the sound of the computer only through screen sharing: pick the screen (Windows, Chrome or Edge) or
  // a tab, and tick "share system audio" / "share tab audio". The picture is not used and is stopped at once.
  async function useSystem () {
    const md = navigator.mediaDevices
    if (!md || !md.getDisplayMedia) { report('this browser cannot share the computer\'s sound: use Chrome or Edge'); return false }
    const my = ++gen
    try { ensureCtx() } catch (e) { report('audio: ' + describe(e)); return false }
    let s
    try {
      s = await md.getDisplayMedia({ video: true, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, systemAudio: 'include', selfBrowserSurface: 'exclude' })
    } catch (e) {
      report(e && e.name === 'NotAllowedError' ? 'sharing was cancelled' : 'system sound: ' + describe(e))
      return false
    }
    s.getVideoTracks().forEach(t => t.stop())
    const track = s.getAudioTracks()[0]
    if (!track) { s.getTracks().forEach(t => t.stop()); report('no sound came with it: share again and tick "share system audio" (or "share tab audio")'); return false }
    if (my !== gen) { track.stop(); return false }
    stopSources()
    const only = new MediaStream([track])
    connectStream(only, track)
    stream = only
    resetLevels()
    mic.source = 'system sound'
    onLost(only, track, 'system sound')
    if (ctx.state === 'suspended') resume()
    return true
  }
  hide(mic, 'useSystem', () => useSystem())
  window.systemSound = () => { useSystem(); return 'pick a screen or tab and tick "share audio"' }

  // ---------- playlist: the files in sounds/, one after the other ----------
  //   playlist()                 every sound in sounds/, in order        playlist(['intro', 'long_drone'])  these
  //   playlist.next()  playlist.prev()  playlist.stop()       playlist(list, { shuffle: true, loop: false })
  const PL = { list: [], i: -1, loop: true, shuffle: false }
  const soundFiles = () => ((F.sketches && F.sketches.media && F.sketches.media.sound) || [])
  function plGo (i) {
    if (!PL.list.length) return false
    if (i >= PL.list.length && !PL.loop) { PL.i = -1; stop(); report('playlist: the end'); return false }
    PL.i = ((i % PL.list.length) + PL.list.length) % PL.list.length
    const f = PL.list[PL.i]
    return playUrl(f.file, f.word, { loop: PL.list.length === 1 && PL.loop, onEnd: () => plGo(PL.i + 1) })
  }
  function playlist (list, opts = {}) {
    const all = soundFiles()
    if (!all.length) { report('playlist: no sounds yet; drop .wav or .mp3 files on the page'); return false }
    const pickF = w => all.find(f => f.word === String(w) || f.file === String(w) || f.file === 'sounds/' + w)
    PL.list = list ? Array.from(list).map(w => pickF(w) || (report(`playlist: no sound called ${w}`), null)).filter(Boolean) : all.slice()
    PL.loop = opts.loop !== false
    if (opts.shuffle) for (let i = PL.list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [PL.list[i], PL.list[j]] = [PL.list[j], PL.list[i]] }
    plGo(0)
    return PL.list.map(f => f.word).join(' > ')
  }
  playlist.next = () => plGo(PL.i + 1)
  playlist.prev = () => plGo(PL.i - 1)
  playlist.stop = () => { PL.list = []; PL.i = -1; stop(); return 'stopped' }
  playlist.now = () => (PL.i >= 0 && PL.list[PL.i] ? PL.list[PL.i].word : null)
  window.playlist = playlist
  F.playlist = { play: file => { const f = soundFiles().find(x => x.file === file); PL.list = f ? [f] : []; PL.loop = true; return plGo(0) } }

  hide(mic, 'useInput', want => useInput(want))
  hide(mic, 'useFile', file => useFile(file))
  hide(mic, 'stop', stop)
  hide(mic, 'prefer', name => { storage.set(PREFER_KEY, String(name || '')); return name ? `the start screen picks the input with "${name}" in its name` : 'no preferred input' })

  // ---------- `a`: Hydra's audio object, same analysis as the Hydra editor ----------
  // hydra-synth 1.4 runs Meyda 5 'loudness' on 512-sample buffers: Hann window, FFT magnitudes, 24 Bark bands,
  // each band's sum ^ 0.23. Bins are sums of those bands, smoothed, then fft = max(0, (bin - cutoff) / scale).
  // Rebuilt here on the kit's clean input, so a.fft, a.setBins / setCutoff / setScale / setSmooth, a.show(),
  // a.onBeat and a0()..a3() behave as in the Hydra editor, with the same numbers.
  const N = 512, HALF = N / 2, NBARK = 24
  const hann = new Float32Array(N).map((_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1)))
  const re = new Float32Array(N), im = new Float32Array(N), amp = new Float32Array(HALF)
  const rev = new Uint16Array(N)
  for (let i = 0, bits = Math.log2(N); i < N; i++) {
    let r = 0
    for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b)
    rev[i] = r
  }
  const cosT = new Float32Array(HALF), sinT = new Float32Array(HALF)
  for (let i = 0; i < HALF; i++) { cosT[i] = Math.cos((-2 * Math.PI * i) / N); sinT[i] = Math.sin((-2 * Math.PI * i) / N) }

  function ampSpectrum (x) {                 // windowed radix-2 FFT, magnitudes of the first N/2 bins (as Meyda)
    for (let i = 0; i < N; i++) { re[rev[i]] = x[i] * hann[i]; im[rev[i]] = 0 }
    for (let size = 2; size <= N; size *= 2) {
      const half = size / 2, step = N / size
      for (let s = 0; s < N; s += size) {
        for (let k = 0; k < half; k++) {
          const c = cosT[k * step], si = sinT[k * step], p = s + k, q = p + half
          const tr = c * re[q] - si * im[q], ti = c * im[q] + si * re[q]
          re[q] = re[p] - tr; im[q] = im[p] - ti
          re[p] += tr; im[p] += ti
        }
      }
    }
    for (let i = 0; i < HALF; i++) amp[i] = Math.sqrt(re[i] * re[i] + im[i] * im[i])
  }

  let bbLimits = null                        // Bark band edges for the current sample rate (Meyda's algorithm)
  function barkLimits (rate) {
    const bark = new Float32Array(N)
    for (let i = 0; i < N; i++) {
      const f = (i * rate) / N
      bark[i] = 13 * Math.atan(f / 1315.8) + 3.5 * Math.atan((f / 7518) ** 2)
    }
    const lim = new Int32Array(NBARK + 1)
    let end = bark[HALF - 1] / NBARK, band = 1
    for (let i = 0; i < HALF; i++) {
      while (bark[i] > end) { lim[band++] = i; end = (band * bark[HALF - 1]) / NBARK }
    }
    lim[NBARK] = HALF - 1
    return lim
  }

  const specific = new Float32Array(NBARK)
  function loudness () {
    let total = 0
    for (let b = 0; b < NBARK; b++) {
      let sum = 0
      for (let j = bbLimits[b]; j < bbLimits[b + 1]; j++) sum += amp[j]
      specific[b] = sum ** 0.23
      total += specific[b]
    }
    return total
  }

  // the kit's defaults: 12 bins (Alice's habit); cutoff and scale scaled for 12 bins so a.fft[0] moves like
  // Hydra's 4 bins with cutoff 2 and scale 10. Double-click a panel slider to go back to these.
  const DEFAULTS = { bins: 12, cutoff: 0.7, scale: 4, smooth: 0.4, calm: 0.5 }
  const a = {
    fft: [], bins: [], prevBins: [], settings: [],
    vol: 0, cutoff: DEFAULTS.cutoff, smooth: DEFAULTS.smooth, scale: DEFAULTS.scale, calm: DEFAULTS.calm, max: 15,
    beat: { holdFrames: 20, threshold: 40, _cutoff: 0, decay: 0.98, _framesSinceBeat: 0 },
    onBeat () {},
    setBins (n) {
      n = Math.max(1, Math.min(NBARK, Math.floor(n) || 1))
      a.bins = Array(n).fill(0); a.prevBins = Array(n).fill(0); a.fft = Array(n).fill(0)
      a.settings = Array(n).fill(0).map(() => ({ cutoff: a.cutoff, scale: a.scale, smooth: a.smooth }))
      for (let i = 0; i < n; i++) window['a' + i] = (scale = 1, offset = 0) => () => (a.fft[i] * scale + offset)
      afterSet()
    },
    setCutoff (v) { a.cutoff = +v; a.settings.forEach(s => { s.cutoff = +v }); afterSet() },
    setCalm (v) { a.calm = Math.max(0, Math.min(1, +v || 0)); afterSet() },
    setSmooth (v) { a.smooth = +v; a.settings.forEach(s => { s.smooth = +v }); afterSet() },
    setScale (v) { a.scale = +v; a.settings.forEach(s => { s.scale = +v }); afterSet() },
    setMax (v) { a.max = v },
    // the sound panel is always on: a.show() makes sure, a.hide() leaves it (meter() hides it if you must)
    show () { setMeter(true) },
    hide () {}
  }

  // the panel's settings are remembered in this browser
  const FFT_KEY = '0pent0cl0se.fft.v2'        // v2: 12-bin defaults (older saved 4-bin settings are not read)
  let ready = false
  let saveTimer = null
  const save = () => { saveTimer = null; storage.set(FFT_KEY, JSON.stringify({ cutoff: a.cutoff, scale: a.scale, smooth: a.smooth, calm: a.calm, bins: a.bins.length })) }
  function afterSet () {
    if (!ready) return
    fitRanges(a.bins.length !== rangeBins)
    syncControls()
    clearTimeout(saveTimer)                  // saved once the slider rests, not on every move of a drag
    saveTimer = setTimeout(save, 300)
  }
  window.addEventListener('pagehide', () => { if (saveTimer) { clearTimeout(saveTimer); save() } })
  a.setBins(DEFAULTS.bins)
  try {
    const s = JSON.parse(storage.get(FFT_KEY) || 'null')
    if (s) {
      if (isFinite(s.cutoff)) a.setCutoff(s.cutoff)
      if (isFinite(s.scale) && s.scale > 0) a.setScale(s.scale)
      if (isFinite(s.smooth)) a.setSmooth(s.smooth)
      if (isFinite(s.calm)) a.setCalm(s.calm)
      if (isFinite(s.bins)) a.setBins(s.bins)
    }
  } catch (e) { /* bad saved value: keep Hydra's defaults */ }
  window.a = a

  function detectBeat (level) {              // Hydra's beat detection on total loudness, calls a.onBeat
    const b = a.beat
    if (level > b._cutoff && level > b.threshold) {
      if (typeof a.onBeat === 'function') { try { a.onBeat() } catch (e) { report(e) } }
      b._cutoff = level * 1.2
      b._framesSinceBeat = 0
    } else if (b._framesSinceBeat <= b.holdFrames) {
      b._framesSinceBeat++
    } else {
      b._cutoff = Math.max(b._cutoff * b.decay, b.threshold)
    }
  }

  // calm: how fast the visuals may follow the sound, in seconds whatever the frame rate. 0 = Hydra's own a.fft.
  // It rises in up to half a second and falls in up to two, so a hit swells instead of flashing.
  let kickRaw = 0, calmTime = 0, calmed = []
  function calmDown (raw) {
    const now = performance.now() / 1000, dt = Math.min(0.1, now - calmTime), c = a.calm * a.calm
    calmTime = now
    if (!c) { calmed = raw; return raw }
    const up = 1 - Math.exp(-dt / (0.5 * c)), down = 1 - Math.exp(-dt / (1.8 * c))
    calmed = raw.map((v, i) => { const p = calmed[i] || 0; return p + (v - p) * (v > p ? up : down) })
    return calmed
  }
  function tickA () {
    if (!(anA && node && bbLimits)) {        // no input running: everything rests at 0
      a.vol = 0
      a.bins = a.bins.map(() => 0)
      a.fft = a.bins.map(() => 0)
      calmed = []
      return
    }
    anA.getFloatTimeDomainData(td)
    for (let i = 0; i < td.length; i++) if (!(Math.abs(td[i]) <= 8)) td[i] = 0      // one bad sample must not stay in the averages
    ampSpectrum(td)
    a.vol = loudness()
    detectBeat(a.vol)
    const spacing = Math.floor(NBARK / a.bins.length)
    a.prevBins = a.bins.slice(0)
    a.bins = a.bins.map((_, i) => {
      let s = 0
      for (let j = i * spacing; j < (i + 1) * spacing; j++) s += specific[j]
      return s
    }).map((bin, i) => bin * (1 - a.settings[i].smooth) + (a.prevBins[i] || 0) * a.settings[i].smooth)
    a.fft = calmDown(a.bins.map((bin, i) => Math.max(0, (bin - a.settings[i].cutoff) / a.settings[i].scale)))
    let loud = 0
    for (const b of a.bins) if (b > loud) loud = b
    peakRaw = Math.max(peakRaw * 0.9998, loud)                       // the loudest bin of the last minute or so
    if (ready && peakRaw * 1.1 > rangeMax) fitRanges(false)
    else if (ready && peakRaw * 1.5 < rangeMax && performance.now() > rangeNext) { rangeNext = performance.now() + 4000; fitRanges(false, true) }   // a loud moment has passed: the bars grow back
  }

  // ---------- the useful range of cutoff and scale ----------
  // A bin adds up NBARK / bins bands, so its raw level depends on the bin count. Measured on music
  // (test/fixtures/rehearsal.wav), the loudest bin reaches about 12 with 4 bins, 5.8 with 12 and 3.3 with 24:
  // close to 3.3 * (NBARK / bins) ^ 0.74. The cutoff and scale sliders and the bars span that, plus 10%,
  // and grow if the input gets louder (more gain on the audio interface), so no part of a slider is dead.
  let rangeMax = 0, rangeBins = 0, peakRaw = 0, rangeNext = 0
  const expectMax = () => 3.3 * Math.pow(NBARK / a.bins.length, 0.74)
  function niceCeil (x) {
    const p = 10 ** Math.floor(Math.log10(x))
    for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 7, 8, 10]) if (m * p >= x - 1e-9) return +(m * p).toPrecision(6)
    return 10 * p
  }
  function fitRanges (reset, smaller) {
    if (reset) { peakRaw = 0; rangeBins = a.bins.length }
    const want = niceCeil(Math.max(expectMax() * 1.1, peakRaw * 1.1, a.cutoff * 1.02, a.scale * 1.02, 0.1))
    if (smaller && (want > rangeMax * 0.8 || [controls.cutoff, controls.scale].some(c => c.input && document.activeElement === c.input))) return
    if (!reset && !smaller && want <= rangeMax) return
    rangeMax = want
    const step = rangeMax <= 3 ? 0.01 : rangeMax <= 15 ? 0.05 : 0.1
    for (const [name, lo] of [['cutoff', 0], ['scale', step]]) {
      const el = controls[name] && controls[name].input
      if (!el) continue
      el.min = lo; el.max = rangeMax; el.step = step
      el.value = controls[name].get()
    }
  }
  a.range = () => rangeMax                                           // the top of the cutoff and scale sliders

  // ---------- sound panel: Hydra's bins display, the a.fft values and the controls, always on ----------
  // bars = the bins, blue line = cutoff, grey line = cutoff + scale (a bar at the grey line gives a.fft = 1)
  const root = document.documentElement
  let binsCanvas = document.getElementById('a-bins')
  if (!binsCanvas) { binsCanvas = document.createElement('canvas'); binsCanvas.width = 432; binsCanvas.height = 184 }
  const bctx = binsCanvas.getContext('2d')
  let view = 0, viewPeak = 0
  function drawBins () {
    const w = binsCanvas.width, h = binsCanvas.height - 22, px = binsCanvas.width / 216
    bctx.clearRect(0, 0, w, binsCanvas.height)
    bctx.font = `${9 * px}px "JetBrains Mono", monospace`
    if (!node) {
      bctx.fillStyle = '#9D9EA5'
      bctx.fillText('no input running: press Start', 8 * px, h / 2 + 4 * px)
      return
    }
    // the height follows what matters: the grey line (cutoff + scale, where a.fft reaches 1) or the loudest bar of the
    // last seconds, whichever is higher, plus a little room; it eases so the picture does not jump.
    // The sliders keep their own, wider range.
    let top = 0
    for (let i = 0; i < a.bins.length; i++) top = Math.max(top, a.settings[i].cutoff + a.settings[i].scale)
    const loud = Math.max(...a.bins, 0)
    viewPeak = Math.max(loud, viewPeak * 0.997)                 // a peak lets go over about 5 s
    const want = Math.max(top, viewPeak, 0.05) * 1.15
    view = view ? view + (want - view) * (want > view ? 0.25 : 0.04) : want
    const spacing = w / a.bins.length, k = h / view
    a.bins.forEach((bin, i) => {
      const s = a.settings[i], x = i * spacing
      bctx.fillStyle = a.fft[i] > 0 ? '#D5D6DB' : '#5C5D63'
      bctx.fillRect(x + px, h - bin * k, spacing - 2 * px, bin * k)
      bctx.lineWidth = 2 * px
      bctx.strokeStyle = (window.__fungal && window.__fungal.accent || { css: '#3D3DFF' }).css
      bctx.beginPath(); bctx.moveTo(x, h - k * s.cutoff); bctx.lineTo(x + spacing, h - k * s.cutoff); bctx.stroke()
      bctx.strokeStyle = '#9D9EA5'
      bctx.beginPath(); bctx.moveTo(x, h - k * (s.scale + s.cutoff)); bctx.lineTo(x + spacing, h - k * (s.scale + s.cutoff)); bctx.stroke()
      bctx.fillStyle = '#9D9EA5'
      if (a.bins.length <= 16 || i % 2 === 0) bctx.fillText(String(i), x + 2 * px, binsCanvas.height - 6 * px)
    })
  }

  const kickEl = null                                        // the kick dot is gone; mic.kick still works
  const hitsEl = document.getElementById('m-hits')
  const srcEl = document.getElementById('m-src')
  const valsEl = document.getElementById('f-vals')
  const shown = {}
  let meterOn = true

  // the four controls call the same setters as typed code: a.setCutoff(2) moves the cutoff slider too
  const controls = {
    cutoff: { set: v => a.setCutoff(v), get: () => a.cutoff, fmt: v => String(+v.toFixed(2)), grows: true },
    scale: { set: v => a.setScale(v), get: () => a.scale, fmt: v => String(+v.toFixed(2)), grows: true },
    smooth: { set: v => a.setSmooth(v), get: () => a.smooth, fmt: v => v.toFixed(2) },
    calm: { set: v => a.setCalm(v), get: () => a.calm, fmt: v => v.toFixed(2) },
    bins: { set: v => a.setBins(v), get: () => a.bins.length, fmt: v => String(v) }
  }
  const back = () => setTimeout(() => { if (F.cm) F.cm.focus() }, 0)     // keys go back to the code
  for (const [name, c] of Object.entries(controls)) {
    c.input = document.getElementById('f-' + name)
    c.out = document.getElementById('f-' + name + '-v')      // a text field: type a value, Enter
    if (!c.input) continue
    c.input.addEventListener('input', () => c.set(Number(c.input.value)))
    c.input.addEventListener('change', back)
    c.input.addEventListener('pointerup', back)
    c.input.defaultValue = DEFAULTS[name]                    // the tick on the slider; double-click goes back to it
    if (c.out && c.out.tagName === 'INPUT') {
      c.out.addEventListener('change', () => {
        const typed = c.out.value.trim().replace(',', '.')        // 0,7 works too
        const n = Number(typed)
        // cutoff and scale may go past the end of their slider: the slider grows to fit
        if (typed !== '' && isFinite(n)) c.set(c.grows ? Math.max(Number(c.input.min), n) : Math.max(Number(c.input.min), Math.min(Number(c.input.max), n)))
        syncControls()
      })
      c.out.addEventListener('keydown', e => { if (e.key === 'Enter') { c.out.blur(); back() } })
    }
  }
  function syncControls () {
    for (const c of Object.values(controls)) {
      if (!c.input) continue
      const v = c.get()
      if (document.activeElement !== c.input && Number(c.input.value) !== v) c.input.value = String(v)
      if (!c.out || document.activeElement === c.out) continue
      if (c.out.tagName === 'INPUT') c.out.value = c.fmt(v); else c.out.textContent = c.fmt(v)
    }
  }
  a.defaults = () => { a.setCutoff(DEFAULTS.cutoff); a.setScale(DEFAULTS.scale); a.setSmooth(DEFAULTS.smooth); a.setCalm(DEFAULTS.calm); a.setBins(DEFAULTS.bins); return DEFAULTS }
  ready = true
  fitRanges(true)
  syncControls()

  // the panel's real height drives the layout around it (error line, cheatsheet), whatever is in it
  const meterBox = document.getElementById('meter')
  if (meterBox && window.ResizeObserver) {
    new ResizeObserver(() => {
      const h = Math.ceil(meterBox.getBoundingClientRect().height)
      if (h > 0) root.style.setProperty('--meter-h', h + 'px')
    }).observe(meterBox)
  }

  function setMeter (on) {
    meterOn = on === undefined ? !meterOn : !!on
    root.classList.toggle('meter-off', !meterOn)
    return meterOn
  }
  const clamp01 = v => (v > 0 ? (v < 1 ? v : 1) : 0)   // also turns NaN into 0

  // the blue marks on the sliders: the bass right now on cutoff (put the cutoff in the middle of its swing),
  // and on scale the scale that would make the bass reach 1 right now (where it sits on the kicks is a good scale)
  function drawLive () {
    const cut = controls.cutoff.input, sc = controls.scale.input
    if (!cut || !sc || !cut.setLive) return
    if (!node) { cut.setLive(null); sc.setLive(null); return }
    const bass = a.bins[0] || 0
    cut.setLive(bass)
    sc.setLive(Math.max(bass - a.cutoff, 0))
  }

  function drawMeter () {
    if (!meterOn) return
    drawBins()
    drawLive()
    const vals = a.fft.map(v => v.toFixed(2).replace(/^0\./, '.')).join(' ')
    if (shown.vals !== vals && valsEl) { shown.vals = vals; valsEl.textContent = vals }
    const kv = Math.round(clamp01(mic.kick) * 50) / 50
    if (shown.kick !== kv && kickEl) { shown.kick = kv; kickEl.style.opacity = kv }
    if (shown.hits !== mic.hits && hitsEl) { shown.hits = mic.hits; hitsEl.textContent = mic.hits }
    const src = String(mic.source)
    if (shown.src !== src && srcEl) { shown.src = src; srcEl.textContent = src; srcEl.title = src }
  }

  // ---------- analysis, once per animation frame ----------
  function frame () {
    requestAnimationFrame(frame)        // scheduled first: nothing below can stop the loop
    try {
      const now = performance.now()
      const k60 = Math.min(4, (now - (frame.t || now)) / (1000 / 60)) || 1   // frames at 60 fps: same speed on a 144 Hz screen
      frame.t = now
      if (an && node) {
        an.getFloatFrequencyData(db)
        for (const k in bands) {
          let s = 0, n = 0
          const end = Math.min(Math.ceil(bands[k][1] / hz), db.length)
          for (let i = Math.floor(bands[k][0] / hz); i < end; i++) { s += 10 ** (db[i] / 20); n++ }
          const v = n && isFinite(s) ? s / n : 0
          peak[k] = Math.max(v, peak[k] * 0.9995 ** k60, 1e-4)        // auto-level: adapts to the room in ~30 s
          mic[k] = mic[k] * 0.4 + (v / peak[k]) * 0.6           // 0..1
        }
        mic.level = (mic.low + mic.mid + mic.high) / 3
        avgLow = avgLow * 0.95 + mic.low * 0.05
        if (mic.low > avgLow * mic.kickRatio && mic.low > mic.kickFloor && cool <= 0) {   // kick: sudden jump in the lows
          kickRaw = 1; mic.hits++; mic.hitTime = performance.now() / 1000; cool = 10
        } else { kickRaw *= 0.85 ** k60; cool -= k60 }
        { const c = a.calm, to = kickRaw * (1 - 0.6 * c), e = to > mic.kick ? 0.75 * c : Math.min(0.93, c * 1.3); mic.kick += (to - mic.kick) * (1 - e ** k60) }
        mic.grown = Math.min(1, mic.grown + mic.level * mic.rate * k60)                       // never goes back
      }
      tickA()
      if (anA && node) { let top = 0; for (let i = 0; i < td.length; i += 3) top = Math.max(top, Math.abs(td[i])); watchInput(now, top < 1e-7 || !isFinite(db[5]) && db[5] !== -Infinity ? '' : td[0] + '|' + td[170] + '|' + td[400]) } else watchInput(now, '')
      drawMeter()
    } catch (e) {
      report(e)
    }
  }
  requestAnimationFrame(frame)

  // waveform(): the latest 512 samples of the input, -1 to 1, refreshed every frame (for drawn scopes like wave())
  const waveform = () => (anA && node ? td : null)
  F.audio = { listInputs, preferred, useInput, useFile, useSystem, playUrl, isAudioFile, stop, setMeter, ensureCtx, meterOn: () => meterOn, waveform }
})()
