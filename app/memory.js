// Hydra 0pent0cl0se memory: a slow check every minute, so a long set does not slowly fill the laptop.
//   memory()        what is in use now: browser memory, images on the graphics card, hidden outputs, 3D looks, videos
// Every minute it also tidies, without changing the image:
//   - spare hidden outputs (left over from filters and cycle images) beyond two are given back;
//   - a video that nothing has shown for a minute is paused; it plays again as soon as it is shown.
// If something keeps growing for half an hour (browser memory, images, framebuffers), it says so once, in the
// error line, with memory() to see more. Nothing is sent anywhere: the numbers stay in this page.
;(() => {
  'use strict'
  const F = window.__fungal || {}
  if (!F.hydra || !F.cm) return
  const regl = F.hydra.regl
  const EVERY = 60 * 1000, IDLE_VIDEO = 60 * 1000, WINDOW = 30           // samples: the last 30 minutes
  const samples = []
  let warned = false

  // ---------- videos: when were they last shown ----------
  const proto = Object.getPrototypeOf(F.hydra.s[0])
  const seenTex = proto.getTexture
  const sources = new Set()
  proto.getTexture = function () {
    this.__seen = performance.now()
    sources.add(this)
    const v = this.src
    if (this.__paused && v && v.paused) { this.__paused = false; v.play().catch(() => {}) }   // shown again: plays again
    return seenTex.call(this)
  }
  const isVideo = s => s.src && typeof window.HTMLVideoElement === 'function' && s.src instanceof window.HTMLVideoElement && !s.src.srcObject
  function restVideos (now) {
    let n = 0
    for (const s of sources) {
      if (!isVideo(s)) { if (!s.src) sources.delete(s); continue }
      if (!s.src.paused && now - (s.__seen || 0) > IDLE_VIDEO) { s.src.pause(); s.__paused = true; n++ }
    }
    return n
  }

  // ---------- one look at what is in use ----------
  function sample () {
    const st = regl.stats || {}, hid = F.libs && F.libs.hidden ? F.libs.hidden() : [0, 0]
    const looks = F.matter && F.matter.looks ? F.matter.looks.filter(L => L.fbo).length : 0
    let playing = 0, paused = 0
    for (const s of sources) if (isVideo(s)) { if (s.src.paused) paused++; else playing++ }
    return {
      at: Date.now(),
      heap: window.performance && performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null,
      textures: st.textureCount || 0, framebuffers: st.framebufferCount || 0, buffers: st.bufferCount || 0,
      hidden: hid[0], spare: hid[1], looks, playing, paused
    }
  }
  // grew in (nearly) every step of the last half hour, and by a lot: the same few numbers going up and down are fine
  function growing (key, minRise, list = samples) {
    if (list.length < WINDOW) return null
    const s = list.slice(-WINDOW).map(x => x[key]).filter(x => typeof x === 'number')
    if (s.length < WINDOW) return null
    const third = Math.floor(s.length / 3), first = Math.max(...s.slice(0, third)), last = Math.min(...s.slice(-third))
    return last - first >= minRise ? [s[0], s[s.length - 1]] : null
  }
  function check () {
    const now = performance.now()
    const trimmed = F.libs && F.libs.trim ? F.libs.trim(2) : 0
    const rested = restVideos(now)
    const s = sample()
    s.trimmed = trimmed; s.rested = rested
    samples.push(s)
    if (samples.length > 240) samples.shift()                        // four hours
    if (!warned) {
      const g = [['heap', 300, 'browser memory', ' MB'], ['textures', 80, 'images on the graphics card', ''], ['framebuffers', 40, 'framebuffers', '']]
        .map(([k, rise, name, unit]) => { const r = growing(k, rise); return r && `${name} ${r[0]}${unit} → ${r[1]}${unit}` }).filter(Boolean)
      if (g.length) { warned = true; if (F.report) F.report(`memory keeps growing over the last half hour: ${g.join(', ')}. Save your set (snap) and reload if it gets slow; memory() shows more`) }
    }
    return s
  }
  setInterval(check, EVERY)

  function memory () {
    const s = sample(), first = samples[0]
    const lines = [
      `browser memory   ${s.heap === null ? 'not measured in this browser' : s.heap + ' MB'}` + (first && first.heap !== null && s.heap !== null ? `   (${first.heap} MB at the first check)` : ''),
      `graphics card    ${s.textures} images, ${s.framebuffers} framebuffers, ${s.buffers} buffers` + (first ? `   (${first.textures} / ${first.framebuffers} / ${first.buffers})` : ''),
      `hidden outputs   ${s.hidden} in use, ${s.spare} spare`,
      `3D looks         ${s.looks} drawing`,
      `videos           ${s.playing} playing, ${s.paused} paused (not shown for a minute)`,
      `checks           ${samples.length}, every minute` + (warned ? '; it warned that memory keeps growing' : '')
    ]
    return lines.join('\n')
  }
  window.memory = memory
  F.memory = { check, sample, samples: () => samples.slice(), growing }
})()
