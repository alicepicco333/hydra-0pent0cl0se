// Hydra 0pent0cl0se inline sliders: slider(value, min, max, step) anywhere a number goes.
//   gills(slider(60, 4, 200)).out()
//   .modulate(noise(3), slider(0.1, 0, 0.5))
// Run the code and a slider appears in the line, right after the call. Dragging changes the value live
// (Hydra reads it every frame: no re-run, no melt) and writes the new number into the code, so the code
// always shows the current value and survives a reload.
// slider() returns a function. To mix it with the sound, give it a name first:
//   size = slider(0.4, 0.1, 0.8)
//   gills(60, () => size() + a.fft[0] * 0.1).out()
// pick() and toggle() work the same way, with buttons instead of a slider:
//   kaleid(pick(6, 3, 6, 12))    buttons 3 6 12; 6 is chosen. A click writes the new choice as the first number
//   .invert(toggle(0))           off / on (0 or 1);  toggle(0, 1, 5): 1 or 5
;(() => {
  'use strict'

  const F = window.__fungal || {}
  const cm = F.cm
  if (!cm) { console.warn('sliders: editor not found'); return }

  const live = new Map()      // id -> { value, min, max, step, widget, valueMark, writable }
  const pending = new Map()   // id -> where its widget and number go, found before the code runs
  let counter = 0

  const NUMBER = /^\s*-?(\d+\.?\d*|\.\d+)(e-?\d+)?\s*$/i

  // position in the document of character `idx` of a code string that starts at `from`
  function posAt (from, code, idx) {
    const head = code.slice(0, idx)
    const nl = head.lastIndexOf('\n')
    if (nl < 0) return { line: from.line, ch: from.ch + idx }
    return { line: from.line + head.split('\n').length - 1, ch: idx - nl - 1 }
  }
  const index = p => cm.indexFromPos(p)

  // Called by the kit before it runs code: give every slider( pick( toggle( call an id and remember where it is.
  F.preprocess = (code, from) => {
    const re = /(^|[^\w$.])(slider|pick|toggle)\s*\(/g
    const found = []
    let m
    while ((m = re.exec(code))) {
      const kind = m[2]
      const start = m.index + m[1].length
      const lineStart = code.lastIndexOf('\n', start) + 1
      if (code.slice(lineStart, start).includes('//')) continue          // in a comment
      const open = m.index + m[0].length
      let depth = 1, i = open, argEnd = -1, quote = null
      for (; i < code.length; i++) {
        const c = code[i]
        if (quote) { if (c === quote && code[i - 1] !== '\\') quote = null; continue }
        if (c === '"' || c === "'" || c === '`') { quote = c; continue }
        if (c === '(' || c === '[' || c === '{') depth++
        else if (c === ')' || c === ']' || c === '}') { if (--depth === 0) break }
        else if (c === ',' && depth === 1 && argEnd < 0) argEnd = i
      }
      if (depth !== 0) continue                                          // unfinished call: let eval report it
      if (argEnd < 0) argEnd = i
      // a number, or nothing: slider() gets its value written in, so a rerun keeps what you dragged
      const first = code.slice(open, argEnd)
      found.push({ kind, start, open, argEnd, close: i, writable: NUMBER.test(first) || first.trim() === '' })
    }
    if (!found.length) return code

    // this run replaces the sliders that were already in the same piece of code
    const a = index(from), b = index(posAt(from, code, code.length))
    for (const [id, s] of live) {
      const r = s.widget && s.widget.find()
      if (!r || (index(r) >= a && index(r) <= b)) remove(id)
    }

    let out = code
    for (let k = found.length - 1; k >= 0; k--) {
      const f = found[k]
      const id = 'sl' + (++counter)
      pending.set(id, {
        argFrom: posAt(from, code, f.open), argTo: posAt(from, code, f.argEnd),
        after: posAt(from, code, f.close + 1), writable: f.writable
      })
      out = out.slice(0, f.start) + `__${f.kind}('${id}', ` + out.slice(f.open)
    }
    return out
  }

  // steps are powers of ten (1, 0.1, 0.01 ...), about 100 to 1000 of them across the range,
  // so the number written back reads like one you would type: 0.25, not 0.250
  function niceStep (min, max) {
    const range = Math.abs(max - min) || 1
    if (Number.isInteger(min) && Number.isInteger(max) && range >= 20) return 1
    const raw = range / 100, p = 10 ** Math.floor(Math.log10(raw))
    return raw / p >= 5 ? p * 10 : p
  }
  const decimals = step => (step >= 1 ? 0 : Math.min(4, Math.ceil(-Math.log10(step) - 1e-9)))
  // always the same number of decimals (0.40, 0.41 ...), so the number keeps its width while you drag
  // and the slider after it does not move sideways
  const fmt = (v, step) => (+v).toFixed(decimals(step))

  // what slider(...) runs as, after the rewrite above
  window.__slider = (id, value = 0.5, min = 0, max = 1, step) => {
    let s = live.get(id)
    if (!s) {
      value = Number(value); min = Number(min); max = Number(max)
      if (!isFinite(value)) value = 0
      if (!isFinite(min)) min = 0
      if (!isFinite(max) || max === min) max = min + 1
      const st = step > 0 ? Number(step) : niceStep(min, max)
      s = { id, kind: 'slider', value, min, max, step: st }
      live.set(id, s)
      const p = pending.get(id)
      pending.delete(id)
      if (p) makeWidget(s, p)
    }
    return reader(s)
  }
  // the function a call gives to Hydra; __live lets a look show where the music pushes it (the blue mark)
  function reader (s) {
    const fn = () => s.value
    fn.__live = v => { if (s.input && s.input.setLive) { s.liveAt = performance.now(); s.input.setLive(v) } }
    return fn
  }
  // a mark nobody updates any more (the look stopped, or the slider went elsewhere) is hidden
  setInterval(() => {
    const now = performance.now()
    for (const s of live.values()) if (s.liveAt && now - s.liveAt > 500) { s.liveAt = 0; s.input.setLive(null) }
  }, 250)

  // what pick(...) and toggle(...) run as: buttons after the call, the chosen one written as the first number
  window.__pick = (id, value, ...options) => {
    let s = live.get(id)
    if (!s) {
      if (!options.length) options = [value === undefined ? 0 : value]
      const chosen = options.some(o => o === value) ? value : options[0]
      s = { id, kind: 'pick', value: chosen, options, labels: options.map(String) }
      live.set(id, s)
      const p = pending.get(id)
      pending.delete(id)
      if (p) makeChoice(s, p)
    }
    return reader(s)
  }
  window.__toggle = (id, value, off = 0, on = 1) => {
    let s = live.get(id)
    if (!s) {
      const plain = off === 0 && on === 1
      s = { id, kind: 'toggle', value: value === on ? on : off, options: [off, on], labels: plain ? ['off', 'on'] : [String(off), String(on)] }
      live.set(id, s)
      const p = pending.get(id)
      pending.delete(id)
      if (p) makeChoice(s, p)
    }
    return reader(s)
  }
  // typed directly without running through the kit (for example from a scene file loaded another way)
  window.slider = (value = 0.5) => () => value
  window.pick = (value, ...options) => () => (value === undefined ? options[0] : value)
  window.toggle = (value = 0) => () => value

  // the widget is an <fs-slider> (app/ui.js): drag anywhere, Shift = fine, double-click = the value it started with
  function makeWidget (s, p) {
    const wrap = document.createElement('span')
    wrap.className = 'cm-slider'
    const input = document.createElement('fs-slider')
    input.setAttribute('aria-label', 'slider')
    input.min = Math.min(s.min, s.max); input.max = Math.max(s.min, s.max)
    input.step = s.step; input.value = s.value
    input.defaultValue = s.value
    wrap.appendChild(input)
    s.input = input
    s.writable = p.writable
    s.valueMark = cm.markText(p.argFrom, p.argTo, { inclusiveLeft: true, inclusiveRight: true, clearWhenEmpty: false })
    // the browser, not CodeMirror, must get the mouse events, or the slider cannot be dragged
    wrap.setAttribute('cm-ignore-events', 'true')
    s.widget = cm.setBookmark(p.after, { widget: wrap, insertLeft: true, handleMouseEvents: false })
    // the image follows every move (Hydra reads s.value each frame); the number in the code is the readout:
    // it follows about 20 times a second while you drag, and exactly when you let go
    let timer = null, last = 0
    input.addEventListener('input', () => {
      s.value = input.valueAsNumber
      clearTimeout(timer)
      const wait = 50 - (performance.now() - last)
      if (wait <= 0) { last = performance.now(); writeBack(s) } else timer = setTimeout(() => { last = performance.now(); writeBack(s) }, wait)
    })
    input.addEventListener('change', () => { clearTimeout(timer); s.value = input.valueAsNumber; writeBack(s); setTimeout(() => cm.focus(), 0) })
  }

  // buttons for pick() and toggle(): one per choice, the chosen one in blue. A click never takes the keys from the code.
  function makeChoice (s, p) {
    const wrap = document.createElement('span')
    wrap.className = 'cm-pick'
    wrap.setAttribute('role', 'group')
    wrap.setAttribute('aria-label', s.kind)
    s.buttons = s.options.map((o, i) => {
      const b = document.createElement('button')
      b.type = 'button'
      b.className = 'cm-opt'
      b.textContent = s.labels[i]
      b.addEventListener('mousedown', e => e.preventDefault())
      b.addEventListener('click', () => { s.value = o; paintChoice(s); writeBack(s); setTimeout(() => cm.focus(), 0) })
      wrap.appendChild(b)
      return b
    })
    paintChoice(s)
    s.writable = p.writable
    s.valueMark = cm.markText(p.argFrom, p.argTo, { inclusiveLeft: true, inclusiveRight: true, clearWhenEmpty: false })
    wrap.setAttribute('cm-ignore-events', 'true')
    s.widget = cm.setBookmark(p.after, { widget: wrap, insertLeft: true, handleMouseEvents: false })
  }
  function paintChoice (s) {
    s.buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(s.options[i] === s.value)))
  }

  function writeBack (s) {
    if (!s.writable || !s.valueMark) return
    const r = s.valueMark.find()
    if (!r) return
    const text = s.kind === 'slider' ? fmt(s.value, s.step) : typeof s.value === 'number' ? String(s.value) : JSON.stringify(s.value)
    if (cm.getRange(r.from, r.to).trim() === text) return
    cm.replaceRange(text, r.from, r.to, '*slider')          // '*': all the drags merge into one undo step
  }

  function remove (id) {
    const s = live.get(id)
    if (!s) return
    if (s.widget) s.widget.clear()
    if (s.valueMark) s.valueMark.clear()
    live.delete(id)
  }

  // drop sliders whose call was deleted or replaced (a new scene, Ctrl+Z, editing the line)
  cm.on('changes', (_, changes) => {
    if (changes.every(c => c.origin === '*slider')) return
    for (const [id, s] of live) {
      const r = s.valueMark && s.valueMark.find()
      const w = s.widget && s.widget.find()
      if (!r || !w) { remove(id); continue }
      const before = cm.getRange({ line: r.from.line, ch: Math.max(0, r.from.ch - 12) }, r.from)
      if (!/(slider|pick|toggle)\s*\(\s*$/.test(before)) remove(id)
    }
  })

  F.sliders = live
})()
