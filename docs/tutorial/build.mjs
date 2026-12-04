// Builds 0pent0cl0se-tutorial.pdf from docs/tutorial/tutorial.html, or another document given as arguments:
//   node docs/tutorial/build.mjs docs/three/three.html 0pent0cl0se-three-beamers.pdf
// Run from the project root: PW_DIR=<folder with node_modules/playwright> node docs/tutorial/build.mjs
import { createRequire } from 'node:module'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const root = path.resolve('.')
const [inArg, outArg] = process.argv.slice(2)
const source = path.join(root, inArg || 'docs/tutorial/tutorial.html')
const dir = path.dirname(source)
const require = createRequire(path.join(process.env.PW_DIR || root, 'noop.js'))
const { chromium } = require('playwright')

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const lf = s => s.replace(/\r\n?/g, '\n')         // Windows line endings would double the lines in <pre>
let html = lf(fs.readFileSync(source, 'utf8'))
// {{chain:gills}} is the plain-Hydra chain of a primitive, from docs/tutorial/chains
html = html.replace(/\{\{chain:(\w+)\}\}/g, (_, n) => esc(lf(fs.readFileSync(path.join(root, 'docs/tutorial/chains', n + '.js'), 'utf8')).trimEnd()))
// {{looks}}: every primitive and function in full, from docs/library/library.json (the same data as the
// library PDF), two to a page: picture, what it does, each parameter, what react does, examples to type
if (html.includes('{{looks}}')) {
  const lib = JSON.parse(fs.readFileSync(path.join(root, 'docs/library/library.json'), 'utf8'))
  const entries = []
  for (const g of lib.groups) for (const it of g.items) entries.push({ g, it })
  const entry = ({ g, it }) => {
    const fx = it.call.startsWith('.')
    const names = (it.call.match(/\(([^)]*)\)/) || ['', ''])[1].split(',').map(s => s.trim()).filter(Boolean)
    const parts = it.params.split(' · ').map(s => s.trim())
    const rows = parts.map(s => {
      const m = s.match(/^(\w+)\s+(.*)$/)
      if (m && m[1] === 'also') return `<tr><td>also</td><td><code>${esc(m[2])}</code></td></tr>`
      return m && names.includes(m[1]) ? `<tr><td><code>${m[1]}</code></td><td>${esc(m[2])}</td></tr>` : `<tr><td></td><td>${esc(s)}</td></tr>`
    }).join('')
    const n = names.length
    const blanks = k => Array(k).fill('_').join(', ')
    const ri = names.indexOf('react')
    const base = fx ? (it.example.split('.' + it.name)[0] || 'slime()') : ''
    const call = args => fx ? `${base}.${it.name}(${args})` : `${it.name}(${args})`
    const ex = [`${call('')}.out()                // the defaults: every parameter 0.5`]
    ex.push(`${it.example}.out()`)
    if (ri >= 0) {
      ex.push(`${call(blanks(ri) + (ri ? ', ' : '') + '0')}.out()   // react 0: the music does not move it`)
      ex.push(`${call(blanks(ri) + (ri ? ', ' : '') + '1')}.out()   // react 1: as much as it goes`)
    }
    if (n) ex.push(`${call('slider(0.5)')}.melt().out()   // drag ${names[0]} while it plays`)
    if (!fx && g.prefix !== 'v') ex.push(`${it.name}().add(hyphae(), 0.4).melt().out()   // mixed with footage`)
    if (fx) ex.push(`gills().${it.name}(0.6).melt().out()   // on a drawn look`)
    if (g.prefix === 'v') ex.push(`${it.name}().mult(gills()).melt().out()   // seen through a drawn look`)
    const react = ri >= 0 ? `<p class="small"><b>react</b> (0 to 1, default 0.5): how much the bass (<code>a.fft[0]</code>) pushes this look. 0 = it runs on its own, 1 = the strongest push. It also takes a function: <code>${esc(call(blanks(ri) + (ri ? ', ' : '') + '() => mic.kick'))}</code> moves it only on the kicks.</p>` : ''
    const file = it.file ? ` File <code>footage\\${esc(it.file)}</code>.` : ''
    return `<div class="look"><figure><img src="../library/thumbs/${g.prefix}-${it.name}.jpg" alt=""><figcaption>${esc(g.title.toLowerCase())}</figcaption></figure>
  <div><h3><code>${esc(it.call)}</code></h3><p>${esc(it.what)}.${file}</p>
  <table class="small"><tr><th style="width:20mm">Parameter</th><th>from 0 to 1</th></tr>${rows}</table></div>
  <pre class="code">${esc(ex.join('\n'))}</pre></div>`
  }
  let out = ''
  for (let i = 0; i < entries.length; i += 2) {
    const head = i === 0 ? '<span class="num">16</span>\n  <h2>Every look in full</h2>\n  <p class="lead">All primitives and functions, one by one, with lines to type (larger pictures: <code>library()</code>). The same rules hold for all of them:</p><ul class="small"><li>every parameter goes from 0 to 1 and starts at 0.5 (only spores\' <code>rise</code> goes from -1); numbers outside are clamped</li><li><code>_</code> keeps a default while you set a later one: <code>gills(_, _, 1)</code></li><li>any parameter takes a <code>slider()</code> or a function: <code>gills(() =&gt; mic.mid)</code></li><li><b>react</b>, the last parameter, is how much the bass (<code>a.fft[0]</code>) pushes the look: 0 = it runs on its own, 1 = the strongest push. The table says what it pushes. As a function, <code>() =&gt; mic.kick</code>, it moves the look only on the kicks</li></ul>\n' : ''
    out += `<section${i === 0 ? ' id="ch16"' : ''}>\n  ${head}${entries.slice(i, i + 2).map(entry).join('\n')}\n</section>\n`
  }
  html = html.replace('{{looks}}', out)
}
// dim the comments in every code block
html = html.replace(/<pre class="code">([\s\S]*?)<\/pre>/g, (_, code) =>
  '<pre class="code">' + code.replace(/(\/\/[^\n]*)/g, '<span class="c">$1</span>') + '</pre>')
