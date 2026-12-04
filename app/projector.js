// Hydra 0pent0cl0se projector window (projector.html), driven by the kit window (app/live.js).
  // Driven by the kit window (app/live.js): it hands over the canvas stream, the code and the blackout.
  ;(() => {
    const v = document.getElementById('v')
    const code = document.getElementById('code')
    const dim = document.getElementById('dim')
    const black = document.getElementById('black')
    const hint = document.getElementById('hint')
    const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
    const line = l => {
      const i = l.indexOf('//')
      return i < 0 ? `<span>${esc(l) || ' '}</span>` : `<span>${esc(l.slice(0, i))}<i class="c">${esc(l.slice(i))}</i></span>`
    }
    window.__proj = {
      setStream (stream) { v.srcObject = stream; v.play().catch(() => {}) },
      setCode (text, show) { code.innerHTML = String(text).split('\n').map(line).join('\n'); code.hidden = !show },
      setBlack (on, seconds) { black.style.transitionDuration = (seconds || 0) + 's'; black.style.opacity = on ? 1 : 0 },
      setDim (opacity) { dim.style.opacity = opacity }
    }
    document.addEventListener('dblclick', () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
      else document.documentElement.requestFullscreen().catch(() => {})
    })
    setTimeout(() => { hint.style.opacity = 0 }, 5000)
    document.addEventListener('mousemove', () => { hint.style.opacity = 1; clearTimeout(window.__h); window.__h = setTimeout(() => { hint.style.opacity = 0 }, 2500) })
    if (window.opener && window.opener.__fungal && window.opener.__fungal.projectorReady) window.opener.__fungal.projectorReady(window)
  })()
