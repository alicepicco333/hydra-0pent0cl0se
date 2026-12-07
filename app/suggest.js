// Hydra 0pent0cl0se suggestions: words while you type. Tab takes one, up and down choose, Escape closes.
//   suggest(false)  suggest(true)  suggest() = the other one.  F7 does the same. Kept in this browser.
;(() => {
  'use strict'
  const F = window.__fungal || {}
  const cm = F.cm
  if (!cm) return
  const KEY = '0pent0cl0se.suggest', MAX = 8
  let on = true
  try { on = window.localStorage.getItem(KEY) !== 'off' } catch (e) { /* private mode */ }
  const box = document.createElement('div')
  box.id = 'suggest'; box.hidden = true; box.setAttribute('role', 'listbox'); box.setAttribute('aria-label', 'suggestions')
  document.body.append(box)
  const proto = window.solid().constructor.prototype
  // Hydra's own words and what goes in their brackets
  const CALL = { osc: 'frequency, sync, offset', noise: 'scale, offset', voronoi: 'scale, speed, blending', shape: 'sides, radius, smoothing', gradient: 'speed', solid: 'r, g, b, a', src: 'o0', out: 'o0', render: 'o0', rotate: 'angle, speed', scale: 'amount, x, y', pixelate: 'x, y', repeat: 'x, y', kaleid: 'sides', scroll: 'x, y', scrollX: 'x, speed', scrollY: 'y, speed', modulate: 'image, amount', modulateScale: 'image, amount', modulateRotate: 'image, amount', modulateKaleid: 'image, sides', modulatePixelate: 'image, amount', modulateHue: 'image, amount', modulateRepeat: 'image, x, y', add: 'image, amount', sub: 'image, amount', layer: 'image', blend: 'image, amount', mult: 'image, amount', diff: 'image', mask: 'image', luma: 'threshold, tolerance', thresh: 'threshold, tolerance', color: 'r, g, b', saturate: 'amount', hue: 'hue', colorama: 'amount', posterize: 'bins, gamma', contrast: 'amount', brightness: 'amount', invert: 'amount', shift: 'r, g, b, a' }
  const TOOLS = ['word', 'turn', 'slider', 'pick', 'toggle', 'fit', 'pulse', 'phase', 'accent', 'suggest', 'font', 'blackout', 'projector', 'timer', 'rec', 'shot', 'res', 'limiter', 'hush', 'view', 'size', 'clip', 'help', 'library', 'midi', 'knob', 'tap', 'snap', 'recall']
  let words = [], methods = []
  function collect () {
    const call = new Map()
    for (const g of (F.library || { groups: [] }).groups) for (const it of g.items) call.set((it.call.startsWith('.') ? '.' : '') + it.name, (it.call.match(/\((.*)\)/) || [])[1] || '')
    const src = new Set([...Object.keys(CALL).filter(k => typeof window[k] === 'function' && !(k in Object.prototype)), ...(window.fungi || []), ...TOOLS, ...[...call.keys()].filter(k => k[0] !== '.')])
    const named = k => F.named && F.named.has(k) ? `{ ${F.named.settings(k).map(s => s[0]).join(', ')} }` : ''   // your own models: every setting
    words = [...src].filter(k => typeof window[k] === 'function').sort().map(k => ({ k, args: call.get(k) !== undefined ? call.get(k) : CALL[k] || named(k) }))
    // the hundreds of colour-space and swizzle names only when an underscore is typed
    methods = Object.getOwnPropertyNames(proto).filter(k => k !== 'constructor' && !/^([rgba]{1,4}|[xyzw]{1,4})$/.test(k) && k[0] !== '_').sort().map(k => ({ k, args: call.get('.' + k) !== undefined ? call.get('.' + k) : CALL[k] || '', rare: k.includes('_') }))
  }
  let list = [], at = 0, moved = false, part = null
  const close = () => { if (!box.hidden) { box.hidden = true; list = [] } }
  function here () {
    if (cm.somethingSelected()) return null
    const cur = cm.getCursor(), type = cm.getTokenTypeAt(cur) || ''
    if (/comment|string/.test(type)) return null
    const m = cm.getLine(cur.line).slice(0, cur.ch).match(/(\.?)([A-Za-z_]\w*)?$/)
    if (!m || !m[0]) return null
    const word = m[2] || '', before = cm.getLine(cur.line).slice(0, cur.ch - m[0].length)
    if (m[1] && /(\d|\b(a|mic|Math|window|time))$/.test(before)) return null                 // 0.5, a.fft, Math.sin
    if (m[1] ? false : word.length < 2) return null
    return { dot: !!m[1], word, from: { line: cur.line, ch: cur.ch - word.length }, to: cur }
  }
  function find (p) {
    const w = p.word.toLowerCase(), all = p.dot ? methods : words
    if (!all.length) collect()
    const start = [], mid = []
    for (const x of (p.dot ? methods : words)) {
      if (x.rare && !w.includes('_')) continue
      const k = x.k.toLowerCase()
      if (k.startsWith(w)) start.push(x); else if (w.length > 1 && k.includes(w)) mid.push(x)
    }
    if (p.dot && !w) { const first = ['out', 'add', 'modulate', 'layer', 'blend', 'mult', 'rotate', 'scale']; return first.map(k => methods.find(x => x.k === k)).filter(Boolean) }
    start.sort((a, b) => a.k.length - b.k.length)
    return start.concat(mid).slice(0, MAX)
  }
  function paint () {
    box.textContent = ''
    list.forEach((x, i) => {
      const r = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span')
      r.setAttribute('role', 'option'); r.setAttribute('aria-selected', String(i === at))
      b.textContent = x.k; s.textContent = x.args
      r.append(b, s); r.addEventListener('mousedown', e => { e.preventDefault(); at = i; take() }); box.append(r)
    })
    const c = cm.charCoords(part.from, 'window')
    box.hidden = false
    const h = box.offsetHeight, w = box.offsetWidth
    box.style.left = Math.max(4, Math.min(c.left, window.innerWidth - w - 4)) + 'px'
    box.style.top = (c.bottom + 8 + h > window.innerHeight ? c.top - h - 8 : c.bottom + 8) + 'px'
  }
  function open () {
    part = on ? here() : null
    if (!part) return close()
    list = find(part)
    if (!list.length || (list.length === 1 && list[0].k === part.word)) return close()
    at = 0; moved = false
    paint()
  }
  function take () {
    const x = list[at], cur = cm.getCursor()
    if (!x || !part) return
    const open = cm.getLine(cur.line)[cur.ch] === '('
    cm.replaceRange(x.k + (open ? '' : '()'), part.from, cur, '+suggest')
    cm.setCursor({ line: part.from.line, ch: part.from.ch + x.k.length + (open || x.args ? 1 : 2) })
    close(); cm.focus()
    if (F.named && F.named.has(x.k) && F.snippets && F.snippets.fullCall) F.snippets.fullCall()   // a look: every setting, as with Tab
  }
  const when = f => () => (box.hidden ? window.CodeMirror.Pass : f())
  const step = d => when(() => { at = (at + d + list.length) % list.length; moved = true; paint() })
  cm.addKeyMap({
    Up: step(-1), Down: step(1), Esc: when(close),
    Tab: when(() => { const s = F.snippets && F.snippets.has && F.snippets.has(part.word); if (s && !moved && !part.dot) { close(); return window.CodeMirror.Pass } take() }),
    Enter: when(() => { if (!moved) { close(); return window.CodeMirror.Pass } take() })
  })
  cm.on('inputRead', (c, e) => { if (e.origin === '+input' && /[\w.]$/.test(e.text.join(''))) open(); else close() })
  cm.on('change', (c, e) => { if (e.origin === '+delete' && !box.hidden) open(); else if (!/^\+(input|delete|suggest)/.test(e.origin || '')) close() })
  cm.on('cursorActivity', () => { if (box.hidden) return; const p = here(); if (!p || p.from.line !== part.from.line || p.from.ch !== part.from.ch) close() })
  cm.on('blur', close); cm.on('scroll', close)
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey) { if (e.key === 'Enter') close() }
    if (e.code === 'F7' && !e.ctrlKey && !e.altKey && !e.shiftKey) { e.preventDefault(); if (!e.repeat) window.suggest() }
  }, true)
  window.suggest = x => {
    on = x === undefined ? !on : !!x
    if (!on) close()
    try { window.localStorage.setItem(KEY, on ? 'on' : 'off') } catch (e) { /* private mode */ }
    if (F.suggest.changed) F.suggest.changed(on)
    return 'suggestions ' + (on ? 'on' : 'off')
  }
  F.suggest = { isOn: () => on, refresh: collect, changed: null }
})()
