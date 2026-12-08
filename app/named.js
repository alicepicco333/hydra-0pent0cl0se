// Hydra 0pent0cl0se: every look with its settings by name, so the code shows what each number does.
//   amanita + Tab  ->  every setting by name, one group per line, a short note beside the less obvious ones:
//     amanita({
//       spread: 0, skin: 0.02,                                 // spread whole to apart · skin 0 stone, 0.35 chrome ...
//       spin: 0.15, tilt: -0.1, distance: 3, x: 0, y: 0, scale: 1,  // x, y -1 to 1 · scale 1 = as it is
//       material: 'own', color: 'own', light: 0.5, fog: 0,     // material own stone bone wet metal glass lines ...
//       react: 0.5, listen: 'bass',                            // listen 'bass' 'mid' 'high' 'all' or a band 0 to 11
//       polygons: 'all', cut: false                            // polygons a number, 0..1 of all, or 'all' ...
//     }).out()
//   Tab again visits each value. Tab on a call already written (amanita(), amanita(0.3), amanita({ spin: 0.2 }))
//   writes it out the same way, your values kept. The old way still works: amanita(0.3, 0.6)
// Every 3D look has the same settings after its own shape settings (count, size, spread, skin ...: 0 to 1):
//   move      spin (turns on its own), tilt (looks down or up), distance (camera), x, y (-1 to 1), scale (1 = as it is)
//   surface   material ('own' stone bone wet metal glass lines), color ('own', 'blue' = the accent, 'red', '#ff3300',
//             [1, 0.2, 0]), light (0.5 as it is), fog (0 none to 1 thick)
//   sound     react (how much the sound moves it), listen ('bass', 'mid', 'high', 'all', or one band 0 to 11)
//   detail    polygons (a number, 0..1 of all, or 'all': triangles of models and surfaces, points of particles),
//             cut (true, a size, or { size, x, y, turn }: alone, to lay over something, the same as .cut())
//   Models get fog and material in 3D; the other 3D looks get them on their picture.
//   Any setting takes a function too: gills({ size: () => a.fft[0], color: () => hand.open > 0.5 ? 'red' : 'own' })
//   settings('gills') lists them with what they do.
// The names come from docs/library/library.json, the same as the sheet and the library PDF.
;(() => {
  'use strict'
  const F = window.__fungal || {}
  // every 3D look has the same settings after its own shape settings, in groups: Tab writes one group per line
  const GROUPS = [
    ['move', ['spin', 'tilt', 'distance', 'x', 'y', 'scale']],
    ['surface', ['material', 'color', 'light', 'fog']],
    ['sound', ['react', 'listen']],
    ['detail', ['polygons', 'cut']]
  ]
  const SHARED = GROUPS.flatMap(g => g[1])
  const NOTE = {
    spin: 'turns on its own; 0 still, minus the other way', tilt: 'looks down (plus) or up (minus)', distance: 'camera distance; smaller is closer',
    x: 'left -1 to right 1', y: 'down -1 to up 1', scale: '1 as it is, 2 twice as large',
    material: 'own stone bone wet metal glass lines', color: "'own', 'blue' (the accent), a colour: 'red', '#ff3300', [1, 0.2, 0]",
    light: '0.5 as it is; 0 dark, 1 bright', fog: '0 none to 1 thick',
    react: 'how much the sound moves it', listen: "'bass', 'mid', 'high', 'all', or one band 0 to 11",
    polygons: "a number, 0..1 of all, or 'all'; few = faceted and lighter", cut: 'true, a size, or { size, x, y, turn }: alone, to lay over something'
  }
  const LINE_NOTE = {                  // beside each line of the call, only what is not obvious
    move: 'x, y -1 to 1 · scale 1 = as it is',
    surface: "material stone bone wet metal glass lines · color 'blue' 'red' '#ff3300'",
    sound: "listen 'bass' 'mid' 'high' 'all' or a band 0 to 11",
    detail: "polygons a number, 0..1 of all, or 'all' · cut true or { size, x, y, turn }"
  }
  // polygons: 'all' (or nothing) = 0; 0..1 = part of all; above 1 = a count
  const polyOf = v => {
    if (typeof v === 'function') { try { v = v() } catch (e) { v = 0 } }
    v = Number(v)
    return !isFinite(v) || v <= 0 || v === 1 ? 0 : v < 1 ? Math.round(v * 1000) / 1000 : Math.round(v)
  }
  function setPoly (L, v) {
    if (!L || !(L.model || L.mesh || L.points)) return
    let p = polyOf(v)
    if (p > 1 && L.full && p >= L.full) p = 0                       // its whole count (as Tab writes it) = all
    if (p === (L.poly || 0)) return
    L.poly = p
    if (L.points) {                                                 // particles: fewer of them drawn
      L.tris = Math.round(L.points * (!p ? 1 : p <= 1 ? p : Math.min(1, p / L.points)))
      if (p && F.live && F.live.flag) F.live.flag('polygons', `${L.name}: ${L.tris} points`)
    }
    if (L.model && L.prep && L.fbo) L.prep()                    // built models are made again in the build worker
  }
  // color: 'own' (null), 'blue' or 'accent' (follows the accent), any CSS colour, [r, g, b] (0..1 or 0..255), or a function
  const paint = document.createElement('canvas').getContext('2d')
  function colorOf (v) {
    if (v === undefined || v === null || v === '' || v === false || /^(own|default)$/i.test(String(v))) return null
    if (typeof v === 'function') return () => { let r; try { r = colorOf(v()) } catch (e) { r = null } return typeof r === 'function' ? r() : Array.isArray(r) ? r : [1, 1, 1] }
    if (Array.isArray(v)) { const big = v.some(x => x > 1); return [0, 1, 2].map(i => Math.max(0, (+v[i] || 0) / (big ? 255 : 1))) }
    const s = String(v).trim().toLowerCase()
    if (s === 'blue' || s === 'accent') return () => (F.accent && Array.isArray(F.accent.mid) ? F.accent.mid : [0.13, 0.33, 1])
    if (s === 'grey' || s === 'gray') return [0.835, 0.839, 0.859]
    paint.fillStyle = '#010203'; paint.fillStyle = s
    const h = String(paint.fillStyle)
    if (h === '#010203') return 'bad'
    const m = h.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/) || []
    const n = h.match(/[\d.]+/g) || []
    return m[1] ? [1, 2, 3].map(i => parseInt(m[i], 16) / 255) : [0, 1, 2].map(i => (+n[i] || 0) / 255)
  }
  // material, color and cut, written in the call, go on the image (as .material() and .cut())
  function finish (img, o, L) {
    if (L) {
      if (o.material !== undefined && o.material !== null) img = img.material(o.material)
      const c = colorOf(o.color)
      if (c === 'bad') { L.col = null; if (F.report) F.report(`${L.name}: color ${o.color} is not a colour; use 'own', 'blue', 'red', '#ff3300' or [1, 0.2, 0]`) } else L.col = c
    }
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
        const ok = keys.map(k => k[0]).concat(L ? SHARED : ['cut'])
        const wrong = Object.keys(o).filter(k => !ok.includes(k))
        if (wrong.length && F.report) F.report(`${name}: no setting ${wrong.join(', ')}; it has ${[...new Set(ok)].join(', ')}`)
        if (L) L.opt = o
        setPoly(L, o.polygons)
        return finish(orig(...keys.map(([k]) => o[k])), o, L)
      }
      if (L) { L.opt = null; L.col = null; setPoly(L, 0) }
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

  // the settings of a look with their present defaults: [[key, value, note, group]]
  function settingsOf (name) {
    const l = looks.get(name)
    if (!l) return null
    const L = l.fn.look || {}
    const own = l.keys.map(([k, note], i) => [k, round(L.def && typeof L.def[i] === 'number' ? L.def[i] : 0.5), note, 'shape'])
    if (!L.view) return own
    const react = own.find(x => x[0] === 'react')
    const val = {
      spin: round(L.view.spin || 0), tilt: round(L.view.tilt || 0), distance: round(L.view.distance || 3), x: 0, y: 0, scale: 1,
      material: "'own'", color: "'own'", light: 0.5, fog: 0, react: react ? react[1] : 0.5, listen: "'bass'",
      polygons: L.tris && !L.points ? Math.round(L.tris) : "'all'", cut: false
    }
    const out = own.filter(x => x[0] !== 'react')
    for (const [g, ks] of GROUPS) for (const k of ks) out.push([k, val[k], NOTE[k], g])
    return out
  }
  // values given in order (gills(0.7, 0.4)) -> by name
  const byName = (name, given) => given instanceof Map ? given
    : new Map(looks.get(name).keys.map(([k], i) => [k, given[i]]).filter(([, v]) => v !== undefined && v !== null && v !== '_' && v !== ''))
  // the call written out: 3D looks one group per line with a note beside it (unless one = true), others on one line;
  // spots: ${} around each value for Tab, except values with their own braces
  function layout (name, vals, extra, spots, indent = '', one = false) {
    const sp = v => (spots && !/[{}]|\$\{/.test(v) ? '${' + v + '}' : v)
    const L = looks.get(name).fn.look || {}
    if (one || !L.view) return `${name}({ ` + [...vals.map(([k, v]) => `${k}: ${sp(v)}`), ...extra].join(', ') + ' })'
    const rows = []
    for (const grp of ['shape', ...GROUPS.map(x => x[0])]) {
      const vs = vals.filter(x => x[2] === grp)
      if (!vs.length) continue
      const note = grp === 'shape' ? looks.get(name).keys.filter(([k]) => k !== 'react').map(([k, n]) => `${k} ${n}`).join(' · ') : LINE_NOTE[grp]
      rows.push([vs.map(([k, v]) => `${k}: ${sp(v)}`).join(', '), note || ''])
    }
    if (extra.length) rows.push([extra.join(', '), `not settings of ${name}: kept as you wrote them`])
    const seen = s => s.replace(/\$\{([^}]*)\}/g, '$1').length         // as it shows, without the spot marks
    const w = Math.max(...rows.map(([c], i) => seen(c) + (i < rows.length - 1 ? 1 : 0))) + 2
    const lines = rows.map(([c, note], i) => {
      const code = c + (i < rows.length - 1 ? ',' : '')
      return `${indent}  ${code}` + (note ? ' '.repeat(Math.max(1, w - seen(code))) + '// ' + note : '')
    })
    return `${name}({\n${lines.join('\n')}\n${indent}})`
  }
  // the full call, with ${} spots for Tab; given values (in order, or a Map by name) go in their places
  function callOf (name, given = [], spots = true, indent = '', one = false) {
    const s = settingsOf(name)
    if (!s) return null
    const g = byName(name, given)
    return layout(name, s.map(([k, x, , grp]) => [k, g.has(k) ? String(g.get(k)) : String(x), grp]), [], spots, indent, one)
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
  function fullCall (name, inner = '', indent = '') {
    const s = settingsOf(name)
    if (!s) return null
    inner = uncomment(inner).trim()
    const given = new Map(), extra = []
    if (inner.startsWith('{') && inner.endsWith('}')) {
      for (const p of split(inner.slice(1, -1))) {
        const m = p.match(/^['"]?([A-Za-z_$][\w$]*)['"]?\s*:\s*([\s\S]+)$/)
        if (m) given.set(m[1], m[2].trim()); else extra.push(p)
      }
    } else {
      const keys = looks.get(name).keys
      split(inner).forEach((a, i) => { if (a && a !== '_' && keys[i]) given.set(keys[i][0], a); else if (a && a !== '_') extra.push(a) })
    }
    const names = new Set(s.map(x => x[0]))
    for (const [k, v] of given) if (!names.has(k)) extra.push(`${k}: ${v}`)       // not a setting: kept, so nothing typed is lost
    const vals = s.map(([k, x, , grp]) => [k, given.has(k) ? given.get(k) : String(x), grp])
    const raw = [...given.values(), ...extra].some(v => /\$\{/.test(v))
    return { code: layout(name, vals, extra.map(v => v.replace(/\s*\n\s*/g, ' ')), !raw, indent), raw }
  }
  // the text without // and /* */ comments (quotes kept)
  function uncomment (s) {
    let out = '', q = ''
    for (let i = 0; i < s.length; i++) {
      const c = s[i]
      if (q) { out += c; if (c === BS) out += s[++i] || ''; else if (c === q) q = ''; continue }
      if (c === '"' || c === "'" || c === '`') { q = c; out += c; continue }
      if (c === '/' && s[i + 1] === '/') { while (i < s.length && s[i] !== '\n') i++; out += '\n'; continue }
      if (c === '/' && s[i + 1] === '*') { const e = s.indexOf('*/', i + 2); i = e < 0 ? s.length : e + 1; out += ' '; continue }
      out += c
    }
    return out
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
    return callOf(m[1], args.filter((a, i) => a || i), false, '', true) + code.slice(end + 1)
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
  function enrich (lib) {
    if (!lib || !lib.groups || !looks.size) return false
    for (const g of lib.groups) for (const it of g.items) {
      if (it.named || it.call.startsWith('.') || !looks.has(it.name)) continue
      const s = settingsOf(it.name), own = looks.get(it.name).keys.map(k => k[0]), more = s.map(x => x[0]).filter(k => !own.includes(k))
      if (!more.length) continue
      it.named = true
      it.call = `${it.name}({ ${s.map(([k]) => k).join(', ')} })`
      // the shared settings as four short lines (one per group), so the preview stays small; Ctrl+K and settings() say more
      it.params = (it.params ? it.params + ' · ' : '') + GROUPS.map(([g, ks]) => `${g}: ${ks.filter(k => more.includes(k)).join(' ')}`).join(' · ')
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