html = html.replace('<head>', `<head>\n<base href="${pathToFileURL(dir).href}/">`)
// every page is a .cover or a <section>: count them for "page n / total"
const total = (html.match(/<section[\s>]/g) || []).length + (html.includes('class="cover"') ? 1 : 0)
html = html.replace('{{total}}', String(total))

const tmp = path.join(os.tmpdir(), path.basename(source, '.html') + '.build.html')
fs.writeFileSync(tmp, html)

const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined })
const page = await browser.newPage()
await page.goto(pathToFileURL(tmp).href)
await page.evaluate(() => document.fonts.ready)
await page.waitForFunction(() => [...document.images].every(i => i.complete && i.naturalWidth > 0))
// a page whose content is taller than A4 would be cut off: stop and say which
await page.emulateMedia({ media: 'print' })
const over = await page.evaluate(() => [...document.querySelectorAll('.cover, section')]
  .map((el, i) => ({ page: i + 1, over: el.scrollHeight - el.clientHeight }))
  .filter(p => p.over > 1))
if (over.length) { console.error('content too tall on page(s):', JSON.stringify(over)); process.exitCode = 1 }
// contents: write the page number of each chapter next to its link
await page.evaluate(() => {
  const pages = [...document.querySelectorAll('.cover, section')]
  document.querySelectorAll('.toc a[href^="#"]').forEach(a => {
    const target = document.querySelector(a.getAttribute('href'))
    const pn = a.querySelector('.pn')
    if (target && pn) pn.textContent = pages.indexOf(target.closest('.cover, section')) + 1
  })
})
const out = path.join(root, outArg || '0pent0cl0se-tutorial.pdf')
// outline: PDF bookmarks from the headings; tagged: an accessible, searchable structure
await page.pdf({ path: out, printBackground: true, preferCSSPageSize: true, outline: true, tagged: true })
await browser.close()
fs.unlinkSync(tmp)
console.log('written', out, Math.round(fs.statSync(out).size / 1024) + ' KB')
