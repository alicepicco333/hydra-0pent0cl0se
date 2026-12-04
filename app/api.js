// Hydra 0pent0cl0se: talking to the local server (server.mjs). Every write carries the token the server made at
// launch; other sites cannot read it, so they cannot add, rename or remove your files.
//   F.api.post('/__trust', { file })   F.api.upload(file, onProgress)   F.api.media()   F.api.onChange(fn)
;(() => {
  'use strict'
  const F = window.__fungal = window.__fungal || {}
  let token = null
  const getToken = async () => token || (token = await fetch('/__token', { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error('the server did not give a token'); return r.text() }))
  async function post (route, body) {
    const r = await fetch(route, { method: 'POST', headers: { 'X-Token': await getToken(), 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
    const text = await r.text()
    if (!r.ok) throw new Error(text || r.statusText)
    try { return JSON.parse(text) } catch { return text }
  }
  // a file from the computer into the right folder; onProgress(0..1). XMLHttpRequest because fetch cannot report upload progress
  async function upload (file, onProgress) {
    const t = await getToken()
    return new Promise((resolve, reject) => {
      const x = new XMLHttpRequest()
      x.open('POST', '/__upload?name=' + encodeURIComponent(file.name))
      x.setRequestHeader('X-Token', t)
      x.upload.onprogress = e => { if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total) }
      x.onload = () => { if (x.status >= 200 && x.status < 300) resolve(JSON.parse(x.responseText)); else reject(new Error(x.responseText || ('error ' + x.status))) }
      x.onerror = () => reject(new Error('the server did not answer'))
      x.send(file)
    })
  }
  const media = () => fetch('/__media', { cache: 'no-store' }).then(r => r.json())
  const fns = []
  let es = null
  function onChange (fn) {
    fns.push(fn)
    if (es) return
    es = new EventSource('/__events')
    es.onmessage = () => { for (const f of fns) { try { f() } catch (e) { console.warn(e) } } }
  }
  const health = () => fetch('/__health', { cache: 'no-store' }).then(r => r.json()).catch(() => null)
  F.api = { post, upload, media, onChange, health, token: getToken, tokenNow: () => token }
  getToken().catch(() => {})
  // a library that does not match its fingerprint is not served: say so at once
  health().then(h => { if (h && h.vendor && h.vendor.length) setTimeout(() => { if (F.report) F.report('changed libraries were blocked: ' + h.vendor.join(', ') + ' (see the server window)') }, 1500) })
})()
