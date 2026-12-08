// Hydra 0pent0cl0se reference: every word, searchable, offline. Ctrl+K or ref() opens it; ref('kaleid') searches.
// Type to search; Up / Down to move; Enter puts the example in your code; Esc closes.
// Sources: the long-set tools below, the F1 function list (app/functions.js), the library (docs/library/library.json)
// and your own sketch words (F5).
;(() => {
  'use strict'
  const F = window.__fungal || {}
  const cm = F.cm
  if (!cm) return
  const LONG = [
    ['drop', 'a sketch word on its own line: runs the whole sketch', 'files in sketches/ are words; F5 lists them', 'drop'],
    ['drop()', 'a sketch as an image you can keep changing', 'its @params fill in order; def keeps a default', 'drop(0.3, def).kaleid(4).out()'],
    ['media()', 'the media panel (F5): pictures, search, add, approve, remove; sliders for @params', 'drop files anywhere on the page to add them; Enter in the search runs the first sketch found', 'media()'],
    ['skull()', 'your own 3D model: drop an .obj file on the page', 'it is saved in models/ and drawn like the models of the kit; models/README.md', 'skull({ spread: 0.3, skin: 0.7 }).out()'],
    ['polygons', 'how many triangles a 3D look has: amanita({ polygons: 600 }), 0.2 = a fifth, "all"', 'few = faceted, low-poly, and lighter to draw; models are made again in the background, surfaces on a coarser grid', 'amanita({ polygons: 600 }).out()'],
    ['gills + Tab', 'any look with every setting by name', 'count, size, react ... 0 to 1; 3D looks also spin, tilt, distance', "settings('gills')"],
    ['Ctrl+Alt+Z', 'the image goes back to the run before that worked; Ctrl+Alt+Shift+Z forward', 'Ctrl+Z does the same outside the editor; in the editor it undoes typing', '// Ctrl+Alt+Z: back one run'],
    ['hands()', 'the camera follows your hands (MediaPipe, on this computer; nothing leaves the page)', 'hand.x hand.y (-1 to 1), hand.pinch, hand.open, hand.turn, hand.near, hand.seen; hand.left, hand.right; hands(false) stops', 'gills({ size: () => hand.pinch, spin: () => hand.x }).out()'],
    ['hands.show()', 'a small camera picture with the points of the hands, in a corner of the laptop screen', 'to check the tracking; hands.show(false) hides it; hands.camera("USB") picks a camera', 'hands.show()'],
    ['hand.cam', 'the camera picture as a source, mirrored', 'src(hand.cam)', 'src(hand.cam).kaleid(4).out(o1)'],
    ['hp + Tab', 'a hand number as a function', 'hx hy hp ho ht hn: () => hand.x, y, pinch, open, turn, near', 'gills({ size: hp })'],
    ['memory()', 'what is in use: browser memory, images on the graphics card, hidden outputs, 3D looks, videos', 'checked every minute: spare outputs given back, videos not shown for a minute paused; it warns if memory keeps growing', 'memory()'],
    ['runs()', 'the history of runs: every run that changed the image, with its time, kept in this browser', 'click one to run it again; runs.clear() forgets them', 'runs()'],
    ['Alt+1 … Alt+9', 'run one of the first nine sketches, with a crossfade', 'F5 shows their numbers', '// Alt+1 runs the first sketch in F5'],
    ['Resume the set', 'after a reload or a crash, the start screen runs your set again: outputs, sources, settings, projectors', 'if the graphics card resets, the page reloads and resumes by itself', '// Resume the set: a button on the start screen'],
    ["approve('word')", 'review a sketch added through the page: its code, what it reaches for, a preview in a sandbox', 'it runs only after you approve it', "approve('drop')"],
    ['prep()', 'the prep editor (F10): try code on the laptop only', 'Ctrl+Enter previews, Ctrl+Shift+Enter sends it live with a crossfade', 'prep()'],
    ['fadeTime', 'seconds of the crossfade when the prep editor, cycle() or autopilot change the image', 'fadeTime = 0: a cut', 'fadeTime = 4'],
    ['cycle([...], beats)', 'scenes in turn, like [] for numbers: sketch words, code, snapshots', 'Ctrl+] next, Ctrl+[ back; beats 0: only by hand; cycle() stops', "cycle(['drop', 'tunnel', 'gills().out()'], 8)"],
    ["mutate('word')", 'six variations of a sketch, on the laptop only', 'keep one and it becomes a new word; try live sends it with a crossfade', "mutate('drop')"],
    ['macro(n, min, max)', 'eight macro knobs, anywhere a number goes', 'right-click a knob, then move a MIDI knob, to link them', 'osc(macro(1, 4, 60), 0.1).out()'],
    ['autopilot(true, {...})', 'when you stop typing, it moves the parameters of your sketches and crossfades between them', 'after: seconds, every: beats, words: which sketches; any key takes over', "autopilot(true, { after: 90, every: 16, words: ['drop', 'tunnel'] })"],
    ['systemSound()', 'react to the computer\'s own sound', 'pick a screen or tab and tick "share audio" (Chrome, Edge)', 'systemSound()'],
    ['playlist([...])', 'play the files in sounds/ one after the other, and react to them', 'playlist() plays all; playlist.next() .prev() .stop(); { shuffle: true }', 'playlist()'],
    ['projector(n)', 'one projector window, or 2 or 3 side by side with soft overlaps', 'projector(false) closes them', 'projector(2)'],
    ['projector.setup()', 'corner pin and masks, in each projector window', 'drag corners; Shift+click mask points, Enter closes; S when done', 'projector.setup()'],
    ['projector.look({...}, n)', 'brightness, contrast, gamma, red, green, blue of one projector', 'leave n out for all', 'projector.look({ brightness: 0.9, gamma: 1.1 }, 1)'],
    ['projector.overlap(x)', 'how much neighbouring projectors overlap, 0 to 0.5', 'the soft edge is as wide as the overlap', 'projector.overlap(0.15)'],
    ['def', 'the default of any number, when you do not remember it', '', 'gills(def, 0.8)'],
    [".material('metal')", 'a 3D model in another material', 'stone bone wet metal glass lines; default = its own', "amanita().material('glass')"],
    ['accent(r, g, b)', 'the accent colour: a name, #hex, rgb(), 0..255 or 0..1 numbers', 'accent(def): no colour; accent(): electric blue', 'accent(255, 45, 85)']
  ].map(([call, what, params, example]) => ({ call, what, params, example, group: 'long sets' }))

  let items = LONG.slice()
  function collect () {
    const out = LONG.slice()
    // the F1 function list: [title, [[call, text]]] as written, or { title, items: [{ call, insert, params }] } once the cheatsheet has read it
    for (const g of F.functions || []) {
      const title = Array.isArray(g) ? g[0] : g && g.title
      const list = Array.isArray(g) ? g[1] : g && g.items
      if (!Array.isArray(list)) continue
      for (const e of list) {
        const call = Array.isArray(e) ? e[0] : e && (e.call || e.name)
        if (!call) continue
        const [what, ...rest] = String((Array.isArray(e) ? e[1] : e.params) || '').split('\n')
        out.push({ call: String(call), what, params: rest.join(' · '), example: String((!Array.isArray(e) && e.insert) || call), group: title })
      }
    }
    const lib = F.library && F.library.groups
    if (lib) for (const g of lib) for (const it of g.items) out.push({ call: it.call, what: it.what, params: it.params || '', example: it.example || it.call, group: g.title, thumb: g.prefix ? `docs/library/thumbs/${g.prefix}-${it.name}.jpg` : null })
    const sk = F.sketches && F.sketches.list
    if (sk) for (const s of Object.values(sk)) out.push({ call: s.word, what: s.head.about || 'your sketch', params: s.params.map(p => '$' + p.name + ' ' + p.def).join(', '), example: s.word, group: 'your sketches' })
    const seen = new Set()
    items = out.filter(it => { const k = it.call + '|' + it.group; if (seen.has(k)) return false; seen.add(k); return true })
  }

  const h = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n }
  const el = h('aside'); el.id = 'ref'; el.hidden = true; el.setAttribute('aria-label', 'reference')
  const input = h('input'); input.type = 'text'; input.placeholder = 'search every word: kaleid, sound, projector, mask…'; input.setAttribute('aria-label', 'search the reference')
  input.spellcheck = false; input.autocomplete = 'off'
  const count = h('span', 'r-count'), list = h('div', 'r-list'), bar = h('div', 'r-bar')
  const close = h('button', 'r-close', '×'); close.type = 'button'; close.title = 'close (Esc)'; close.setAttribute('aria-label', 'close')
  list.setAttribute('role', 'listbox')
  bar.append(input, count, close)
  el.append(bar, list)
  document.body.append(el)
  let shown = [], at = 0

  const norm = s => String(s).toLowerCase()
  function score (it, words) {
    let s = 0
    const call = norm(it.call), rest = norm(it.what + ' ' + it.params + ' ' + it.group)
    for (const w of words) {
      if (call.replace(/^\./, '').startsWith(w)) s += 10
      else if (call.includes(w)) s += 6
      else if (rest.includes(w)) s += 2
      else return 0
    }
    return s
  }
  function search () {
    const words = norm(input.value).split(/\s+/).filter(Boolean)
    shown = words.length ? items.map(it => [score(it, words), it]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]).map(x => x[1]).slice(0, 60) : items.filter(it => it.group === 'long sets')
    at = 0
    count.textContent = words.length ? `${shown.length}${shown.length === 60 ? '+' : ''} found` : 'long-set tools; type to search everything'
    draw()
  }
  function draw () {
    list.textContent = ''
    shown.forEach((it, i) => {
      const r = h('div', 'r-item' + (i === at ? ' on' : '')); r.setAttribute('role', 'option'); r.setAttribute('aria-selected', i === at)
      const txt = h('div', 'r-txt')
      txt.append(h('b', null, it.call), h('span', 'r-what', it.what))
      if (it.params) txt.append(h('span', 'r-params', it.params))
      if (it.example && it.example !== it.call) txt.append(h('code', null, it.example))
      txt.append(h('span', 'r-group', it.group))
      if (it.thumb) { const im = new Image(); im.alt = ''; im.src = it.thumb; im.loading = 'lazy'; im.onerror = () => im.remove(); r.append(im) }
      r.append(txt)
      r.addEventListener('mousemove', () => { if (at !== i) { at = i; mark() } })
      r.addEventListener('click', () => use(it))
      list.append(r)
    })
  }
  const mark = () => [...list.children].forEach((r, i) => { r.classList.toggle('on', i === at); r.setAttribute('aria-selected', i === at) })
  function use (it) {
    hide()
    const text = it.example || it.call
    cm.replaceSelection(text)
    cm.focus()
  }
  input.addEventListener('input', search)
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      at = Math.max(0, Math.min(shown.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1))); mark()
      const r = list.children[at]; if (r) r.scrollIntoView({ block: 'nearest' })
    } else if (e.key === 'Enter') { e.preventDefault(); if (shown[at]) use(shown[at]) } else if (e.key === 'Escape') { e.preventDefault(); hide() }
  })
  close.addEventListener('click', () => hide())
  function open (q) {
    collect()
    el.hidden = false
    if (typeof q === 'string') input.value = q
    search(); input.focus(); input.select()
    setTimeout(() => { if (!el.hidden) { input.focus(); input.select() } }, 0)   // after the key that opened it
  }
  function hide () { el.hidden = true; cm.focus() }
  window.ref = q => { open(q); return q ? 'searching ' + q : 'Ctrl+K: the reference' }
  F.ref = { open, hide, isOpen: () => !el.hidden, count: () => items.length }

  // Ctrl+K, before the kit's own keys
  const prev = F.onKeyFirst
  F.onKeyFirst = e => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.code === 'KeyK') { e.preventDefault(); if (!e.repeat) (el.hidden ? open() : hide()); return true }
    if (!el.hidden && el.contains(document.activeElement)) return e.key === 'Enter' || e.key === 'Escape'   // the search field keeps its keys
    return prev ? prev(e) : false
  }
})()
