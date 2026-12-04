// Hydra 0pent0cl0se accent: the one colour next to grey and black, for every look and for the interface.
//   heart().accent('red')  the accent of this one only: its accent-coloured parts change, its greys stay
//   accent('#ff2d55')   accent('red')   accent(255, 45, 85)   accent('rgb(255, 45, 85)')   accent(1, 0.2, 0.3)
//   accent(def) or accent('none') = no colour (a neutral grey)   accent() = back to electric blue
// F1, keys: swatches and a colour picker. Kept in this browser.
;(() => {
  'use strict'
  const F = window.__fungal || {}
  const KEY = '0pent0cl0se.accent', BLUE = '#1a1aff'
  // base = the colour; mid, hi = a little lighter; w = how far each channel is from dark; the 255 lists are for p5
  const A = F.accent = { hex: BLUE, css: '#3d3dff', base: [0, 0, 0], mid: [0, 0, 0], hi: [0, 0, 0], w: [0, 0, 0], base255: [0, 0, 0], hi255: [0, 0, 0] }
  const listeners = []
  const ctx = document.createElement('canvas').getContext('2d')
  const NONE = '#9d9ea5'                                        // no colour: the grey of the interface's quiet text
  const hexOf = v => v.map(x => Math.round(Math.max(0, Math.min(1, x)) * 255).toString(16).padStart(2, '0')).join('')
  function parse (c) {                                          // any CSS colour, or null
    ctx.fillStyle = '#010203'; ctx.fillStyle = String(c)
    const first = ctx.fillStyle
    ctx.fillStyle = '#030201'; ctx.fillStyle = String(c)
    return first === ctx.fillStyle && first[0] === '#' ? first : null
  }
  function set (hex, keep = true) {
    const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), to = k => c.map(x => x + (1 - x) * k)
    A.hex = hex
    c.forEach((x, i) => { A.base[i] = x; A.w[i] = Math.max(0, (x - 0.102) / 0.898) })
    to(0.0757).forEach((x, i) => { A.mid[i] = x })
    to(0.1526).forEach((x, i) => { A.hi[i] = x; A.hi255[i] = Math.round(x * 255); A.base255[i] = Math.round(c[i] * 255) })
    A.css = '#' + hexOf(A.hi)
    const s = document.documentElement.style
    s.setProperty('--blue', hex); s.setProperty('--blue-hi', A.css)
    s.setProperty('--on-blue', 0.2126 * c[0] ** 2.2 + 0.7152 * c[1] ** 2.2 + 0.0722 * c[2] ** 2.2 > 0.2 ? '#0E0E10' : '#fff')
    if (keep) try { window.localStorage.setItem(KEY, hex) } catch (e) { /* private mode */ }
    for (const f of listeners) f(hex)
  }
  A.onChange = f => listeners.push(f)
  // a channel as a moving number, for Hydra's .color()
  A.ch = (i, k = 1) => () => A.base[i] * (typeof k === 'function' ? k() : k)

  // Hydra code from setFunction can use fsBlue and fsBlueHi
  A.teach = o => {
    const render = o.render.bind(o)
    o.render = passes => {
      for (const p of passes) if (p.frag && p.frag.includes('fsBlue') && !p.frag.includes('uniform vec3 fsBlue;')) {
        p.frag = p.frag.replace(/precision \w+ float;/, '$&\n uniform vec3 fsBlue; uniform vec3 fsBlueHi;')
        p.uniforms.fsBlue = () => A.base; p.uniforms.fsBlueHi = () => A.hi
      }
      return render(passes)
    }
  }
  for (const o of (F.hydra && F.hydra.o) || []) A.teach(o)
  window.setFunction({ name: 'fsAccent', type: 'color', inputs: ['r', 'g', 'b', 'x', 'y', 'z'].map(n => ({ type: 'float', name: n, default: 0 })), glsl: `
   vec3 A = vec3(x, y, z); float am = min(x, min(y, z)); A -= am; float cm = min(_c0.r, min(_c0.g, _c0.b)); vec3 c = _c0.rgb - cm;
   float k = dot(c, A) / max(dot(A, A), 0.0001), same = smoothstep(0.80, 0.92, dot(c, A) / max(length(c) * length(A), 0.0001)) * step(0.01, dot(A, A));
   return vec4(mix(_c0.rgb, max(vec3(0.0), vec3(cm - min(cm, k * am))) + k * vec3(r, g, b) , same), _c0.a);` })
  // numbers: 0..1 each, or 0..255 when any is above 1; def, null or 'none': no colour
  function colourOf (x) {
    if (x.length && (x[0] === undefined || x[0] === null || /^(none|no|grey|gray|def|default)$/i.test(String(x[0])))) return NONE
    if (typeof x[0] === 'number') {
      const v = [x[0], x[1] || 0, x[2] || 0].map(Number)
      return '#' + hexOf(v.some(n => n > 1) ? v.map(n => n / 255) : v)
    }
    return parse(x[0])
  }
  Object.getPrototypeOf(window.osc()).accent = function (...x) {
    const hex = colourOf(x)
    if (!hex) throw new Error(`.accent: "${x[0]}" is not a colour; try .accent('#ff2d55') or .accent('red')`)
    const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v + (1 - v) * 0.0757)
    return this.fsAccent(...c, () => A.mid[0], () => A.mid[1], () => A.mid[2])
  }
  window.accent = (...x) => {
    const hex = !x.length ? BLUE : colourOf(x)
    if (!hex) return `accent: "${x[0]}" is not a colour; try accent('#ff2d55') or accent('red')`
    set(hex)
    return 'accent ' + hex
  }
  let saved = null
  try { saved = parse(window.localStorage.getItem(KEY) || '') } catch (e) { /* private mode */ }
  set(saved || BLUE, false)
})()
