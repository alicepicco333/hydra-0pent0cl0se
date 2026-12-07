// Hydra 0pent0cl0se: every look with its settings by name, so the code shows what each number does.
//   gills + Tab   ->  gills({ count: 0.5, size: 0.5, react: 0.5, spin: 0.06, tilt: -0.72, distance: 2.5, polygons: 'all', cut: false })
//   Tab on a call already written (gills(), gills(0.7), gills({ spin: 0.2 })) writes it out the same way, your values kept
//                     Tab again visits each number. The old way still works: gills(0.7, 0.4)
//   count, size, react ...  0 to 1, as always (react = how much the sound moves it)
//   spin      3D only: turns per second on its own (0 = still, minus = the other way)
//   tilt      3D only: looks down at it (plus) or up (minus), about -1.5 to 1.5
//   distance  3D only: how far the camera is; smaller = closer
//   polygons  3D looks: how many triangles: a number (2000), part of all (0.2), or 'all'. Few = faceted, low-poly,
//             and lighter to draw. The count shows in the corner once it is built.
//   material  3D models: 'own', 'stone', 'bone', 'wet', 'metal', 'glass' or 'lines' (the same as .material('metal'))
//   cut       the look alone, without its black background, to lay over something (the same as .cut()):
//             cut: true   cut: 0.5 (its size)   cut: { size: 0.5, x: -0.5, y: 0, turn: 0 }   false = not cut
//             hyphae().layer(amanita({ material: 'glass', cut: { size: 0.6, x: 0.4 } })).out()
//   Any setting takes a function too: gills({ size: () => a.fft[0] })
//   settings('gills') lists them with what they do.
// The names come from docs/library/library.json, the same as the sheet and the library PDF.
;(() => {
  'use strict'
  const F = window.__fungal || {}
  const VIEW = ['spin', 'tilt', 'distance']
  const VIEW_NOTE = { spin: 'turns on its own; 0 still, minus the other way', tilt: 'looks down (plus) or up (minus)', distance: 'camera distance; smaller is closer' }
  const EXTRA_NOTE = { polygons: "triangles: a number, 0..1 of all, or 'all'; few = faceted and lighter", material: "own stone bone wet metal glass lines", cut: 'true, a size, or { size, x, y, turn }: alone, to lay over something' }
  // material and cut, written in the call, are applied to the image as .material() and .cut()
  // polygons: 'all' (or nothing) = 0; 0..1 = part of all; above 1 = a count
  const polyOf = v => {
    if (typeof v === 'function') { try { v = v() } catch (e) { v = 0 } }
    v = Number(v)
    return !isFinite(v) || v <= 0 || v === 1 ? 0 : v < 1 ? Math.round(v * 1000) / 1000 : Math.round(v)
  }
  function setPoly (L, v) {
    if (!L || !(L.model || L.mesh)) return
    let p = polyOf(v)
    if (p > 1 && L.full && p >= L.full) p = 0                       // its whole count (as Tab writes it) = all
    if (p === (L.poly || 0)) return
    L.poly = p
    if (L.model && L.prep && L.fbo) L.prep()                    // built models are made again in the build worker
  }
  function finish (img, o, L) {
    if (o.material !== undefined && o.material !== null && L && L.model) img = img.material(o.material)
    const c = o.cut
    if (c === true) img = img.cut()
    else if (typeof c === 'number' || typeof c === 'function') img = img.cut(c)
    else if (Array.isArray(c)) img = img.cut(...c)
    else if (c && typeof c === 'object') img = img.cut(c.size, c.x, c.y, c.turn)
    return img
  }
  const looks = new Map()        // name -> { keys: [[key, note]], fn }
  const round = x => Math.round(x * 100) / 100
  const plain = o => o && typeof o === 'object' && Object.getPrototypeOf(o) === Object.prototype

  function wrap (name, keys, orig = window[name], set = true) {
    if (typeof orig !== 'function' || orig.named) return orig
    const L = orig.look && orig.look.view ? orig.look : null
    const named = function (...args) {
      if (args.length === 1 && plain(args[0])) {
        const o = args[0]
        const extra = ['cut'].concat(L && (L.model || L.mesh) ? ['polygons'] : [], L && L.model ? ['material'] : [])
        const wrong = Object.keys(o).filter(k => !keys.some(([q]) => q === k) && !(L && VIEW.includes(k)) && !extra.includes(k))
        if (wrong.length && F.report) F.report(`${name}: no setting ${wrong.join(', ')}; it has ${keys.map(k => k[0]).concat(L ? VIEW : [], extra).join(', ')}`)
        if (L) L.opt = o
        setPoly(L, o.polygons)
        return finish(orig(...keys.map(([k]) => o[k])), o, L)
      }
      if (L) { L.opt = null; setPoly(L, 0) }
      return orig(...args)
    }
    Object.assign(named, orig)
    named.named = true
    named.toString = () => orig.toString()
    if (set) window[name] = named
    looks.set(name, { keys, fn: orig })
    return named
  }
  const MODEL_KEYS = [['spread', 'whole to apart'], ['skin', '0 stone, 0.35 chrome, 0.7 x-ray, 1 particles'], ['react', 'how much the sound moves it']]

  // the settings of a look with their present defaults: [[key, value, note]]
  function settingsOf (name) {
    const l = looks.get(name)
    if (!l) return null
    const L = l.fn.look || {}
    const out = l.keys.map(([k, note], i) => [k, round(L.def && typeof L.def[i] === 'number' ? L.def[i] : 0.5), note])
    if (L.view) for (const k of VIEW) out.push([k, round(L.view[k] || (k === 'distance' ? 3 : 0)), VIEW_NOTE[k]])
    if (L.model || L.mesh) out.push(['polygons', L.tris ? Math.round(L.tris) : "'all'", EXTRA_NOTE.polygons])
    if (L.model) out.push(['material', "'own'", EXTRA_NOTE.material])
    if (L.view) out.push(['cut', false, EXTRA_NOTE.cut])
    return out
  }
  // the full call, with ${} spots for Tab; given values (from an example) go in their places
  function callOf (name, given = [], spots = true) {
    const s = settingsOf(name)
    if (!s) return null
    const v = (x, i) => (given[i] !== undefined && given[i] !== '_' && given[i] !== '' ? given[i] : String(x))
    return `${name}({ ` + s.map(([k, x], i) => `${k}: ${spots ? '${' + v(x, i) + '}' : v(x, i)}`).join(', ') + ' })'
  }
  const BS = String.fromCharCode(92)                             // a backslash
  // the pieces of an argument list or object at the top level: commas inside brackets or quotes do not split
  function split (s) {
    const out = []; let d = 0, q = '', cur = ''
    for (let i = 0; i < s.length; i++) {
      const c = s[i]
      if (q) { cur += c; if (c === BS) cur += s[++i] || ''; else if (c === q) q = ''; continue }
      if (c === '"' || c === "'" || c === '`') { q = c; cur += c; continue }
      if ('([{'.includes(c)) d++
      if (')]}'.includes(c)) d--
      if (c === ',' && d === 0) { out.push(cur.trim()); cur = '' } else cur += c
    }
    if (cur.trim()) out.push(cur.trim())
    return out
  }
  // where a call's bracket closes: from just after its '(' (quotes and inner brackets skipped); -1 if it does not
  function closeAt (s, i) {
    let d = 0, q = ''
    for (; i < s.length; i++) {
      const c = s[i]
      if (q) { if (c === BS) i++; else if (c === q) q = ''; continue }
      if (c === '"' || c === "'" || c === '`') { q = c; continue }
      if ('([{'.includes(c)) d++
      if (')]}'.includes(c)) { if (d === 0) return c === ')' ? i : -1; d-- }
    }
    return -1
  }
  // a call already written -> every setting by name, the values given kept:
  //   amanita()  amanita(0.3, 0.6)  amanita({ spin: 0.2 })  ->  amanita({ spread: 0.3, ..., spin: 0.2, ... })
  // with ${} spots for Tab, unless a value has its own braces (then it is written as it is)
  function fullCall (name, inner = '') {
    const s = settingsOf(name)
    if (!s) return null
    inner = inner.trim()
    const given = new Map(), extra = []
    if (inner.startsWith('{') && inner.endsWith('}')) {
      for (const p of split(inner.slice(1, -1))) {
        const m = p.match(/^['"]?([A-Za-z_$][\w$]*)['"]?\s*:\s*([\s\S]+)$/)
        if (m) given.set(m[1], m[2].trim()); else extra.push(p)
      }
    } else split(inner).forEach((a, i) => { if (a && a !== '_' && s[i]) given.set(s[i][0], a); else if (a && a !== '_') extra.push(a) })
    const keys = new Set(s.map(x => x[0]))
    for (const [k, v] of given) if (!keys.has(k)) extra.push(`${k}: ${v}`)       // not a setting: kept, so nothing typed is lost
    const vals = s.map(([k, x]) => [k, given.has(k) ? given.get(k) : String(x)])
    const spots = vals.every(([, v]) => !/[{}]|\$\{/.test(v)) && extra.every(v => !/\$\{/.test(v))
    return { code: `${name}({ ` + [...vals.map(([k, v]) => `${k}: ${spots && !/[{}]/.test(v) ? '${' + v + '}' : v}`), ...extra].join(', ') + ' })', raw: !spots }
  }
  // the look call around the cursor (or just before it) in the whole text: { name, inner, from, to } as text positions
  function callAt (text, at) {
    const re = /([A-Za-z_$][\w$]*)\s*\(/g
    let best = null, m
    while ((m = re.exec(text))) {
      if (m.index > at) break
      if (!looks.has(m[1]) || (m.index > 0 && /[\w$.]/.test(text[m.index - 1]))) continue
      const open = m.index + m[0].length, close = closeAt(text, open)
      if (close < 0 || at > close + 1) continue
      best = { name: m[1], inner: text.slice(open, close), from: m.index, to: close + 1 }  // the innermost one wins
    }
    return best
  }

  // 'gills(0.7, 0.4)' -> the same call by name; anything else stays as it is
  function nameExample (code) {
    const m = String(code).match(/^([a-z]\w*)\(/)
    if (!m || !looks.has(m[1])) return code
    let d = 0, cur = '', args = [], end = -1
    for (let i = m[0].length; i < code.length; i++) {
      const c = code[i]
      if ('([{'.includes(c)) d++
      if (')]}'.includes(c)) { if (d === 0) { args.push(cur.trim()); end = i; break } d-- }
      if (c === ',' && d === 0) { args.push(cur.trim()); cur = '' } else cur += c
    }
    if (end < 0) return code
    if (args.length === 1 && args[0].startsWith('{')) return code
    return callOf(m[1], args.filter((a, i) => a || i), false) + code.slice(end + 1)
  }

  window.settings = name => {
    name = typeof name === 'function' ? Object.keys(Object.fromEntries(looks)).find(k => window[k] === name) : name
    const s = settingsOf(name)
    if (!s) return `settings('gills'): the name of a look`
    return `${name}:\n` + s.map(([k, x, note]) => `  ${k}: ${x}   ${note}`).join('\n')
  }
  // a look made later (your own 3D models): its function with names, given back to be kept as a word
  const add = (name, fn, keys = MODEL_KEYS) => wrap(name, keys, fn, false)
  // the library (suggestions, Ctrl+K, F1, the sheet) shows every setting, not only the first three
  const SHORT = { spin: 'spin turning on its own', tilt: 'tilt looking down or up', distance: 'distance of the camera', polygons: "polygons a number, 0..1 of all, or 'all'", material: 'material own stone bone wet metal glass lines', cut: 'cut true, a size or { size, x, y, turn }' }
  function enrich (lib) {
    if (!lib || !lib.groups || !looks.size) return false
    for (const g of lib.groups) for (const it of g.items) {
      if (it.named || it.call.startsWith('.') || !looks.has(it.name)) continue
      const s = settingsOf(it.name), more = s.slice(looks.get(it.name).keys.length).map(([k]) => k)
      if (!more.length) continue
      it.named = true
      it.call = `${it.name}({ ${s.map(([k]) => k).join(', ')} })`
      it.params = (it.params ? it.params + ' · ' : '') + more.map(k => SHORT[k] || k).join(' · ')
      if (it.example) it.example = nameExample(it.example)
    }
    if (F.suggest && F.suggest.refresh) F.suggest.refresh()
    if (F.cheats && F.cheats.redraw) F.cheats.redraw()
    return true
  }
  F.named = { ready: null, has: n => looks.has(n), settings: settingsOf, call: callOf, fullCall, callAt, nameExample, add, enrich }
  F.named.ready = fetch('docs/library/library.json', { cache: 'no-store' }).then(r => r.json()).then(lib => {
    for (const g of lib.groups) {
      if (/^Libraries|^Strudel/.test(g.title)) continue
      for (const it of g.items) {
        if (it.call.startsWith('.') || !it.params || looks.has(it.name)) continue
        const keys = it.params.split(' · ').map(p => { const i = p.indexOf(' '); return [p.slice(0, i), p.slice(i + 1)] })
        if (keys.every(([k]) => /^[a-z]\w*$/.test(k))) wrap(it.name, keys)
      }
    }
    enrich(F.library)
    return looks.size
  }).catch(e => { if (F.report) F.report('named settings: ' + (e.message || e)) })
})()
