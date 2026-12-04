// Builds 0pent0cl0se-library.pdf: every primitive, effect and clip with its picture and its call,
// from docs/library/library.json.
// Pictures: docs/library/thumbs, made by docs/tutorial/shots.mjs from the same library.json.
// Run from the project root: PW_DIR=<folder with node_modules/playwright> node docs/library/build.mjs
import { createRequire } from 'node:module'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const root = path.resolve('.')
const dir = path.join(root, 'docs/library')
const require = createRequire(path.join(process.env.PW_DIR || root, 'noop.js'))
const { chromium } = require('playwright')

const lib = JSON.parse(fs.readFileSync(path.join(dir, 'library.json'), 'utf8'))
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const lf = s => s.replace(/\r\n?/g, '\n')
const thumbs = path.join(root, 'docs/library/thumbs')
// the picture, or an empty frame with the name when shots.mjs has not made it yet
const pic = (file, label) => fs.existsSync(path.join(thumbs, file))
  ? `<img src="${pathToFileURL(path.join(thumbs, file)).href}" alt="">`
  : `<div class="none">${esc(label)}</div>`
const PER_PAGE = 9

// ---------- the tiles ----------
const itemTile = (it, prefix) => `<div class="tile">${pic(`${prefix}-${it.name}.jpg`, it.call)}
    <div class="call"><code>${esc(it.call)}</code></div>
    <p class="what">${esc(it.what)}${it.file ? ` <span class="file">${esc(it.file)}</span>` : ''}</p>
    <p class="params">${esc(it.params || '')}</p>
    <pre class="ex">${esc(it.example)}</pre></div>`

// ---------- pages: a group starts on a new page, PER_PAGE tiles each ----------
const sections = []
function addGroup (id, title, note, tiles) {
  for (let i = 0; i < tiles.length; i += PER_PAGE) {
    const first = i === 0
    sections.push(`<section${first ? ` id="${id}"` : ''}>
      ${first ? `<h2>${esc(title)}</h2><p class="note">${esc(note)}</p>` : `<h3>${esc(title)}, continued</h3>`}
      <div class="grid">${tiles.slice(i, i + PER_PAGE).join('\n')}</div></section>`)
  }
}
lib.groups.forEach((g, i) => addGroup('g' + i, g.title, g.note, g.items.map(it => itemTile(it, g.prefix))))

const toc = [...lib.groups.map((g, i) => ['g' + i, g.title, g.items.length])]
const cover = `<div class="cover">
  <div class="label">Hydra 0pent0cl0se</div>
  <h1>Library</h1>
  <p class="sub">Every primitive, effect and clip in the kit, with its picture and the code that calls it. In the kit, <code>library()</code> opens this file.</p>
  <div class="rule"><b>The rule.</b> Every parameter of a primitive or an effect goes from 0 to 1 and starts at 0.5; the last one, <code>react</code>, is how much the music moves it. <code>_</code> keeps a default; an arrow function such as <code>() =&gt; a.fft[0]</code> works anywhere a number does. Chain them like Hydra's own: <code>caps().mycelium(0.4).melt().out()</code>.</div>
  <div class="toc">${toc.map(([id, t, n]) => `<a href="#${id}"><span>${esc(t)}</span><span class="n">${n}</span><span class="pn"></span></a>`).join('')}</div>
</div>`

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Hydra 0pent0cl0se: library</title>
<base href="${pathToFileURL(dir).href}/">
<style>
@font-face { font-family: 'Inter Tight'; font-weight: 400; src: url('../tutorial/fonts/inter-tight-latin-400-normal.woff2') format('woff2'); }
@font-face { font-family: 'Inter Tight'; font-weight: 700; src: url('../tutorial/fonts/inter-tight-latin-700-normal.woff2') format('woff2'); }
@font-face { font-family: 'Inter Tight'; font-weight: 800; src: url('../tutorial/fonts/inter-tight-latin-800-normal.woff2') format('woff2'); }
@font-face { font-family: 'JetBrains Mono'; font-weight: 400; src: url('../tutorial/fonts/jetbrains-mono-latin-400-normal.woff2') format('woff2'); }
@font-face { font-family: 'JetBrains Mono'; font-weight: 700; src: url('../tutorial/fonts/jetbrains-mono-latin-700-normal.woff2') format('woff2'); }
:root { --ground: #D5D6DB; --ink: #0E0E10; --blue: #1A1AFF; --dim: #4A4B52; --hair: rgba(14, 14, 16, 0.28);
  --sans: 'Inter Tight', sans-serif; --mono: 'JetBrains Mono', monospace; }
@page { size: A4; margin: 0; }
* { box-sizing: border-box; }
html { background: var(--ground); }
body { margin: 0; font: 400 8.4pt/1.35 var(--sans); color: var(--ink); -webkit-print-color-adjust: exact; print-color-adjust: exact; counter-reset: pg; }
code, pre { font-family: var(--mono); font-variant-ligatures: none; font-feature-settings: 'calt' 0, 'liga' 0; }
code { font-size: 7.8pt; background: rgba(14, 14, 16, 0.08); padding: 0 0.6mm; }
.cover, section { width: 210mm; height: 297mm; padding: 14mm 14mm 18mm; overflow: hidden; position: relative; background: var(--ground);
  break-after: page; counter-increment: pg; }
