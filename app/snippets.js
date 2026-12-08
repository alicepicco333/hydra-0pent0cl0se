// Hydra 0pent0cl0se snippets: type a short word, press Tab, and it becomes a piece of code.
//   ff + Tab    ->  () => a.fft[0]            the 0 is selected: type 2 for a.fft[2]
//   ff1 + Tab   ->  () => a.fft[1]            any bin: ff0, ff1, ff2 ...
//   sin1 + Tab  ->  () => 0.5 + 0.5 * Math.sin(time * 1)
// Tab again jumps to the next number to change; Escape or moving away ends it. Tab after any other word
// indents as before. The cheatsheet lists them all (click one to insert it).
// Your own, kept in this browser:  snippet('wob', '() => Math.sin(time * ${4}) * 0.1')   ${...} = a spot Tab visits
//   snippet('wob', null) removes it.
;(() => {
  'use strict'

  const F = window.__fungal || {}
  const cm = F.cm
  if (!cm || !window.CodeMirror) { console.warn('snippets: editor not found'); return }

  // [word, code with ${spots}, what it is]
  const BUILT_IN = [
    ['ff', '() => a.fft[${0}]', 'a bin of the sound as a moving number (0 = bass)'],
    ['hx', '() => hand.x', 'where your hand is, left to right (-1 to 1); hands() first'], ['hy', '() => hand.y', 'where your hand is, down to up (-1 to 1)'],
    ['hp', '() => hand.pinch', 'thumb and index: 0 apart, 1 touching'], ['ho', '() => hand.open', 'the hand: 0 fist, 1 open'],
    ['ht', '() => hand.turn', 'the hand tilted left or right (-1 to 1)'], ['hn', '() => hand.near', 'the hand: 0 far, 1 close to the camera'],
    ['ffs', '() => a.fft[${0}] * ${0.1}', 'a bin, made smaller'],
    ['sin', '() => Math.sin(time)', 'a slow wave, -1 to 1'],
    ['sin1', '() => 0.5 + 0.5 * Math.sin(time * ${1})', 'a wave from 0 to 1, for look parameters'],
    ['cos', '() => Math.cos(time)', 'the same wave, a quarter turn later'],
    ['sl', 'slider()', 'a slider, 0 to 1'],
    ['slr', 'slider(${0.5}, ${0}, ${1})', 'a slider with its own range'],
    ['pk', 'pick(${3}, 3, 6, 12)', 'buttons: pick one'],
    ['tg', 'toggle(${0})', 'off / on buttons'],
    ['fit', 'fit(${f1}, ${1}, ${100})', 'a 0 to 1 value to a Hydra range'],
    ['pu', 'pulse()', '1 on each beat, then falls'],
    ['ph', 'phase(${4})', '0 to 1 over 4 beats'],
    ['kn', 'knob(${21})', 'a MIDI knob, 0 to 1'],
    ['md', '.modulate(noise(${3}), ${0.1})', 'warp the image with noise'],
    ['ml', '.melt().out()', 'dissolve in, to the screen']
  ]
  const KEY = '0pent0cl0se.snippets'
  let own = {}
  try { own = JSON.parse(localStorage.getItem(KEY) || 'null') || {} } catch (e) { own = {} }
  const table = () => {
    const t = new Map(BUILT_IN.map(([k, code, note]) => [k, { code, note, own: false }]))
    for (const [k, code] of Object.entries(own)) t.set(k, { code, note: 'yours', own: true })
    return t
  }

  // '${0}' marks a spot: returns the plain text and where the spots are
  function parse (code) {
    let text = ''
    const spots = []
    const re = /\$\{([^}]*)\}/g
    let last = 0, m
    while ((m = re.exec(code))) {
      text += code.slice(last, m.index)
      spots.push([text.length, text.length + m[1].length])
      text += m[1]
      last = m.index + m[0].length
    }
    return { text: text + code.slice(last), spots }
  }
  const plain = code => parse(code).text

  // ---------- the active snippet: its spots, visited with Tab ----------
  let active = null                 // { marks: [TextMarker], i, end: Bookmark }
  function finish (toEnd) {
    if (!active) return
    const end = active.end.find()
    active.marks.forEach(m => m.clear())
    active.end.clear()
    active = null
    if (toEnd && end) cm.setCursor(end)
  }
  function visit (i) {
    while (active && i < active.marks.length) {
      const r = active.marks[i].find()
      if (r) { active.i = i; cm.setSelection(r.from, r.to); return true }
      i++
    }
    return false
  }

  function expand (word, from, to) {
    const nb = word.match(/^ff(s?)(\d+)$/)                  // ff3, ffs3: the bin is already in the word
    const look = F.named && F.named.has(word) && { code: F.named.call(word) }       // gills + Tab: the look with every setting by name
    const s = table().get(word) || (nb && { code: `() => a.fft[${+nb[2]}]` + (nb[1] ? ' * ${0.1}' : '') }) || look
    return put(s, from, to)
  }
  // writes a snippet over from..to and visits its spots; raw: no spots, the text as it is
  function put (s, from, to) {
    if (!s) return false
    finish(false)
    const { text, spots } = s.raw ? { text: s.code, spots: [] } : parse(s.code)
    cm.replaceRange(text, from, to, '+snippet')
    const start = cm.indexFromPos(from)
    const pos = n => cm.posFromIndex(start + n)
    if (spots.length) {
      active = {
        i: 0,
        marks: spots.map(([a, b]) => cm.markText(pos(a), pos(b), { className: 'cm-spot', inclusiveLeft: true, inclusiveRight: true, clearWhenEmpty: false })),
        end: cm.setBookmark(pos(text.length))
      }
      visit(0)
    } else {
      cm.setCursor(pos(text.length))
    }
    return true
  }

  // the word just before the cursor, when nothing is selected
  function wordBefore () {
    if (cm.somethingSelected()) return null
    const cur = cm.getCursor()
    const m = cm.getLine(cur.line).slice(0, cur.ch).match(/[A-Za-z_$][\w$]*$/)
    return m ? { word: m[0], from: { line: cur.line, ch: cur.ch - m[0].length }, to: cur } : null
  }

  // a look's call around the cursor, already written (amanita(), amanita(0.3), amanita({ spin: 0.2 })): every setting
  function fullCall () {
    if (!F.named || !F.named.callAt || cm.somethingSelected()) return false
    const cur = cm.getCursor()
    if (!cm.getLine(cur.line).slice(0, cur.ch).trim()) return false      // Tab at the start of a line still indents
    const c = F.named.callAt(cm.getValue(), cm.indexFromPos(cur))
    if (!c) return false
    return put(F.named.fullCall(c.name, c.inner), cm.posFromIndex(c.from), cm.posFromIndex(c.to))
  }

  cm.addKeyMap({
    Tab (c) {
      const w = wordBefore()
      // a snippet word just typed (ff1, sin1, your own) goes first, also inside a look's call and its Tab stops
      if (w && !(F.named && F.named.has(w.word)) && (table().has(w.word) || /^ffs?\d+$/.test(w.word)) && expand(w.word, w.from, w.to)) return
      if (active) { if (!visit(active.i + 1)) finish(true); return }
      if (fullCall()) return
      if (w && expand(w.word, w.from, w.to)) return
      return window.CodeMirror.Pass                     // anything else: Tab indents as before
    },
    'Shift-Tab' (c) {
      if (active && active.i > 0) { visit(active.i - 1); return }
      return window.CodeMirror.Pass
    },
    Esc (c) {
      if (active) { finish(false); return }
      return window.CodeMirror.Pass
    }
  })
  // moving out of the snippet, or running code, ends it
  cm.on('cursorActivity', () => {
    if (!active) return
    const end = active.end.find(), first = active.marks[0].find()
    const cur = cm.getCursor()
    if (!end || !first) { finish(false); return }
    const i = cm.indexFromPos(cur)
    const startLine = cm.posFromIndex(cm.indexFromPos(first.from) - 200)
    if (cur.line < startLine.line || i > cm.indexFromPos(end)) finish(false)
  })

  // ---------- your own snippets ----------
  function snippet (word, code) {
    word = String(word || '').trim()
    if (!/^[A-Za-z_$][\w$]*$/.test(word)) return 'snippet(word, code): the word is letters and digits, like wob'
    if (code === null || code === undefined) delete own[word]
    else own[word] = String(code)
    try { localStorage.setItem(KEY, JSON.stringify(own)) } catch (e) { /* private mode: kept until reload */ }
    return code == null ? `${word} removed` : `${word} + Tab -> ${plain(own[word])}`
  }

  F.snippets = {
    has: word => table().has(word) || /^ffs?\d+$/.test(word) || !!(F.named && F.named.has(word)),
    list: () => [...table()].flatMap(([word, s]) => [{ word, code: plain(s.code), note: s.note, own: s.own }, ...(word === 'ff' ? [{ word: 'ff1', code: '() => a.fft[1]', note: 'the same, with the bin in the word: ff0 to ff11', own: false }] : [])]),
    expand: word => { const c = cm.getCursor(); return expand(word, c, c) },
    fullCall
  }
  window.snippet = snippet
})()
