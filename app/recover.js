// Hydra 0pent0cl0se: coming back after a reload, a browser crash or a graphics-card reset.
// Every run that changes the image is kept (the last 40, in this browser). After a reload the start screen offers
// "resume the set": it starts the same sound input, runs them again in order (outputs, sources, settings) and
// reconnects the projector windows. If the graphics card resets during a set (WebGL context lost), the page saves,
// reloads by itself and resumes at once.
;(() => {
  'use strict'
  const F = window.__fungal || {}
  if (!F.cm) return
  const KEY = '0pent0cl0se.session', AUTO = '0pent0cl0se.autoresume', MAX = 40, MAX_CHARS = 120000, FRESH = 3 * 3600 * 1000
  const load = () => { try { return JSON.parse(window.localStorage.getItem(KEY)) || null } catch (e) { return null } }
  const save = s => { try { window.localStorage.setItem(KEY, JSON.stringify(s)) } catch (e) { /* full or private */ } }
  const before = load()
  const session = { runs: [], at: Date.now(), projectors: 0, meltTime: null }
  let replaying = false

  // ---------- keeping the runs ----------
  // runs that change outputs, sources or settings; plain expressions (a word looked up, a number) are not kept
  const MATTERS = /\.out\s*\(|\binit(Cam|Video|Image|Screen|Stream)\b|\b(render|hush|speed|bpm|setResolution|meltTime|fadeTime|accent|cycle|autopilot|play)\b|^\s*[a-z][a-z0-9_]*\s*(\(.*\))?\s*;?\s*$/m
  function keep (code) {
    if (replaying || !code || !MATTERS.test(code)) return
    if (/^\s*hush\s*\(\s*\)\s*;?\s*$/.test(code)) session.runs = []       // hush() clears the image: older runs no longer matter
    session.runs.push(code)
    while (session.runs.length > MAX || session.runs.reduce((n, c) => n + c.length, 0) > MAX_CHARS) session.runs.shift()
    session.at = Date.now()
    session.meltTime = window.meltTime
    save(session)
  }
  F.onRun = keep
  setInterval(() => {                                // how many projectors are open, for reconnecting them
    const n = (F.live && F.live.projectorCount && F.live.projectorCount()) || 0
    if (n !== session.projectors) { session.projectors = n; save(session) }
  }, 2000)

  // ---------- resuming ----------
  async function resume (s) {
    if (!s || !s.runs.length) return false
    replaying = true
    const T = window.meltTime, fade = window.fadeTime
    window.meltTime = 0; window.fadeTime = 0
    let bad = 0
    for (const code of s.runs) {
      try { const r = (0, eval)(F.sketches && F.sketches.lines ? F.sketches.lines(code) : code); if (r && r.then) await r.catch(() => { bad++ }) } catch (e) { bad++ }
    }
    window.meltTime = s.meltTime != null ? s.meltTime : T; window.fadeTime = fade
    session.runs = s.runs.slice(); session.at = Date.now(); save(session)
    replaying = false
    if (s.projectors && window.projector) {
      const n = window.projector(s.projectors)
      if (!n) F.report && F.report('run projector(' + s.projectors + ') to reconnect the projector windows')
    }
    if (F.report) F.report(`resumed: ${s.runs.length} runs${bad ? `, ${bad} with errors (as before)` : ''}`)
    return true
  }
  F.recover = { resume: () => resume(load()), session: () => load() }

  const go = document.getElementById('s-go'), panel = document.querySelector('#start .s-panel')
  const fresh = before && before.runs && before.runs.length && Date.now() - before.at < FRESH
  if (fresh && go && panel) {
    const b = document.createElement('button')
    b.type = 'button'; b.id = 's-resume'
    const t = new Date(before.at)
    b.textContent = `Resume the set (${before.runs.length} runs, ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')})`
    b.title = 'starts the same sound input, runs the image again and reconnects the projectors'
    go.after(b)
    b.addEventListener('click', () => { go.click(); setTimeout(() => resume(before), 300) })
  }

  // ---------- graphics card reset ----------
  const canvas = document.getElementById('hydra')
  if (canvas) {
    canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault()
      save(session)
      try { window.sessionStorage.setItem(AUTO, '1') } catch (err) { /* reload without resuming */ }
      if (F.report) F.report('the graphics card reset: reloading and resuming in 2 s')
      setTimeout(() => window.location.reload(), 2000)
    })
  }
  let auto = false
  try { auto = window.sessionStorage.getItem(AUTO) === '1'; window.sessionStorage.removeItem(AUTO) } catch (e) { /* none */ }
  if (auto && fresh && go) setTimeout(() => { go.click(); setTimeout(() => resume(before), 300) }, 600)
})()
