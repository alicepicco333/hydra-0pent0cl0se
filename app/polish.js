// Hydra 0pent0cl0se polish: small corrections on looks that were too dark, too still, or did not react to sound.
// name: [light, passing light 0..1, how much the sound lights it, size]
;(() => {
  'use strict'
  const F = window.__fungal || {}, K = F.diagramKit, M = F.matter
  if (!K || !M) return
  window.setFunction({ name: 'fxPolish', type: 'color', inputs: [{ type: 'float', name: 'gain', default: 1 }, { type: 'float', name: 'pass', default: 0 }, { type: 'float', name: 'loud', default: 0 }], glsl: `
   vec2 u = gl_FragCoord.xy / resolution.xy; float x = fract(time * 0.06 + u.x * 0.32 + u.y * 0.12) * 8.0 - 4.0;
   return vec4(_c0.rgb * gain * (1.0 - 0.35 * pass + pass * 1.1 * exp(-x * x)) * (1.0 + loud), _c0.a);` })
  const T = {
    scratches: [2, 0, 0, 1], ledger: [1.7, 0, 0, 1], spores: [3, 0, 0.5, 1], grid: [2.2, 0, 0.4, 1], grow: [1.6, 0.5, 1, 1], cobweb: [2.2, 0, 0, 1.25],
    orchid: [1.4, 0, 0, 1.12], starfield: [2.2, 0, 0, 1], filigree: [2.2, 0, 0, 1], formwork: [1.5, 0.4, 0, 1], beams: [1.5, 0, 0, 1], nave: [1.6, 0, 0, 1], smoke: [1.6, 0, 0, 1], tower: [1.4, 0, 0, 1],
    flare: [1.3, 0, 0, 1.25], target: [1.2, 0, 0, 1.25], frame: [1, 0, 0, 1.15], satellite: [1.2, 0, 0, 1.2], stamps: [1, 0, 0, 1],
    polar: [1.2, 0.8, 1, 1], sankey: [1, 0.8, 0.4, 1], dials: [1, 0.8, 0, 1], treemap: [0.75, 0.8, 0, 1], sefirot: [1.2, 0.8, 0, 1], iching: [1, 0.8, 0, 1], eye: [1.1, 0.7, 0, 1], geomancy: [1, 0.8, 0, 1], flower: [1.1, 0.8, 0, 1], gasket: [1.1, 0.8, 0, 1], lancet: [1.2, 0.8, 0, 1],
    hyphae: [1.6, 0, 1, 1], pitchwheel: [1, 0, 1, 1], bust: [0.85, 0, 0.8, 1.15], fractal: [1.4, 0.4, 0.8, 1], maze: [1.1, 0.4, 0.6, 1],
    slime: [0.8, 0, 0, 1], shiitake: [0.75, 0, 0, 1], crust: [0.7, 0, 0, 1]
  }
  for (const n in T) {
    const fn = window[n], [gain, pass, loud, big] = T[n]
    if (typeof fn !== 'function') continue
    const f = (...args) => {
      let last = args[args.length - 1]; const r = args.length > 2 && last !== undefined ? last : 0.5
      const c = fn(...args), out = c.fxPolish(gain, pass, () => loud * Math.min(1, K.bass() * K.p01(r) * 2))
      return big === 1 ? out : out.scale(big)
    }
    Object.defineProperties(f, Object.fromEntries(Object.entries(Object.getOwnPropertyDescriptors(fn)).filter(([k]) => !['name', 'length', 'prototype', 'arguments', 'caller'].includes(k))))
    window[n] = f
  }
  // clips that begin almost empty start later, also when they loop
  setInterval(() => { for (const [s, k] of [['s2', 0.45], ['s25', 0.35], ['s27', 0.3]]) { const v = window[s] && window[s].src; if (v && v.duration > 5 && !v.seeking && v.currentTime < v.duration * k) v.currentTime = v.duration * k } }, 500)
  // the ones that jumped the most with the sound
  const soft = { interference: 0.5, meander: 0.5, tide: 0.5, pollen: 0.5, beams: 0.6, aura: 0.6, facade: 0.55, vault: 0.55, engrave: 0.65, damask: 0.65, lace: 0.65, traces: 0.65, marble: 0.65, agate: 0.65, dunes: 0.7, streets: 0.65, silk: 0.7, film: 0.7, scales: 0.7, leds: 0.7, strips: 0.7 }
  for (const L of M.looks || []) if (soft[L.name]) L.soft = soft[L.name]
})()
