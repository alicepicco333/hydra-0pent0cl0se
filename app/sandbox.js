// Hydra 0pent0cl0se preview box (sandbox.html): plain Hydra, no kit, no network, no storage.
// It takes code only from the page that holds it, runs it, and says whether it worked.
;(() => {
  'use strict'
  let ok = true
  try {
    // eslint-disable-next-line no-new
    new window.Hydra({ canvas: document.getElementById('c'), detectAudio: false, makeGlobal: true, width: 640, height: 360 })
  } catch (e) { ok = false }
  // the sound that sketches often read: still, here
  window.a = { fft: [0, 0, 0, 0], setBins () {}, setSmooth () {}, setCutoff () {}, setScale () {}, show () {}, hide () {} }
  window.addEventListener('message', e => {
    if (e.source !== window.parent || !e.data || typeof e.data.code !== 'string') return
    if (!ok) { window.parent.postMessage({ ok: false, error: 'WebGL is not available here' }, '*'); return }
    try {
      window.hush()
      const r = (0, eval)(e.data.code)
      if (r && typeof r.then === 'function') r.then(null, () => {})
      window.parent.postMessage({ ok: true }, '*')
    } catch (err) {
      window.parent.postMessage({ ok: false, error: String((err && err.message) || err).slice(0, 300) }, '*')
    }
  })
  window.parent.postMessage({ ready: true }, '*')
})()
