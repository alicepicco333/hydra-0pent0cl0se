// Hydra 0pent0cl0se cheatsheet: words and pictures. F1 or help() opens it; F1, Escape or close closes it.
// One tab per family, in two parts: 2d (flat, for layering) and 3d (models). Point at a word to see it, click to insert it. Contents: docs/library/library.json ("tab").
;(() => {
  'use strict'
  const F = window.__fungal || {}
  const cm = F.cm
  const el = document.getElementById('cheats')
  if (!el) return
  const KEYS = [
    ['Ctrl+Enter', 'run line'], ['Alt+Enter', 'run block'], ['Ctrl+Shift+Enter', 'run all'], ['F1', 'this sheet'], ['F2', 'next view'], ['F3', 'four outputs'], ['F4', 'code + bins'],
    ['F8', 'next font'], ['F7', 'suggestions on / off'], ['F9', 'fullscreen lock, Esc out'], ['Ctrl+Shift+H', 'hide code'], [".accent('red')", 'accent of one element'], ['calm', 'sound panel: softer reactions'], ['Alt+arrows', 'turn the 3D (code hidden: arrows)'], ['F6', 'which model the arrows turn'], ['Alt+Home', 'centre the 3D'], ['Ctrl+S', 'save']]
  const WORDS = ['slider()', 'pick(1, 2, 3)', 'toggle(0)', '() => a.fft[0]', '() => mic.low', '() => mic.mid', '() => mic.high', '() => mic.kick', '() => mic.grown', 'fit(slider(), 1, 100)', 'pulse()', 'phase(8)', '.melt()', 'meltTime = 3', 'blackout(3)', 'projector()', 'timer()', 'rec()', 'shot()', 'res(1)', 'limiter(false)', 'library()']
  const TABS = ['keys', 'functions', 'worlds', 'overlays', 'fungi', 'diagrams', 'cyber', 'esoteric', 'patterns', 'gothic', 'medieval', 'particles', 'y2k', 'alien', 'history', 'maps', 'anatomy', 'insects', 'sea', 'minerals', 'machines', 'space', 'brutalist', 'baroque', 'botanical', 'metal', 'rave', 'archive', 'libraries', 'strudel', 'footage', 'effects', 'fonts']
  const KEY = '0pent0cl0se.cheats'
  const load = () => { try { return JSON.parse(window.localStorage.getItem(KEY)) || {} } catch (e) { return {} } }
  const save = () => { try { window.localStorage.setItem(KEY, JSON.stringify({ tab: state.tab })) } catch (e) { /* private mode */ } }
  const state = { open: false, tab: load().tab }
  if (!TABS.includes(state.tab)) state.tab = 'fungi'

  const h = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n }
  const panel = h('div', 'c-panel'), tabs = h('div', 'c-tabs'), page = h('div', 'c-page'), look = h('div', 'c-look')
  const close = h('button', 'c-close', '×'); close.type = 'button'; close.title = 'close (F1)'; close.setAttribute('aria-label', 'close')
  tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'cheatsheet tabs')
  for (const t of TABS) { const b = h('button', null, t); b.type = 'button'; b.dataset.tab = t; b.addEventListener('click', () => { state.tab = t; save(); show(); if (cm) cm.focus() }); tabs.append(b) }
  tabs.append(close)
  look.append(h('div', 'c-img'), h('div', 'c-txt'))
  panel.append(tabs, page, look)
  el.append(panel)

  let lib = { groups: [] }, snaps = {}
  const [img, txt] = look.children
  function preview (it, g) {
    img.textContent = ''; txt.textContent = ''
    if (!it) { look.classList.remove('on'); return }
    look.classList.add('on')
    if (g) { const i = new Image(); i.alt = ''; i.src = `docs/library/thumbs/${g.prefix}-${it.name}.jpg`; i.onerror = () => i.remove(); img.append(i) }
    txt.append(h('b', null, it.call), h('span', null, it.params.replace(/ · /g, '\n')))
  }
  const word = (text, insert) => { const s = h('span', 'ins', text); s.dataset.insert = insert; s.title = ''; return s }
  function show () {
    for (const b of tabs.children) if (b.dataset.tab) b.setAttribute('aria-pressed', String(b.dataset.tab === state.tab))
    page.textContent = ''; preview(null); page.className = 'c-page p-' + state.tab; panel.scrollTop = 0
    if (state.tab === 'keys') {
      const t = h('div', 'c-keys'); for (const [k, what] of KEYS) t.append(h('b', null, k), h('span', null, what)); page.append(t)
      const w = h('div', 'c-words'); for (const c of WORDS) w.append(word(c, c)); page.append(w)
      const ac = h('div', 'c-accent'); ac.append(h('span', null, 'accent'))
      for (const [name, c] of [['blue', '#1a1aff'], ['cyan', '#00d5ff'], ['green', '#00ff66'], ['lime', '#c6ff00'], ['yellow', '#ffd500'], ['orange', '#ff6a00'], ['red', '#ff1a1a'], ['pink', '#ff1a8c'], ['violet', '#9d1aff'], ['white', '#ffffff']]) {
        const b = h('button'); b.type = 'button'; b.style.background = c; b.title = name; b.setAttribute('aria-label', 'accent ' + name); b.setAttribute('aria-pressed', String(F.accent.hex === c))
        b.addEventListener('click', () => { window.accent(c); if (cm) cm.focus() }); ac.append(b)
      }
      const own = document.createElement('input'); own.type = 'color'; own.value = F.accent.hex; own.title = 'any colour'; own.setAttribute('aria-label', 'accent, any colour')
      own.addEventListener('mousedown', e => e.stopPropagation())
      own.addEventListener('input', () => window.accent(own.value)); ac.append(own, word("accent('#ff2d55')", "accent('#ff2d55')"), word('accent()', 'accent()')); page.append(ac)
      const sw = h('div', 'c-accent'), b7 = h('button', 'c-switch', F.suggest && F.suggest.isOn() ? 'on' : 'off'); b7.type = 'button'; b7.setAttribute('aria-label', 'suggestions'); b7.setAttribute('aria-pressed', String(!!(F.suggest && F.suggest.isOn())))
      b7.addEventListener('click', () => { window.suggest(); if (cm) cm.focus() }); sw.append(h('span', null, 'suggestions'), b7); page.append(sw)
      const names = Object.keys(snaps), s = h('div', 'c-words'); s.append(word("snap('name')", "snap('name')")); for (const n of names) s.append(word(`recall('${n}')`, `recall('${n}')`)); page.append(s)
      const sn = F.snippets ? F.snippets.list() : []; if (sn.length) { const q = h('div', 'c-words c-snip'); q.append(h('i', null, 'word + Tab')); for (const x of sn) { const z = word(x.word, x.code); z.title = x.code; q.append(z) } page.append(q) }
      return
    }
    const w = h('div', 'c-words c-big')
    if (state.tab === 'fonts') for (const f of F.fonts || []) { const s = word(f, `font('${f}')`); if (F.fontFamily(f)) s.style.fontFamily = `'${F.fontFamily(f)}'`; w.append(s) }
    for (const dim of ['2d', '3d', '']) {
      const part = lib.groups.filter(g => g.tab === state.tab && (g.dim || '') === dim), box = dim ? h('div', 'c-words c-big') : w
      if (dim && !part.length) continue
      for (const g of part) for (const it of g.items) {
        const fx = it.call.startsWith('.'), s = word(fx ? '.' + it.name : it.name, it.insert || (fx ? `.${it.name}()` : F.named && it.named ? F.named.call(it.name, [], false) : `${it.name}()`))
        s.addEventListener('pointerenter', () => preview(it, g)); box.append(s)
      }
      if (dim) { box.dataset.dim = dim; page.append(h('h3', 'c-dim', dim), box) } else if (w.children.length) page.append(w)
    }
    if (state.tab === 'libraries' && F.libs && F.libs.more) {
      const done = new Set(lib.groups.filter(g => g.tab === 'libraries').flatMap(g => g.items.map(it => (it.call.startsWith('.') ? '.' : '') + it.name)))
      addParts(F.libs.more(done))
    }
    if (state.tab === 'functions') addParts(F.functions)
  }
  function addParts (parts) {
      for (const part of parts) {
        const box = h('div', 'c-words')
        for (const it of part.items) { const s = word(it.name, it.insert); s.addEventListener('pointerenter', () => preview(it, null)); box.append(s) }
        page.append(h('h3', 'c-dim', part.title), box)
      }
  }
  fetch('docs/library/library.json').then(r => r.json()).then(j => { lib = F.library = j; if (F.named && F.named.enrich) F.named.enrich(j); if (F.suggest) F.suggest.refresh(); show() }).catch(() => { page.textContent = 'docs/library/library.json is missing' })
  show()

  function setOpen (open) { state.open = !!open; el.classList.toggle('open', state.open); if (state.open) show(); if (cm) setTimeout(() => cm.focus(), 0); return state.open }
  close.addEventListener('click', () => setOpen(false))
  el.addEventListener('mousedown', e => e.preventDefault())              // the keyboard stays in the editor
  page.addEventListener('click', e => {
    const s = e.target.closest('[data-insert]')
    if (!s || !cm) return
    if (state.tab === 'fonts') window.font(s.textContent); else cm.replaceSelection(s.dataset.insert)
    cm.focus()
  })
  if (F.suggest) F.suggest.changed = () => { if (state.tab === 'keys') show() }
  F.accent.onChange(hex => { for (const b of page.querySelectorAll('.c-accent button')) b.setAttribute('aria-pressed', String(b.style.background === `rgb(${F.accent.base255.join(', ')})`)); const own = page.querySelector('.c-accent input'); if (own) own.value = hex })
  // words in the code are prepared while you type, so they start at once
  let soon = 0
  const early = all => { if (!F.matter) return; const names = new Set((cm.getValue().match(/\b[a-z]\w*(?=\s*\()/g) || [])); for (const n of names) if (!n.startsWith('_')) F.matter.prepare(n, all === true) }
  if (cm) { cm.on('change', () => { clearTimeout(soon); soon = setTimeout(early, 250) }); setTimeout(() => early(true), 1500) }
  F.cheats = { toggle: open => setOpen(open === undefined ? !state.open : open), isOpen: () => state.open, redraw: () => show(), setSnaps: all => { snaps = all || {}; if (state.tab === 'keys') show() } }
})()
