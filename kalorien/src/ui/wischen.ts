// Waagerechtes Wischen (Tage auf „Heute“, Nachbar-Tabs, Einträge).
// Regeln: senkrechtes Scrollen hat Vorrang, die äußeren 24 px links/rechts bleiben frei
// (iOS-Zurück-Geste), kein Wischen auf Eingaben, Reglern und waagerecht scrollbaren Listen.
import { useCallback, useEffect, useRef, useState } from 'react'

export const RAND = 24 // px frei für die System-Geste

/** Darf an dieser Stelle gewischt werden? */
export function wischenErlaubt(ziel: EventTarget | null, x: number): boolean {
  if (x < RAND || x > window.innerWidth - RAND) return false
  let el = ziel as HTMLElement | null
  if (!el?.closest) return false
  if (el.closest('input, textarea, select, [contenteditable], [data-kein-wischen], .blatt-hg, .dialog-hg')) return false
  while (el && el !== document.body) {
    const s = getComputedStyle(el)
    if ((s.overflowX === 'auto' || s.overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 2) return false
    el = el.parentElement
  }
  return true
}

const animationenAus = () =>
  document.documentElement.dataset.animationen === 'aus' || matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Inhalt folgt dem Finger und rastet weich ein.
 * richtung +1 = nach links gewischt (weiter), −1 = nach rechts gewischt (zurück).
 */
export function useSeitenWischen<T extends HTMLElement = HTMLElement>(opt: {
  kann: (richtung: 1 | -1) => boolean
  wechsel: (richtung: 1 | -1) => void
  aus?: boolean
  /** eigene Wisch-Bereiche (z. B. Einträge) nicht übernehmen */
  ignorieren?: string
}) {
  // Callback-Ref: das Element kann später erscheinen (z. B. nach Ladeplatzhalter)
  const [el, setEl] = useState<T | null>(null)
  const ref = useCallback((x: T | null) => setEl(x), [])
  const optRef = useRef(opt)
  useEffect(() => {
    optRef.current = opt
  })

  useEffect(() => {
    if (!el || opt.aus) return
    let x0 = 0, y0 = 0, dx = 0, t0 = 0
    let zustand: 'nichts' | 'pruefen' | 'aktiv' | 'abgebrochen' = 'nichts'
    let laeuft = false // Wechsel-Animation, solange keine neue Geste

    const zurueckfedern = () => {
      el.style.willChange = ''
      el.style.transition = 'transform .3s cubic-bezier(.2,.9,.3,1.1)'
      el.style.transform = ''
    }
    /** iOS hat die Geste übernommen (touchcancel) → nichts auslösen */
    const abbruch = () => {
      if (zustand === 'aktiv') zurueckfedern()
      zustand = 'nichts'
    }

    const start = (e: TouchEvent) => {
      // zweiter Finger mitten im Wischen: zurückfedern statt schief stehen bleiben
      if (e.touches.length !== 1) { abbruch(); zustand = 'abgebrochen'; return }
      if (laeuft) { zustand = 'abgebrochen'; return }
      const t = e.touches[0]
      const ign = optRef.current.ignorieren
      if (!wischenErlaubt(e.target, t.clientX) || (ign && (e.target as HTMLElement).closest(ign))) { zustand = 'abgebrochen'; return }
      x0 = t.clientX
      y0 = t.clientY
      dx = 0
      t0 = performance.now()
      zustand = 'pruefen'
    }
    const bewegen = (e: TouchEvent) => {
      if (zustand === 'abgebrochen' || zustand === 'nichts') return
      const t = e.touches[0]
      const mx = t.clientX - x0, my = t.clientY - y0
      if (zustand === 'pruefen') {
        if (Math.abs(mx) < 10 && Math.abs(my) < 10) return
        // senkrecht hat Vorrang
        if (Math.abs(mx) < Math.abs(my) * 1.4) { zustand = 'abgebrochen'; return }
        zustand = 'aktiv'
        el.style.transition = 'none'
        el.style.willChange = 'transform'
      }
      e.preventDefault()
      const r: 1 | -1 = mx < 0 ? 1 : -1
      // geht nicht (z. B. Zukunft) → Gummiband
      dx = optRef.current.kann(r) ? mx : mx / 4
      el.style.transform = `translateX(${dx}px)`
    }
    const ende = () => {
      if (zustand !== 'aktiv') { zustand = 'nichts'; return }
      zustand = 'nichts'
      const breite = el.offsetWidth || window.innerWidth
      const tempo = Math.abs(dx) / Math.max(1, performance.now() - t0)
      const r: 1 | -1 = dx < 0 ? 1 : -1
      const weit = Math.abs(dx) > breite * 0.28 || (Math.abs(dx) > 40 && tempo > 0.45)
      el.style.willChange = ''
      if (!weit || !optRef.current.kann(r)) {
        zurueckfedern()
        return
      }
      if (animationenAus()) {
        el.style.transform = ''
        optRef.current.wechsel(r)
        return
      }
      el.style.transition = 'transform .16s ease-in'
      el.style.transform = `translateX(${-r * breite}px)`
      laeuft = true
      window.setTimeout(() => {
        laeuft = false
        optRef.current.wechsel(r)
        el.style.transition = 'none'
        el.style.transform = `translateX(${r * breite * 0.35}px)`
        requestAnimationFrame(() => requestAnimationFrame(() => {
          el.style.transition = 'transform .28s cubic-bezier(.2,.9,.3,1)'
          el.style.transform = ''
        }))
      }, 150)
    }
    el.addEventListener('touchstart', start, { passive: true })
    el.addEventListener('touchmove', bewegen, { passive: false })
    el.addEventListener('touchend', ende)
    el.addEventListener('touchcancel', abbruch)
    return () => {
      el.removeEventListener('touchstart', start)
      el.removeEventListener('touchmove', bewegen)
      el.removeEventListener('touchend', ende)
      el.removeEventListener('touchcancel', abbruch)
    }
  }, [opt.aus, el])

  return ref
}
