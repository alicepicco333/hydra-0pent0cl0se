// Hydra 0pent0cl0se controls: <fs-slider>, the one slider used in the code lines (slider()) and in the sound panel.
// It behaves like <input type="range"> for the code around it (value, min, max, step, 'input' and 'change'
// events), but it is drawn and dragged by the kit, so it is easy to grab and never drops a drag:
//   drag anywhere on it   relative: the value follows the hand and never jumps under the pointer
//   click off the thumb   jump there, then keep dragging: only with the `jump` attribute (the panel). In the
//                         code a click never changes a value, so a stray click cannot change the image
//   Shift while dragging  10 times finer
//   double-click          back to the default (for code sliders: the value it had when the code ran). Detected
//                         here, not with the browser's dblclick, which a redrawn line can swallow
//   vertical              with the `vertical` attribute it stands up (the deck's faders): drag up = more
//   wheel                 one step, only on sliders with the `wheel` attribute (the panel), so scrolling the
//                         code never changes a value by accident
// The drag listens on the window, not the element: CodeMirror may redraw the line while you drag (the number
// in the code is rewritten), and the drag carries on through that. Only transforms change while it moves.
;(() => {
  'use strict'
  if (!window.customElements || customElements.get('fs-slider')) return

  const decimals = step => (step >= 1 ? 0 : Math.min(4, Math.ceil(-Math.log10(step) - 1e-9)))
  const fmt = (v, step) => String(+(+v).toFixed(decimals(step)))
  const FINE = 0.1
  const THUMB_PX = 9                     // a press within this distance of the thumb grabs it without a jump

  class FsSlider extends HTMLElement {
    static get observedAttributes () { return ['min', 'max', 'step', 'value', 'default'] }

    constructor () {
      super()
      this._min = 0; this._max = 1; this._step = 0.01
      this._raw = 0.5; this._v = 0.5; this._def = null
      this._drag = null; this._built = false; this._wheelTimer = null
      this._move = this._move.bind(this)
      this._up = this._up.bind(this)
    }

    // ---------- the range-input interface ----------
    get min () { return String(this._min) }
    set min (x) { this._setNum('_min', x) }
    get max () { return String(this._max) }
    set max (x) { this._setNum('_max', x) }
    get step () { return String(this._step) }
    set step (x) { const n = Number(x); if (n > 0) { this._step = n; this._sync() } }
    get value () { return String(this._v) }
    set value (x) {
      const n = Number(x)
      if (!isFinite(n)) return
      if (this._drag && Math.abs(n - this._v) < 1e-9) return      // an echo of our own value: keep the fine remainder
      this._raw = this._clamp(n)
      this._v = this._q(this._raw)
      this._paint()
    }
    get valueAsNumber () { return this._v }
    // the value a look actually uses after the music moved it, in the slider's own units; null hides the ghost
    setLive (n) {
      if (!this._built) return
      if (n === null || n === undefined || !isFinite(n)) {
        if (this._ghostF !== undefined) { this._ghostF = undefined; this._ghost.style.visibility = 'hidden' }
        return
      }
      const f = Math.min(1, Math.max(0, this._frac(n)))
      if (this._ghostF !== undefined && Math.abs(f - this._ghostF) < 0.002) return
      this._ghostF = f
      this._ghost.style.visibility = 'visible'
      this._ghost.style.transform = this._at(f)
    }
    get defaultValue () { return this._def }
    set defaultValue (x) { const n = Number(x); this._def = x === null || !isFinite(n) ? null : n; this._paint() }

    attributeChangedCallback (name, _, val) {
      if (val === null) return
      if (name === 'value') this.value = val
      else if (name === 'default') this.defaultValue = val
      else this[name] = val
    }

    connectedCallback () {
      if (!this._built) this._build()        // also called again when CodeMirror redraws the line: build once
      this._paint()
    }

    _setNum (k, x) { const n = Number(x); if (isFinite(n)) { this[k] = n; this._sync() } }
    _sync () { this._raw = this._clamp(this._raw); this._v = this._q(this._raw); this._paint() }
    get _lo () { return Math.min(this._min, this._max) }
    get _hi () { return Math.max(this._min, this._max) }
    _clamp (n) { return Math.min(this._hi, Math.max(this._lo, n)) }
    _q (n) {                                                    // snap to the step, counted from min
      const lo = this._lo, st = this._step
      return this._clamp(+(lo + Math.round((n - lo) / st) * st).toFixed(decimals(st) + 2))
    }
    _frac (n) { const span = this._hi - this._lo; return span > 0 ? (n - this._lo) / span : 0 }

    // ---------- drawing ----------
    _build () {
      this._built = true
      this.setAttribute('role', 'slider')
      if (!this.hasAttribute('aria-label')) this.setAttribute('aria-label', 'slider')
      const el = (cls, parent) => { const n = document.createElement('span'); n.className = cls; if (parent) parent.appendChild(n); return n }
      this._track = el('fs-track', this)
      this._fill = el('fs-fill', this._track)
      this._tick = el('fs-tick', this._track)
      this._ghost = el('fs-ghost', this._track)                // where the music pushes the value (setLive)
      this._pos = el('fs-pos', this._track)
      el('fs-thumb', this._pos)
      if (this.hasAttribute('readout')) this._out = el('fs-val', this)
      this.addEventListener('pointerdown', e => this._down(e))
      if (this.hasAttribute('wheel')) this.addEventListener('wheel', e => this._wheel(e), { passive: false })
    }

    get _vert () { return this.hasAttribute('vertical') }
    // a fraction 0..1 along the track as a transform: right for a slider, up for a fader
    _at (f) { return this._vert ? `translateY(${(-f * 100).toFixed(3)}%)` : `translateX(${(f * 100).toFixed(3)}%)` }
    _paint () {
      if (!this._built) return
      const f = this._frac(this._v)
      const z = this._frac(this._lo < 0 && this._hi > 0 ? 0 : this._lo)     // the fill starts at 0 when the range crosses it
      const a = Math.min(z, f), b = Math.max(z, f)
      this._fill.style.transform = this._at(a) + (this._vert ? ` scaleY(${(b - a).toFixed(5)})` : ` scaleX(${(b - a).toFixed(5)})`)
      this._pos.style.transform = this._at(f)
      if (this._ghostF !== undefined) this._ghost.style.transform = this._at(this._ghostF)
      const hasDef = this._def !== null && this._def >= this._lo && this._def <= this._hi
      this._tick.style.visibility = hasDef ? 'visible' : 'hidden'
      if (hasDef) this._tick.style.transform = this._at(this._frac(this._def))
      const text = fmt(this._v, this._step)
      if (this._out && this._out.textContent !== text) this._out.textContent = text
      this.setAttribute('aria-valuenow', text)
      this.setAttribute('aria-valuemin', String(this._lo))
      this.setAttribute('aria-valuemax', String(this._hi))
    }

    _emit (type) { this.dispatchEvent(new Event(type, { bubbles: true })) }
    _commit () {                                               // raw -> shown value; 'input' only if it changed
      const v = this._q(this._raw)
      if (v === this._v) return
      this._v = v
      this._paint()
      this._emit('input')
    }

    // ---------- pointer ----------
    _down (e) {
      if (this._drag || e.button !== 0) return               // one pointer at a time: a second finger is ignored
      e.preventDefault()                                       // no text selection, the editor keeps its cursor
      e.stopPropagation()
      const now = performance.now(), prev = this._lastDown
      this._lastDown = { t: now, x: e.clientX, y: e.clientY }
      if (prev && now - prev.t < 400 && Math.abs(e.clientX - prev.x) < 8 && Math.abs(e.clientY - prev.y) < 8 && this._def !== null) {
        this._lastDown = null                                  // second press of a double-click: the default
        this._reset()
        return
      }
      const r = this._track.getBoundingClientRect()
      const v = this._vert
      const len = Math.max(1, v ? r.height : r.width)
      const pos = v ? r.bottom - e.clientY : e.clientX - r.left           // distance from the low end
      if (this.hasAttribute('jump') && Math.abs(pos - this._frac(this._v) * len) > THUMB_PX) {
        this._raw = this._lo + Math.min(1, Math.max(0, pos / len)) * (this._hi - this._lo)
        this._commit()
      }
      this._drag = { id: e.pointerId, x: v ? -e.clientY : e.clientX, perPx: (this._hi - this._lo) / len }
      try { this.setPointerCapture(e.pointerId) } catch (err) { /* not capturable: the window listeners still work */ }
      this.classList.add('fs-active')
      document.documentElement.classList.add('fs-dragging')
      window.addEventListener('pointermove', this._move, true)
      window.addEventListener('pointerup', this._up, true)
      window.addEventListener('pointercancel', this._up, true)
    }

    _move (e) {
      const d = this._drag
      if (!d || e.pointerId !== d.id) return
      const events = e.getCoalescedEvents ? e.getCoalescedEvents() : []
      const last = events.length ? events[events.length - 1] : e
      const x = this._vert ? -last.clientY : last.clientX           // up counts as more on a fader
      const dx = x - d.x
      d.x = x
      this.classList.toggle('fs-fine', e.shiftKey)
      if (!dx) return
      this._raw = this._clamp(this._raw + dx * d.perPx * (e.shiftKey ? FINE : 1))
      this._commit()
    }

    _up (e) {
      const d = this._drag
      if (!d || e.pointerId !== d.id) return
      this._drag = null
      window.removeEventListener('pointermove', this._move, true)
      window.removeEventListener('pointerup', this._up, true)
      window.removeEventListener('pointercancel', this._up, true)
      this.classList.remove('fs-active', 'fs-fine')
      document.documentElement.classList.remove('fs-dragging')
      this._raw = this._v                                      // the next drag starts from what is shown
      this._emit('change')
    }

    _reset () {
      if (this._def === null) return
      this._raw = this._clamp(this._def)
      this._commit()
      this._emit('change')
    }

    _wheel (e) {
      const d = e.deltaY || e.deltaX
      if (!d) return
      e.preventDefault()
      this._raw = this._clamp(this._v + (d < 0 ? 1 : -1) * this._step)
      this._commit()
      clearTimeout(this._wheelTimer)
      this._wheelTimer = setTimeout(() => this._emit('change'), 250)
    }
  }

  customElements.define('fs-slider', FsSlider)
})()
