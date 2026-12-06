// Hydra 0pent0cl0se history: every run that changes the image is kept with its time, in this browser (IndexedDB).
//   Ctrl+Alt+Z            the image goes back to the run before (only runs that worked); again: further back
//   Ctrl+Alt+Shift+Z      forward again
//   Ctrl+Z                the same as Ctrl+Alt+Z when the code editor is not in use (on the image, clean view);
//                         in the editor Ctrl+Z still undoes typing
//   runs()                the timeline: every run of today and before, newest first; click one to run it again
//   runs.clear()          forgets them all  (the word is runs: history is the browser's own)
// Going back runs the earlier code again (it melts in like any run); it is not written into the editor.
;(() => {
  'use strict'
  const F = window.__fungal || {}
  const cm = F.cm
  if (!cm) return
  const DB = '0pent0cl0se', STORE = 'runs', KEEP = 3000
  const IMAGE = /\.out\s*\(|\bplay\s*\(|\bcycle\s*\(|\bhush\s*\(|\brender\s*\(/
  const session = []                      // this session's runs that worked: { code, at }
  let pos = -1                            // where Ctrl+Alt+Z stands in session; -1 = at the newest
  let replaying = false
  const say = m => { if (F.live && F.live.flag) F.live.flag('history', m); else if (F.report) F.report(m) }

  // ---------- IndexedDB: kept across reloads; nothing leaves this computer ----------
  let dbp = null
  const db = () => dbp || (dbp = new Promise((resolve, reject) => {
    const r = window.indexedDB.open(DB, 1)
    r.onupgradeneeded = () => { const s = r.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true }); s.createIndex('at', 'at') }
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  }))
  const tx = (mode, fn) => db().then(d => new Promise((resolve, reject) => {
    const t = d.transaction(STORE, mode), s = t.objectStore(STORE), out = fn(s)
    t.oncomplete = () => resolve(out && out.result !== undefined ? out.result : out)
    t.onerror = () => reject(t.error)
  }))
  function store (code, ok) {
    tx('readwrite', s => {
      s.add({ code, ok, at: Date.now() })
      const c = s.count()
      c.onsuccess = () => {                          // only the newest KEEP
        let extra = c.result - KEEP
        if (extra <= 0) return
        s.openCursor().onsuccess = e => { const cur = e.target.result; if (cur && extra-- > 0) { cur.delete(); cur.continue() } }
      }
    }).catch(() => { /* private mode or full: the session list still works */ })
  }
  const all = () => tx('readonly', s => s.getAll()).catch(() => [])

  // ---------- keeping ----------
  const before = F.onRan
  F.onRan = (code, ok) => {
    if (before) { try { before(code, ok) } catch (e) { /* optional */ } }
    if (replaying || !code || !IMAGE.test(code)) return
    code = code.trim()
    store(code, ok)
    if (!ok) return
    if (pos >= 0) session.length = pos + 1          // a new run after going back: the newer ones are left behind
    if (session.length && session[session.length - 1].code === code) { session[session.length - 1].at = Date.now(); pos = -1; return }
    session.push({ code, at: Date.now() })
    pos = -1
  }

  // ---------- back and forward ----------
  function runAgain (code) {
    replaying = true
    try { F.run(code) } finally { setTimeout(() => { replaying = false }, 0) }
  }
  function step (d) {
    if (session.length < 2 && d < 0) { say('nothing to go back to yet'); return false }
    const at = pos < 0 ? session.length - 1 : pos
    const to = at + d
    if (to < 0) { say('this is the first run of the set'); return false }
    if (to >= session.length) { say('this is the newest run'); return false }
    pos = to === session.length - 1 ? -1 : to
    runAgain(session[to].code)
    say(`run ${to + 1} of ${session.length}` + (pos < 0 ? ' (the newest)' : ''))
    return true
  }
  window.addEventListener('keydown', e => {
    if (e.code !== 'KeyZ' || !(e.ctrlKey || e.metaKey)) return
    const inEditor = cm.hasFocus() || (document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName))
    if (!e.altKey && inEditor) return                // Ctrl+Z in the editor: undo typing, as always
    e.preventDefault(); e.stopPropagation()
    if (e.repeat) return
    step(e.shiftKey ? 1 : -1)
  }, true)

  // ---------- the timeline ----------
  const h = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n }
  const el = h('aside'); el.id = 'history'; el.hidden = true; el.setAttribute('aria-label', 'history of runs')
  const bar = h('div', 'h-bar'), body = h('div', 'h-body'), search = h('input', 'h-search'), close = h('button', 'h-close', '×')
  search.type = 'text'; search.placeholder = 'search the runs'; search.spellcheck = false; search.setAttribute('aria-label', 'search the runs')
  close.type = 'button'; close.setAttribute('aria-label', 'close'); close.title = 'close (Esc)'
  bar.append(h('b', null, 'history'), search, close)
  el.append(bar, body)
  document.body.append(el)
  const two = n => String(n).padStart(2, '0')
  const when = t => { const d = new Date(t), today = new Date().toDateString() === d.toDateString(); return (today ? '' : `${d.getDate()}/${d.getMonth() + 1} `) + `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}` }
  async function show () {
    const q = search.value.trim().toLowerCase()
    const list = (await all()).filter(r => !q || r.code.toLowerCase().includes(q)).reverse().slice(0, 400)
    body.textContent = ''
    if (!list.length) { body.append(h('p', 'h-empty', q ? 'nothing found' : 'no runs yet: they are kept from the first one')); return }
    let day = ''
    for (const r of list) {
      const d = new Date(r.at).toDateString()
      if (d !== day) { day = d; body.append(h('div', 'h-day', new Date().toDateString() === d ? 'today' : d)) }
      const row = h('button', 'h-row' + (r.ok ? '' : ' h-bad')); row.type = 'button'
      row.title = (r.ok ? 'click: run it again\n\n' : 'this one had an error\n\n') + r.code
      row.append(h('span', 'h-time', when(r.at).slice(-8)), h('code', null, r.code.split('\n').filter(l => l.trim() && !/^\s*\/\//.test(l)).join('  ').slice(0, 140)))
      row.addEventListener('click', () => { runAgain(r.code); say('ran again: ' + when(r.at)) })
      body.append(row)
    }
  }
  function history (open) {
    const want = open === undefined ? el.hidden : !!open
    el.hidden = !want
    if (want) { show(); setTimeout(() => search.focus(), 0) } else cm.focus()
    return want ? 'runs: click one to run it again; Ctrl+Alt+Z goes back' : 'runs closed'
  }
  search.addEventListener('input', show)
  search.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (search.value) { search.value = ''; show() } else history(false) } })
  close.addEventListener('click', () => history(false))
  history.back = () => step(-1)
  history.forward = () => step(1)
  history.clear = () => { tx('readwrite', s => s.clear()).catch(() => {}); session.length = 0; pos = -1; if (!el.hidden) show(); return 'history cleared' }
  history.list = () => all()
  window.runs = history
  F.history = { back: history.back, forward: history.forward, open: () => history(true), session: () => session.slice() }
})()
