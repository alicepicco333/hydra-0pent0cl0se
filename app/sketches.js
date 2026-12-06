// Hydra 0pent0cl0se sketches and media: every file you add is a word.
//   sketches/drop.js   drop            on its own line: runs the whole sketch, as written
//                      drop()          its o0 image as a chain: drop().modulate(noise(3)).out()
//                      drop(0.3, 0.8)  fills its @params ($speed, $depth); def keeps a default
//   footage/forest.mp4 forest()        the video, muted and looping
//   images/logo.png    logo()          the image
//   F5 or media()      the media panel: Add, approve, remove, sliders for @params
// A sketch file can start with comments:   // @about slow tunnel   // @params speed 0.2, depth 0.5
// Sketches added through the page run only after you approve them (F5 shows the code and a preview in a sandbox).
;(() => {
  'use strict'
  const F = window.__fungal || {}
  if (!F.api) return
  const cm = F.cm
  const proto = Object.getPrototypeOf(window.osc())
  const say = t => { if (F.report) F.report(t) }
  const S = F.sketches = { list: {}, media: { sketch: [], video: [], image: [], sound: [] }, word: null }
  const owned = new Map()        // word -> what made it, so a refresh only touches its own words
  const V = window.__sk = {}     // word -> { args: {}, panel: {}, def: {} }

  // ---------- reading a sketch ----------
  function parse (text) {
    const head = {}, params = []
    for (const line of text.split('\n')) {
      const m = /^\s*\/\/\s*@(\w+)\s*(.*)$/.exec(line)
      if (m) { head[m[1]] = m[2].trim(); continue }
      if (line.trim() && !/^\s*\/\//.test(line)) break
    }
    if (head.params) {
      for (const p of head.params.split(',')) {
        const [n, d] = p.trim().split(/\s+/)
        if (/^[A-Za-z_]\w*$/.test(n || '') && !params.some(q => q.name === n)) params.push({ name: n, def: d === undefined || isNaN(d) ? 0.5 : Number(d) })
      }
    }
    for (const m of text.matchAll(/\$([A-Za-z_]\w*)/g)) if (!params.some(p => p.name === m[1])) params.push({ name: m[1], def: 0.5 })
    return { head, params }
  }
  // the value of a parameter now: given in the code, else the panel slider, else the default; functions are called
  window.__skv = (w, n) => {
    const v = V[w] || {}
    let x = v.args && v.args[n] !== undefined ? v.args[n] : v.panel && v.panel[n] !== undefined ? v.panel[n] : v.def && v.def[n]
    if (typeof x === 'function') { try { x = x() } catch (e) { x = v.def && v.def[n] } }
    return typeof x === 'number' && isFinite(x) ? x : (v.def && v.def[n]) || 0
  }
  // $speed as a whole argument becomes () => value (it follows the panel slider live); elsewhere, the value now
  function codeOf (sk) {
    return sk.text.replace(/\$([A-Za-z_]\w*)/g, (all, n, i, s) => {
      const before = s.slice(0, i).trimEnd().slice(-1), after = s.slice(i + all.length).trimStart()[0]
      const ref = `__skv(${JSON.stringify(sk.word)}, ${JSON.stringify(n)})`
      return (before === '(' || before === ',') && (after === ',' || after === ')') ? `(() => ${ref})` : ref
    })
  }
  function setArgs (sk, args) {
    const v = V[sk.word] = V[sk.word] || { args: {}, panel: {}, def: {} }
    v.args = {}
    sk.params.forEach((p, i) => { v.def[p.name] = p.def; if (args[i] !== undefined && args[i] !== null) v.args[p.name] = args[i] })
  }
  function ready (sk) {
    if (!sk.trusted) throw new Error(`${sk.word} was added through the page and waits for your OK: F5, then review (or approve('${sk.word}'))`)
    if (sk.error) throw new Error(`${sk.word}: ${sk.error}`)
  }
  const find = w => {
    const sk = S.list[String(w)]
    if (!sk) throw new Error(`no sketch called ${w}; F5 lists them`)
    return sk
  }

  // drop: the whole sketch, as written
  function play (w, ...args) {
    const sk = find(w)
    ready(sk)
    setArgs(sk, args)
    S.word = sk.word
    try { return (0, eval)(codeOf(sk)) } catch (e) { e.message = sk.word + ': ' + e.message; throw e }
  }
  // drop(): run it with .out() to o0 caught, and give back that chain; other outputs still draw as written
  function image (sk, args) {
    ready(sk)
    setArgs(sk, args)
    const out = proto.out, hush = window.hush, render = window.render
    let got = null
    proto.out = function (o) { if (!o || o === window.o0) { got = this; return } return out.call(this, o) }
    window.hush = () => {}; window.render = () => {}
    try { (0, eval)(codeOf(sk)) } catch (e) { e.message = sk.word + '(): ' + e.message; throw e } finally { proto.out = out; window.hush = hush; window.render = render }
    if (!got) throw new Error(`${sk.word}() draws nothing on o0; run it whole: ${sk.word} on its own line`)
    S.word = sk.word
    return got
  }
  window.play = play
  // the sketches that can run now, in the panel's order; the first nine have Alt+1 to Alt+9
  function playable () { return Object.values(S.list).filter(s => s.trusted && !s.error) }
  // run a sketch from the panel or a key: through the editor's run, so it waits for the beat, crossfades and is kept
  function go (w) {
    if (F.xfade) F.xfade()
    if (F.run) F.run(`play(${JSON.stringify(w)})`)
    else { try { play(w) } catch (e) { say(e) } }
  }
  S.go = go

  // a line that is only a sketch word (drop, drop(0.3)) runs the whole sketch, unless the next line goes on with .
  // drop(0.3).kaleid() is a chain, not a whole run: the brackets after the word must close only at the end
  const balanced = s => { let d = 0; for (const c of s) { if (c === '(') d++; else if (c === ')' && --d < 0) return false } return d === 0 }
  const before = F.preprocess
  function wordLines (code) {
    const lines = code.split('\n')
    const next = i => { for (let k = i + 1; k < lines.length; k++) if (lines[k].trim()) return lines[k].trim(); return '' }
    return lines.map((line, i) => {
      const m = /^(\s*)([a-z][a-z0-9_]*)\s*(?:\((.*)\))?\s*;?\s*(\/\/.*)?$/.exec(line)
      if (!m || !S.list[m[2]] || next(i).startsWith('.') || !balanced(m[3] || '')) return line
      return `${m[1]}play(${JSON.stringify(m[2])}${m[3] && m[3].trim() ? ', ' + m[3] : ''})`
    }).join('\n')
  }
  S.lines = wordLines
  S.codeOf = codeOf
  F.preprocess = (code, from) => {
    code = wordLines(code)
    return before ? before(code, from) : code
  }

  // ---------- videos and images ----------
  const PICS = [74, 75, 76]
  let nextPic = 0
  function picture (file) {
    const has = n => { const s = window['s' + n]; return s && s.src && typeof s.src.src === 'string' && decodeURIComponent(s.src.src).endsWith('/' + file) }
    let n = PICS.find(has)
    if (n === undefined) { n = PICS[nextPic++ % PICS.length]; window['s' + n].initImage(file) }
    return window.src(window['s' + n])
  }

  // ---------- your 3D models: models/<word>.js (made from .obj .stl .glb or .gltf by the server), drawn like the kit's own ----------
  const models3d = {}
  function modelWord (f) {
    let fn = models3d[f.word]
    if (!fn) {
      const look = F.build.model('models/' + f.word, { spin: 0.15, tilt: 0.18, cam: 3.2 }, () => {})
      fn = models3d[f.word] = F.named && F.named.add ? F.named.add(f.word, look) : look
    }
    const L = fn.look, v = String(f.at)                 // the file's time: a changed file is read again
    if (L.word !== v) { L.word = v; if (L.fbo) L.load() }
    return fn
  }

  // ---------- words ----------
  function define (word, fn, kind) {
    if (word in window && owned.get(word) === undefined) return `the word ${word} is already a kit word`
    window[word] = fn
    owned.set(word, kind)
    return null
  }
  async function refresh () {
    let m
    try { m = await F.api.media() } catch (e) { return }
    S.media = m
    const keep = new Set()
    const list = {}
    for (const f of m.sketch) {
      let text = ''
      try { text = await fetch(f.file, { cache: 'no-store' }).then(r => r.text()) } catch (e) { continue }
      const { head, params } = parse(text)
      const word = head.word && /^[a-z][a-z0-9_]{0,40}$/.test(head.word) ? head.word : f.word
      const sk = list[word] = { word, file: f.file, text, head, params, trusted: f.trusted, size: f.size, error: null }
      try { new Function(codeOf(sk)) } catch (e) { sk.error = 'cannot be read: ' + e.message }   // syntax only, nothing runs
      const err = define(word, (...args) => image(sk, args), 'sketch')
      if (err) sk.error = err + '; rename the file'
      else keep.add(word)
      for (const p of params) { const v = V[word] = V[word] || { args: {}, panel: {}, def: {} }; v.def[p.name] = p.def }
    }
    for (const f of m.video) { f.error = define(f.word, () => window.clip(f.file.replace(/^footage\//, '')), 'video'); if (!f.error) keep.add(f.word) }
    for (const f of m.image) { f.error = define(f.word, () => picture(f.file), 'image'); if (!f.error) keep.add(f.word) }
    for (const f of m.model || []) {
      if (!f.file || !F.build) continue
      const err = define(f.word, modelWord(f), 'model')
      if (err) f.error = err + '; rename the model'; else keep.add(f.word)
    }
    for (const [w] of owned) if (!keep.has(w)) { delete window[w]; owned.delete(w) }
    S.list = list
    if (F.suggest && F.suggest.refresh) F.suggest.refresh()
    if (panel.isOpen()) panel.show()
  }
  S.refresh = refresh

  // ---------- adding files ----------
  async function add (files) {
    files = Array.from(files || [])
    if (!files.length) return
    panel.open()
    for (const f of files) {
      const row = panel.progress(f.name)
      try {
        const r = await F.api.upload(f, p => row.set(Math.round(p * 100) + '%'))
        row.done(r.model && r.model.triangles ? `${r.word}(): a 3D look, ${r.model.triangles} triangles` + (r.model.simplified ? ` (simplified from ${r.model.before})` : '') : r.existed ? `${r.word}: already there` : r.trusted ? `${r.word}: added` : `${r.word}: added, waits for your OK`)
      } catch (e) { row.done(f.name + ': ' + e.message, true) }
    }
    refresh()
  }
  S.add = add

  // ---------- the panel ----------
  const panel = (() => {
    const h = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n }
    const el = h('aside'); el.id = 'media'; el.setAttribute('aria-label', 'media'); el.hidden = true
    const bar = h('div', 'm-bar'), body = h('div', 'm-body'), notes = h('div', 'm-notes')
    const title = h('b', null, 'media')
    const addBtn = h('button', null, 'add'); addBtn.type = 'button'; addBtn.title = 'add sketches, videos, images, sounds, 3D models (.obj .stl .glb .gltf); or drop them on the page'
    const pick = h('input'); pick.type = 'file'; pick.multiple = true; pick.hidden = true
    pick.accept = '.obj,.stl,.glb,.gltf,.js,.txt,.mp4,.webm,.m4v,.mov,.ogv,.png,.jpg,.jpeg,.webp,.gif,.svg,.wav,.mp3,.ogg,.oga,.opus,.flac,.m4a'
    const close = h('button', 'm-close', '×'); close.type = 'button'; close.title = 'close (F5)'; close.setAttribute('aria-label', 'close')
    const search = h('input', 'm-search'); search.type = 'text'; search.placeholder = 'search'; search.spellcheck = false
    search.setAttribute('aria-label', 'search media'); search.title = 'Enter runs the first sketch found; Escape clears'
    bar.append(title, search, addBtn, pick, close)
    let query = ''
    search.addEventListener('input', () => { query = search.value.trim().toLowerCase(); show() })
    search.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); const s = shown()[0]; if (s) go(s.word) }
      else if (e.key === 'Escape' && search.value) { e.preventDefault(); e.stopPropagation(); search.value = ''; query = ''; show() }
    })
    const hit = (...t) => !query || t.some(x => x && String(x).toLowerCase().includes(query))
    const shown = () => Object.values(S.list).filter(s => hit(s.word, s.head.about, s.file))
    el.append(bar, notes, body)
    document.body.append(el)
    addBtn.addEventListener('click', () => pick.click())
    pick.addEventListener('change', () => { add(pick.files); pick.value = '' })
    close.addEventListener('click', () => hide())
    let review = null
    const kb = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'
    const insert = t => { if (!cm) return; cm.replaceSelection(t); cm.focus() }

    function row (word, size, note, btns, pic) {
      const r = h('div', 'm-row'), w = h('button', 'm-word', word); w.type = 'button'; w.title = 'insert ' + word
      w.addEventListener('click', () => insert(word))
      r.append(pic || h('span', 'm-thumb'), w, h('span', 'm-size', size), h('span', 'm-note', note || ''))
      for (const [label, fn, cls] of btns || []) { const b = h('button', cls || null, label); b.type = 'button'; b.addEventListener('click', fn); r.append(b) }
      return r
    }
    function sliders (sk) {
      const box = h('div', 'm-params')
      const v = V[sk.word] = V[sk.word] || { args: {}, panel: {}, def: {} }
      for (const p of sk.params) {
        const l = h('label'), s = h('input'), out = h('span', 'm-val')
        s.type = 'range'; s.min = 0; s.max = Math.max(1, Math.abs(p.def) * 2); s.step = 'any'
        s.value = v.panel[p.name] !== undefined ? v.panel[p.name] : p.def
        out.textContent = (+s.value).toFixed(2)
        const label = sk.word + ' $' + p.name
        const setTo = x => { v.panel[p.name] = x * s.max; s.value = v.panel[p.name]; out.textContent = (+s.value).toFixed(2) }
        if (F.live && F.live.bind) F.live.bind(label, setTo)
        s.addEventListener('input', () => { v.panel[p.name] = +s.value; out.textContent = (+s.value).toFixed(2) })
        s.addEventListener('dblclick', () => { delete v.panel[p.name]; s.value = p.def; out.textContent = (+p.def).toFixed(2) })
        s.title = 'double-click: back to ' + p.def
        s.title += '; right-click: follow a MIDI knob'
        if (F.live && F.live.learn) s.addEventListener('contextmenu', e => { e.preventDefault(); F.live.learn(setTo, label) })
        l.append(h('span', null, '$' + p.name), s, out)
        box.append(l)
      }
      return box
    }
    function show () {
      body.textContent = ''
      if (review) return showReview()
      const m = S.media, sk = shown(), keys = playable()
      const section = (name, rows, empty) => { body.append(h('div', 'm-head', name)); if (!rows.length) body.append(h('div', 'm-empty', query ? 'nothing found' : empty)); for (const r of rows) body.append(r) }
      section('sketches', sk.map(s => {
        const pic = h('span', 'm-thumb'), n = keys.indexOf(s) + 1 > 9 ? 0 : keys.indexOf(s) + 1
        if (n) { const k = h('span', 'm-key', String(n)); k.title = 'Alt+' + n; pic.append(k) }
        const put = url => { if (url) { const i = h('img'); i.src = url; i.alt = ''; pic.prepend(i) } }
        if (F.thumb) put(F.thumb(s, put))
        const r = row(s.word, kb(s.size), s.error ? s.error : !s.trusted ? 'waits for your OK' : (s.head.about || (s.params.length ? s.params.map(p => '$' + p.name).join(' ') : '')),
          [...(!s.trusted ? [['review', () => { review = s; show() }, 'm-go']] : [['run', () => go(s.word)]]),
            ['remove', () => removeFile(s.file, s.word)]], pic)
        if (s.error) r.classList.add('m-bad')
        const out = [r]
        if (s.trusted && s.params.length && S.word === s.word) out.push(sliders(s))
        return out
      }).flat(), 'drop .js files of Hydra code here, or put them in sketches/')
      const still = (tag, f) => {
        const pic = h('span', 'm-thumb'), x = h(tag); x.src = f.file.split('/').map(encodeURIComponent).join('/')
        if (tag === 'video') { x.muted = true; x.preload = 'metadata'; x.src += '#t=0.5' } else x.alt = ''
        pic.append(x)
        return pic
      }
      section('videos', m.video.filter(f => hit(f.word, f.file)).map(f => row(f.word + '()', kb(f.size), f.error || '', [['remove', () => removeFile(f.file, f.word)]], still('video', f))), 'drop .mp4 or .webm files')
      section('images', m.image.filter(f => hit(f.word, f.file)).map(f => row(f.word + '()', kb(f.size), f.error || '', [['remove', () => removeFile(f.file, f.word)]], still('img', f))), 'drop .png, .jpg or .svg files')
      section('sounds', m.sound.filter(f => hit(f.word, f.file)).map(f => row(f.word, kb(f.size), '', [['play', () => { if (F.playlist) F.playlist.play(f.file); else say('sounds play from the sound panel') }], ['remove', () => removeFile(f.file, f.word)]])), 'drop .wav or .mp3 files to play to')
      section('3D models', (m.model || []).filter(f => hit(f.word, f.source, f.file)).map(f => {
        const pic = h('span', 'm-thumb')
        const put = url => { if (url) { const i = h('img'); i.src = url; i.alt = ''; pic.prepend(i) } }
        if (F.thumb && f.file && !f.busy) put(F.thumb({ word: f.word, trusted: true, error: null, size: f.at, params: [], wait: 2500, text: `${f.word}({ spin: 0, tilt: 0.35 }).out()` }, put))
        const r = row(f.word + '()', kb(f.size), f.busy ? 'reading the model file…' : f.error ? f.error : f.info, [...(f.file && !f.error ? [['run', () => F.run(`${f.word}().out()`)]] : []), ['remove', () => removeFile(f.file || f.source, f.word)]], pic)
        if (f.error && !f.busy) r.classList.add('m-bad')
        return r
      }), 'drop .obj, .stl, .glb or .gltf files: each becomes a 3D look, like amanita()')
    }
    // ---------- review: the code, what it reaches for, and a preview in a sandbox ----------
    const RISKY = [
      [/\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon/, 'talks to the server or the network'],
      [/__fungal|__token|\bapi\b\s*\./, 'reaches into the kit itself'],
      [/localStorage|sessionStorage|indexedDB|document\.cookie/, 'reads or writes saved data'],
      [/\beval\s*\(|new\s+Function|setTimeout\s*\(\s*['"`]|import\s*\(/, 'runs code made from text'],
      [/window\.open|location\s*[.=]|document\.write|innerHTML|createElement\s*\(\s*['"`]script/, 'changes or leaves the page'],
      [/getUserMedia|getDisplayMedia|requestMIDIAccess/, 'asks for the camera, screen, sound or MIDI']
    ]
    function showReview () {
      const sk = review
      body.append(h('div', 'm-head', 'review ' + sk.word + '  (' + sk.file + ')'))
      const flags = RISKY.filter(([re]) => re.test(sk.text)).map(([, t]) => t)
      body.append(h('div', flags.length ? 'm-warn' : 'm-ok', flags.length ? 'this sketch ' + flags.join('; ') + '. Approve it only if you know why.' : 'nothing unusual found: only drawing code.'))
      const pre = h('pre', 'm-code', sk.text.length > 20000 ? sk.text.slice(0, 20000) + '\n…' : sk.text)
      const frame = h('iframe', 'm-frame'); frame.src = 'sandbox.html'; frame.title = 'preview in a sandbox'
      const state = h('div', 'm-note', 'preview: plain Hydra in a sandbox, with no access to the kit, your files or the network')
      const onMsg = e => {
        if (e.source !== frame.contentWindow || !e.data) return
        if (e.data.ready) frame.contentWindow.postMessage({ code: sk.text.replace(/\$([A-Za-z_]\w*)/g, (a, n) => String((sk.params.find(p => p.name === n) || { def: 0.5 }).def)) }, '*')
        else state.textContent = e.data.ok ? 'preview: runs in plain Hydra' : 'preview: ' + e.data.error + (/is not defined/.test(e.data.error) ? ' (it uses kit words, which the sandbox does not have)' : '')
      }
      window.addEventListener('message', onMsg)
      frame.addEventListener('load', () => {}, { once: true })
      const btns = h('div', 'm-btns')
      const ok = h('button', 'm-go', 'approve'), no = h('button', null, 'remove'), back = h('button', null, 'back')
      for (const b of [ok, no, back]) b.type = 'button'
      ok.addEventListener('click', async () => { try { await F.api.post('/__trust', { file: sk.file }); say(sk.word + ' approved') } catch (e) { say(e) } review = null; window.removeEventListener('message', onMsg); refresh() })
      no.addEventListener('click', () => { review = null; window.removeEventListener('message', onMsg); removeFile(sk.file, sk.word) })
      back.addEventListener('click', () => { review = null; window.removeEventListener('message', onMsg); show() })
      btns.append(ok, no, back)
      body.append(btns, frame, state, pre)
    }
    async function removeFile (file, word) {
      try { const r = await F.api.post('/__remove', { file }); say(`${word} moved to ${r.trash}`) } catch (e) { say(e) }
      refresh()
    }
    function progress (name) {
      const r = h('div', 'm-prog', name + ' …')
      notes.append(r)
      return { set: t => { r.textContent = name + ' ' + t }, done: (t, bad) => { r.textContent = t; if (bad) r.classList.add('m-bad'); setTimeout(() => r.remove(), bad ? 12000 : 5000) } }
    }
    const open = () => { el.hidden = false; show() }
    const hide = () => { el.hidden = true; review = null; if (cm) cm.focus() }
    return { open, hide, show, progress, isOpen: () => !el.hidden, review: sk => { review = sk; open() } }
  })()
  S.panel = panel

  window.media = () => { panel.isOpen() ? panel.hide() : panel.open() }
  window.addEventListener('keydown', e => {
    // Alt+1 to Alt+9: the first nine sketches that can run, in the panel's order, with a crossfade
    if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !/^Digit[1-9]$/.test(e.code)) return
    if (e.getModifierState && e.getModifierState('AltGraph')) return
    const sk = playable()[+e.code.slice(5) - 1]
    if (!sk) return
    e.preventDefault(); e.stopPropagation()
    if (!e.repeat) go(sk.word)
  }, true)
  window.approve = w => { panel.review(find(w)) }
  window.addEventListener('keydown', e => {
    if (e.code === 'F5' && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) window.media() }
    else if (e.key === 'Escape' && panel.isOpen()) { e.preventDefault(); panel.hide() }
  }, true)

  F.api.onChange(refresh)
  refresh()
})()
