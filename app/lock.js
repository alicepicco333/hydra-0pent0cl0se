// Hydra 0pent0cl0se lock: F9 (or lock()) puts the browser fullscreen and keeps it there until Esc.
// The page cannot hold back F11, Ctrl+W, Alt+Tab or the Windows key by itself, so the server starts lock.ps1,
// which does it while this window is in front. Typing and the kit's own keys keep working.
;(() => {
  'use strict'
  const F = window.__fungal || {}
  let locked = false
  const say = t => { if (F.report) F.report(t) }
  const ask = (what, beacon) => beacon
    ? navigator.sendBeacon('/__' + what)
    : fetch('/__' + what, { method: 'POST' }).then(async r => { if (!r.ok) throw new Error(await r.text()) })

  async function lock () {
    if (locked) return
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
    } catch (e) { say('lock: the browser refused fullscreen, press F9'); return }
    locked = true
    if (F.cm) F.cm.focus()
    try {
      await ask('lock')
      if (!locked) ask('unlock').catch(() => {})               // Esc came while the helper was starting
    } catch (e) { if (locked) say('lock: fullscreen is on, but the other keys are not blocked: ' + e.message) }
  }
  function unlock () {
    if (!locked) return
    locked = false
    ask('unlock').catch(() => {})
  }

  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) unlock() })
  window.addEventListener('keydown', e => {
    if (e.code !== 'F9' || e.ctrlKey || e.altKey || e.shiftKey) return
    e.preventDefault(); e.stopPropagation()
    if (!e.repeat) lock()
  }, true)
  window.addEventListener('pagehide', () => { if (locked) ask('unlock', true) })

  // no right-click menu while locked; full() does not leave a locked window either
  window.addEventListener('contextmenu', e => { if (locked) e.preventDefault() }, true)
  const full = window.full
  window.full = () => { if (!locked) full() }
  window.lock = lock
  F.lock = { isLocked: () => locked }
})()