.cover::after, section::after { content: 'HYDRA 0PENT0CL0SE / LIBRARY'; position: absolute; left: 14mm; bottom: 9mm; font: 400 6.4pt var(--mono); letter-spacing: 0.06em; color: var(--dim); }
.cover::before, section::before { content: counter(pg) ' / ${sections.length + 1}'; position: absolute; right: 14mm; bottom: 9mm; font: 400 6.4pt var(--mono); color: var(--dim); }
.label { font: 400 7.2pt var(--mono); letter-spacing: 0.08em; text-transform: uppercase; color: var(--dim); }
h1 { font: 800 60pt/0.9 var(--sans); letter-spacing: -0.04em; margin: 6mm 0 5mm; }
h2 { font: 800 22pt/1 var(--sans); letter-spacing: -0.02em; margin: 0 0 2mm; }
h3 { font: 700 11pt var(--sans); margin: 0 0 4mm; color: var(--dim); }
.sub { font: 500 13pt/1.3 var(--sans); max-width: 150mm; margin: 0 0 8mm; }
.rule { border-left: 1.4mm solid var(--blue); padding: 1mm 0 1mm 3mm; max-width: 165mm; font-size: 9.4pt; margin-bottom: 10mm; }
.toc { columns: 3; column-gap: 8mm; }
.toc a { display: flex; gap: 3mm; padding: 0.5mm 0; break-inside: avoid; border-bottom: 0.5pt solid var(--hair); color: var(--ink); text-decoration: none; font-size: 8pt; }
.toc .n { font: 400 8pt var(--mono); color: var(--blue); align-self: center; }
.toc .pn { margin-left: auto; font: 400 8pt var(--mono); color: var(--dim); align-self: center; }
.note { max-width: 170mm; margin: 0 0 5mm; color: var(--dim); }
.grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 5mm 4mm; }
.tile { min-width: 0; break-inside: avoid; }
.tile img, .tile .none { display: block; width: 100%; aspect-ratio: 16 / 9; object-fit: cover; background: var(--ink); }
.tile .none { display: flex; align-items: center; justify-content: center; font: 400 7pt var(--mono); color: #6A6B72; }
.call { margin: 1.6mm 0 0.6mm; font: 700 8.6pt var(--sans); }
.call code { font: 700 7.6pt var(--mono); background: none; padding: 0; }
.call b { font: 700 8.6pt var(--mono); color: var(--blue); margin-right: 1mm; }
.call span { font: 400 6.8pt var(--mono); color: var(--dim); margin-left: 1mm; }
.what { margin: 0 0 0.8mm; }
.file { font: 400 6.6pt var(--mono); color: var(--dim); }
.params { margin: 0 0 1.2mm; font-size: 7.2pt; color: var(--dim); }
pre.ex { margin: 0; background: var(--ink); color: var(--ground); font-size: 6.8pt; line-height: 1.45; padding: 1.6mm 2mm; white-space: pre-wrap; }
</style></head><body>
${cover}
${sections.join('\n')}
</body></html>`

const tmp = path.join(os.tmpdir(), '0pent0cl0se-library.build.html')
fs.writeFileSync(tmp, html)
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined })
const page = await browser.newPage()
await page.goto(pathToFileURL(tmp).href)
await page.evaluate(() => document.fonts.ready)
await page.waitForFunction(() => [...document.images].every(i => i.complete && i.naturalWidth > 0))
await page.emulateMedia({ media: 'print' })
const over = await page.evaluate(() => [...document.querySelectorAll('.cover, section')]
  .map((el, i) => ({ page: i + 1, over: el.scrollHeight - el.clientHeight })).filter(p => p.over > 1))
if (over.length) { console.error('content too tall on page(s):', JSON.stringify(over)); process.exitCode = 1 }
await page.evaluate(() => {
  const pages = [...document.querySelectorAll('.cover, section')]
  document.querySelectorAll('.toc a').forEach(a => {
    const target = document.querySelector(a.getAttribute('href'))
    if (target) a.querySelector('.pn').textContent = pages.indexOf(target) + 1
  })
})
const out = path.join(root, '0pent0cl0se-library.pdf')
await page.pdf({ path: out, printBackground: true, preferCSSPageSize: true, outline: true, tagged: true })
await browser.close()
fs.unlinkSync(tmp)
const missing = lib.groups.flatMap(g => g.items.filter(it => !fs.existsSync(path.join(thumbs, `${g.prefix}-${it.name}.jpg`))).map(it => it.name))
if (missing.length) console.log('no picture yet (run docs/tutorial/shots.mjs):', missing.join(' '))
console.log('written', out, sections.length + 1, 'pages', Math.round(fs.statSync(out).size / 1024) + ' KB')
