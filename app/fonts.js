// Hydra 0pent0cl0se fonts for the code: font('gothic'); font() goes to the next one; F8 too. Files in fonts/ (OFL), app/fonts.css.
// The choice is remembered in this browser.
;(() => {
  'use strict'
  const F = window.__fungal || {}
  const cm = F.cm
  // name -> [family, how much larger it needs to be to read as well as the normal one]
  const FONTS = { mono: [null, 1], gothic: ['code-gothic', 1.25], fraktur: ['code-fraktur', 1.25], pirata: ['code-pirata', 1.3], grenze: ['code-grenze', 1.2], rocker: ['code-rocker', 1.1], jacquard: ['code-jacquard', 1.35], jacquarda: ['code-jacquarda', 1.4], uncial: ['code-uncial', 1.05], medieval: ['code-medieval', 1.1], pixel: ['code-pixel', 1.25], major: ['code-major', 0.95], space: ['code-space', 1], syne: ['code-syne', 1.05] }
  const KEY = '0pent0cl0se.font'
  let now = 'mono'
  function font (name) {
    const list = Object.keys(FONTS)
    if (name === undefined) name = list[(list.indexOf(now) + 1) % list.length]
    if (!FONTS[name]) { if (F.report) F.report(`font('${name}'): choose ${list.join(', ')}`); return now }
    now = name
    const [family, k] = FONTS[name], root = document.documentElement
    if (family) root.style.setProperty('--code-font', `'${family}'`); else root.style.removeProperty('--code-font')
    root.style.setProperty('--code-k', k)
    try { window.localStorage.setItem(KEY, name) } catch (e) { /* private mode */ }
    const done = () => { if (cm) cm.refresh() }
    if (family && document.fonts) document.fonts.load(`20px '${family}'`).then(done, done); else done()
    return name
  }
  window.font = font
  F.fonts = Object.keys(FONTS)
  F.fontFamily = n => FONTS[n][0]
  window.addEventListener('keydown', e => { if (e.code === 'F8' && !e.ctrlKey && !e.altKey && !e.shiftKey) { e.preventDefault(); if (!e.repeat) font() } }, true)
  let saved = null
  try { saved = window.localStorage.getItem(KEY) } catch (e) { /* private mode */ }
  if (saved && FONTS[saved]) font(saved)
})()
