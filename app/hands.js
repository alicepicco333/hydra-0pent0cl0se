// Hydra 0pent0cl0se hands: the camera follows your hands and gives numbers to move the visuals.
// MediaPipe hand landmarker (vendor/mediapipe), on this computer: the camera picture never leaves the page.
//   hands()              starts the camera and the tracking (the browser asks for the camera once); hands(false) stops
//   hand.x, hand.y       where the hand is: -1 to 1 (left to right, down to up), 0 in the middle
//   hand.pinch           0 thumb and index apart, 1 touching
//   hand.open            0 fist, 1 flat open hand
//   hand.turn            -1 to 1: the hand tilted left or right
//   hand.near            0 far from the camera, 1 close
//   hand.seen            1 while a hand is there; without a hand the numbers glide back to rest
//   hand.tips            the five fingertips, thumb to little finger: [[x, y], ...] as above
//   hand.left, hand.right   the same for each hand; hand = the one seen first
//   hand.cam             the camera picture, for src(): src(hand.cam).out(o1)  (mirrored, like a mirror)
//   hands.show()         a small camera picture with the points, in a corner of the laptop screen; hands.show(false)
//   hands.camera('USB')  which camera (a part of its name); hands.cameras() lists them
// In any setting, as a function: gills({ size: () => hand.pinch, spin: () => hand.x })
// Snippets: hx hy hp ho ht hn + Tab  ->  () => hand.x  ...  (pinch, open, turn, near)
// It slows down by itself when drawing gets slow, and stops when the page is hidden.
;(() => {
  'use strict'
  const F = window.__fungal || {}
  if (!F.hydra) return
  const regl = F.hydra.regl
  const BASE = 'vendor/mediapipe'
  const KEY = '0pent0cl0se.hands'
  const report = m => { if (F.report) F.report(m) }
  const say = m => { if (F.live && F.live.flag) F.live.flag('hands', m) }

  // ---------- the numbers ----------
  const REST = { x: 0, y: 0, pinch: 0, open: 0, turn: 0, near: 0, seen: 0 }
  const blank = () => ({ ...REST, tips: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]], points: null })
  const hand = Object.assign(blank(), { left: blank(), right: blank(), cam: null })
  window.hand = hand
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
  const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y, (p.z - q.z) * 0.5)
  const mx = p => 1 - 2 * p.x            // mirrored, like a mirror: your right is the right of the screen
  const my = p => 1 - 2 * p.y
  // 21 points of one hand (0..1 in the camera picture) -> the numbers
  function read (lm) {
    const palm = [0, 5, 9, 13, 17].map(i => lm[i])
    const cx = palm.reduce((s, p) => s + p.x, 0) / 5, cy = palm.reduce((s, p) => s + p.y, 0) / 5
    const hs = Math.max(0.01, d(lm[0], lm[9]))                       // the size of the hand: wrist to middle knuckle
    const reach = [8, 12, 16, 20].reduce((s, i) => s + d(lm[0], lm[i]), 0) / 4 / hs
    const up = Math.atan2(-(lm[9].x - lm[0].x), -(lm[9].y - lm[0].y))  // mirrored, 0 = fingers up
    return {
      x: clamp(1 - 2 * cx, -1, 1), y: clamp(1 - 2 * cy, -1, 1),
      pinch: clamp(1 - (d(lm[4], lm[8]) / hs - 0.15) / 0.6),
      open: clamp((reach - 1.05) / 0.85),
      turn: clamp(up / (Math.PI / 2), -1, 1),
      near: clamp((hs - 0.06) / 0.28),
      seen: 1,
      tips: [4, 8, 12, 16, 20].map(i => [mx(lm[i]), my(lm[i])]),
      points: lm
    }
  }
  // smooth: quick towards a new value, slow back to rest when the hand is gone
  function ease (h, to, k) {
    for (const key of Object.keys(REST)) h[key] += ((to ? to[key] : REST[key]) - h[key]) * k
    if (to) { h.tips = h.tips.map((t, i) => [t[0] + (to.tips[i][0] - t[0]) * k, t[1] + (to.tips[i][1] - t[1]) * k]); h.points = to.points } else h.points = null
    if (Math.abs(h.seen) < 0.002) h.seen = 0
  }
  // one result of the tracker: landmarks [[21 points]] and handednesses [[{ categoryName }]]
  let lastSeen = 0
  function feed (res) {
    const seen = { left: null, right: null }
    const lms = (res && res.landmarks) || []
    lms.forEach((lm, i) => {
      if (!lm || lm.length < 21) return
      // MediaPipe names the hands as in a mirror picture; the camera's picture is not one, so they are the other way
      const name = (((res.handednesses || res.handedness || [])[i] || [])[0] || {}).categoryName
      let side = name === 'Left' ? 'right' : name === 'Right' ? 'left' : null
      if (!side || seen[side]) side = seen.left ? 'right' : 'left'
      seen[side] = read(lm)
    })
    for (const side of ['left', 'right']) ease(hand[side], seen[side], seen[side] ? 0.45 : 0.06)
    const first = lms.length ? (seen.left && seen.right ? (lastSeen === 'right' ? 'right' : 'left') : seen.left ? 'left' : 'right') : null
    if (first) lastSeen = first
    ease(hand, first ? seen[first] : null, first ? 0.45 : 0.06)
    return hand
  }

  // ---------- camera and tracker ----------
  let video = null, stream = null, tracker = null, running = false, starting = null, wantCam = ''
  let lastTime = -1, every = 1, tick = 0, cost = 0, frames = 0
  // hand.cam: the camera, mirrored, as a Hydra source (copied into its texture each new camera frame, as Hydra does with video)
  const mirror = document.createElement('canvas'); mirror.width = 640; mirror.height = 480
  const mctx = mirror.getContext('2d')
  const Source = F.hydra.s && F.hydra.s[0] && F.hydra.s[0].constructor
  const cam = Source ? new Source({ regl, width: mirror.width, height: mirror.height, pb: null, label: 'hand.cam' }) : null
  if (cam) cam.init({ src: mirror, dynamic: true })
  let camAt = -1
  function camFrame () {
    if (!cam || !video || video.readyState < 2 || video.currentTime === camAt) return
    camAt = video.currentTime
    if (video.videoWidth && (mirror.width !== video.videoWidth || mirror.height !== video.videoHeight)) { mirror.width = video.videoWidth; mirror.height = video.videoHeight }
    mctx.setTransform(-1, 0, 0, 1, mirror.width, 0)
    mctx.drawImage(video, 0, 0, mirror.width, mirror.height)
    try { cam.tick() } catch (e) { /* not ready */ }
  }
  hand.cam = cam
  // MediaPipe writes its own log lines (W1208 12:43:41 ... .cc:81] ...): kept here, not in the error line
  const mpLog = []
  const GLOG = /^[IWEF]\d{4} \d\d:\d\d:\d\d/
  let quiet = false
  function hush () {
    if (quiet) return
    quiet = true
    for (const level of ['log', 'info', 'warn', 'error']) {
      const before = console[level]
      console[level] = (...args) => {
        if (typeof args[0] === 'string' && GLOG.test(args[0])) { mpLog.push(args[0]); if (mpLog.length > 50) mpLog.shift(); return }
        return before.apply(console, args)
      }
    }
  }
  async function cameraStream () {
    const md = navigator.mediaDevices
    if (!md || !md.getUserMedia) throw new Error('this browser gives no camera')
    let id
    if (wantCam) {
      const list = (await md.enumerateDevices()).filter(x => x.kind === 'videoinput')
      const hit = list.find(x => x.label.toLowerCase().includes(wantCam.toLowerCase()))
      if (hit) id = hit.deviceId; else report(`hands: no camera called "${wantCam}"; using the first one. hands.cameras() lists them`)
    }
    return md.getUserMedia({ audio: false, video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 }, ...(id ? { deviceId: { exact: id } } : {}) } })
  }
  async function makeTracker () {
    const vision = await import(new URL(BASE + '/vision_bundle.mjs', location.href).href)   // vendor/ of this page, checked by the server
    const files = await vision.FilesetResolver.forVisionTasks(new URL(BASE, location.href).href)
    const opts = delegate => ({ baseOptions: { modelAssetPath: new URL(BASE + '/hand_landmarker.task', location.href).href, delegate }, runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5 })
    try { return await vision.HandLandmarker.createFromOptions(files, opts('GPU')) } catch (e) { return vision.HandLandmarker.createFromOptions(files, opts('CPU')) }
  }
  async function start () {
    if (running) return 'hands: already on'
    if (starting) return starting
    starting = (async () => {
      say('hands: starting the camera ...')
      stream = await cameraStream()
      video = document.createElement('video')
      video.muted = true; video.playsInline = true; video.srcObject = stream
      await video.play()
      if (!tracker) { say('hands: loading the hand model ...'); hush(); tracker = await makeTracker() }
      running = true; lastTime = -1
      try { localStorage.setItem(KEY, '1') } catch (e) { /* private mode */ }
      say('hands: on. hand.x hand.y hand.pinch hand.open; hands.show() to see them')
      requestAnimationFrame(loop)
      return 'hands on: hand.x, hand.y, hand.pinch, hand.open, hand.turn, hand.near, hand.seen'
    })().catch(e => {
      stop(true)
      const m = e && e.name === 'NotAllowedError' ? 'the camera was not allowed: allow it in the browser, then run hands() again' : (e && e.message) || String(e)
      report('hands: ' + m)
      return 'hands: ' + m
    }).finally(() => { starting = null })
    return starting
  }
  function stop (quiet) {
    running = false
    if (stream) for (const t of stream.getTracks()) t.stop()
    stream = null
    if (video) { video.srcObject = null; video = null }
    feed(null)
    if (!quiet) { try { localStorage.removeItem(KEY) } catch (e) { /* private mode */ } }
    return 'hands off'
  }
  function loop () {
    if (!running) return
    requestAnimationFrame(loop)
    const now = performance.now()
    if (lastFrame) frameMs += (Math.min(200, now - lastFrame) - frameMs) * 0.05
    lastFrame = now
    if (document.hidden || !video || video.readyState < 2) return
    camFrame()
    // slower when the image is slow: when frames take long (below about 40 a second) or the tracking does, track every 2nd or 3rd frame
    const slow = frameMs > 25 || cost > 14
    every = slow ? Math.min(3, every + (tick % 60 === 0 ? 1 : 0)) : cost < 8 ? 1 : every
    if (++tick % every) { feed(lastRes); return }
    if (video.currentTime === lastTime) { feed(lastRes); return }
    lastTime = video.currentTime
    const t0 = performance.now()
    try { lastRes = tracker.detectForVideo(video, t0) } catch (e) { lastRes = null }
    cost += (performance.now() - t0 - cost) * 0.1
    frames++
    feed(lastRes)
    if (panel && !panel.hidden) drawPanel()
  }
  let lastRes = null, lastFrame = 0, frameMs = 16

  // ---------- hands.show(): the camera and the points, in a corner of the laptop screen ----------
  let panel = null, pctx = null
  const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]]
  function drawPanel () {
    const w = panel.width, h = panel.height
    pctx.save(); pctx.translate(w, 0); pctx.scale(-1, 1)              // mirrored, like the numbers
    if (video) pctx.drawImage(video, 0, 0, w, h)
    pctx.restore()
    pctx.fillStyle = 'rgba(0,0,0,0.35)'; pctx.fillRect(0, 0, w, h)
    for (const [side, col] of [['left', '#3d6bff'], ['right', '#d5d6db']]) {
      const pts = hand[side].points
      if (!pts) continue
      const P = p => [(1 - p.x) * w, p.y * h]
      pctx.strokeStyle = col; pctx.lineWidth = 1.5; pctx.beginPath()
      for (const [a, b] of BONES) { const [x1, y1] = P(pts[a]), [x2, y2] = P(pts[b]); pctx.moveTo(x1, y1); pctx.lineTo(x2, y2) }
      pctx.stroke()
      pctx.fillStyle = col
      for (const p of pts) { const [x, y] = P(p); pctx.fillRect(x - 1.5, y - 1.5, 3, 3) }
    }
    const f = v => (v >= 0 ? ' ' : '') + v.toFixed(2)
    pctx.fillStyle = '#d5d6db'; pctx.font = '10px "JetBrains Mono", monospace'
    pctx.fillText(`x${f(hand.x)} y${f(hand.y)} pinch ${hand.pinch.toFixed(2)} open ${hand.open.toFixed(2)}`, 6, h - 18)
    pctx.fillText(`turn${f(hand.turn)} near ${hand.near.toFixed(2)} seen ${hand.seen.toFixed(0)}  ${every > 1 ? 'every ' + every + ' frames' : ''} ${cost.toFixed(0)} ms`, 6, h - 6)
  }
  function show (on = true) {
    if (!panel) {
      panel = document.createElement('canvas'); panel.id = 'hands-panel'; panel.width = 240; panel.height = 180
      panel.setAttribute('aria-label', 'the camera and the points of the hands')
      Object.assign(panel.style, { position: 'fixed', left: '12px', bottom: '12px', zIndex: 30, border: '1px solid #3d6bff', background: '#0c0c0e', pointerEvents: 'none' })
      document.body.append(panel); pctx = panel.getContext('2d')
    }
    panel.hidden = !on
    if (on && !running && !starting) start()
    return on ? 'hands.show(false) hides it' : 'hidden'
  }

  // ---------- words ----------
  function hands (on = true) { return on === false ? stop() : start() }
  hands.show = show
  hands.camera = name => { wantCam = String(name || ''); if (running) { stop(true); return start() } return `the next hands() uses ${wantCam || 'the first camera'}` }
  hands.cameras = async () => {
    const md = navigator.mediaDevices
    if (!md || !md.enumerateDevices) return 'this browser gives no camera'
    const list = (await md.enumerateDevices()).filter(x => x.kind === 'videoinput').map((x, i) => `${i + 1}. ${x.label || '(name shown after the first hands())'}`)
    return list.length ? list.join('\n') : 'no camera found'
  }
  hands.isOn = () => running
  window.hands = hands
  F.hands = { video: () => video, mirror, log: () => mpLog.slice(), feed, read, start, stop, isOn: () => running, frames: () => frames, cost: () => cost, every: () => every }
  // after a reload or a crash: on again if it was on (the browser remembers the camera permission)
  try { if (localStorage.getItem(KEY) === '1') setTimeout(() => start(), 1500) } catch (e) { /* private mode */ }
})()
