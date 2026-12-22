// Eintrag wischen: nach links = löschen, nach rechts = heute nochmal essen, lange drücken = Menü.
// Jede Geste gibt es auch als Knopf (Menü-Knopf bzw. Bearbeiten-Seite).
import { useEffect, useRef, type ReactNode } from 'react'
import Icon from './Icon'
import { wischenErlaubt } from './wischen'

const SCHWELLE = 0.32 // Anteil der Breite
const LANG = 480 // ms

export default function WischZeile({ children, links, rechts, lang, klick, label }: {
  children: ReactNode
  /** nach links gewischt (Löschen) */
  links?: () => void | Promise<unknown>
  /** nach rechts gewischt (Nochmal) */
  rechts?: () => void | Promise<unknown>
  lang?: () => void
  klick: () => void
  label: string
}) {
  const huelle = useRef<HTMLDivElement>(null)
  const inhalt = useRef<HTMLButtonElement>(null)
  const unterdruecken = useRef(false)
  const cb = useRef({ links, rechts, lang })
  useEffect(() => { cb.current = { links, rechts, lang } })

  useEffect(() => {
    const el = inhalt.current, h = huelle.current
    if (!el || !h) return
    let x0 = 0, y0 = 0, dx = 0
    let zustand: 'nichts' | 'pruefen' | 'aktiv' | 'aus' = 'nichts'
    let timer: number | undefined

    const zuruecksetzen = (anim = true) => {
      el.style.transition = anim ? 'transform .25s cubic-bezier(.2,.9,.3,1.1)' : 'none'
      el.style.transform = ''
      h.dataset.richtung = ''
    }
    const start = (e: TouchEvent) => {
      if (e.touches.length !== 1) { abbruch(); zustand = 'aus'; return }
      const t = e.touches[0]
      if (!wischenErlaubt(e.target, t.clientX)) { zustand = 'aus'; return }
      x0 = t.clientX; y0 = t.clientY; dx = 0
      zustand = 'pruefen'
      unterdruecken.current = false
      clearTimeout(timer)
      timer = window.setTimeout(() => {
        if (zustand !== 'pruefen' || !cb.current.lang) return
        zustand = 'aus'
        unterdruecken.current = true
        navigator.vibrate?.(15)
        cb.current.lang()
      }, LANG)
    }
    const bewegen = (e: TouchEvent) => {
      if (zustand === 'aus' || zustand === 'nichts') return
      const t = e.touches[0]
      const mx = t.clientX - x0, my = t.clientY - y0
      if (zustand === 'pruefen') {
        if (Math.abs(mx) < 10 && Math.abs(my) < 10) return
        clearTimeout(timer)
        if (Math.abs(mx) < Math.abs(my) * 1.4) { zustand = 'aus'; return }
        zustand = 'aktiv'
        el.style.transition = 'none'
      }
      e.preventDefault()
      e.stopPropagation()
      const erlaubt = (mx < 0 && cb.current.links) || (mx > 0 && cb.current.rechts)
      dx = erlaubt ? mx : mx / 5
      el.style.transform = `translateX(${dx}px)`
      h.dataset.richtung = dx < 0 ? 'links' : 'rechts'
      h.dataset.weit = Math.abs(dx) > h.offsetWidth * SCHWELLE ? 'ja' : ''
    }
    const ende = () => {
      clearTimeout(timer)
      if (zustand !== 'aktiv') { zustand = 'nichts'; return }
      zustand = 'nichts'
      unterdruecken.current = true
      const weit = Math.abs(dx) > h.offsetWidth * SCHWELLE
      const aktion = dx < 0 ? cb.current.links : cb.current.rechts
      if (weit && aktion) {
        el.style.transition = 'transform .18s ease-in'
        el.style.transform = `translateX(${dx < 0 ? -h.offsetWidth : h.offsetWidth}px)`
        // Gelöschtes erst zurücksetzen, wenn die Liste neu gezeichnet ist (sonst blitzt die Zeile kurz auf)
        const loescht = dx < 0
        window.setTimeout(async () => {
          await aktion()
          if (loescht) await new Promise((r) => setTimeout(r, 400))
          zuruecksetzen(!loescht)
        }, 170)
      } else zuruecksetzen()
    }
    const abbruch = () => { clearTimeout(timer); if (zustand === 'aktiv') zuruecksetzen(); zustand = 'nichts' }
    el.addEventListener('touchstart', start, { passive: true })
    el.addEventListener('touchmove', bewegen, { passive: false })
    el.addEventListener('touchend', ende)
    el.addEventListener('touchcancel', abbruch)
    return () => {
      clearTimeout(timer)
      el.removeEventListener('touchstart', start)
      el.removeEventListener('touchmove', bewegen)
      el.removeEventListener('touchend', ende)
      el.removeEventListener('touchcancel', abbruch)
    }
  }, [])

  return (
    <div ref={huelle} className="wisch-zeile">
      <div className="wisch-hinten wisch-rechts" aria-hidden="true"><Icon name="plus" size={20} /> Nochmal</div>
      <div className="wisch-hinten wisch-links" aria-hidden="true">Löschen <Icon name="muell" size={20} /></div>
      <button ref={inhalt} className="eintrag" aria-label={label}
        onClick={() => { if (unterdruecken.current) { unterdruecken.current = false; return } klick() }}
        onContextMenu={(e) => { if (lang) { e.preventDefault(); if (!unterdruecken.current) lang() } }}>
        {children}
      </button>
    </div>
  )
}
