// Fenster (Bottom-Sheets) nach unten wegwischen – wie bei iOS.
// Ziehen geht am Griff/Kopf immer, im Inhalt nur, wenn er ganz oben steht
// (sonst wird normal gescrollt). Schließt ab 110 px oder bei schnellem Wischen.
import { useEffect, useRef } from 'react'

const WEIT = 110 // px
const SCHNELL = 0.5 // px/ms

export function useRunterwischen<T extends HTMLElement = HTMLDivElement>(zu: () => void) {
  const ref = useRef<T>(null)
  const zuRef = useRef(zu)
  useEffect(() => {
    zuRef.current = zu
  })

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const hg = el.parentElement
    let startY = 0, startX = 0, letztY = 0, letztT = 0, tempo = 0, dy = 0
    let darf = false, entschieden = false, aktiv = false

    const zurueckfedern = () => {
      el.style.transition = 'transform .28s cubic-bezier(.2,.9,.3,1.15)'
      el.style.transform = ''
    }
    const start = (e: TouchEvent) => {
      if (e.touches.length !== 1) { abbruch(); return }
      const t = e.touches[0]
      const ziel = e.target as HTMLElement
      startY = letztY = t.clientY
      startX = t.clientX
      letztT = performance.now()
      tempo = dy = 0
      entschieden = aktiv = false
      // Schieberegler & Co. nicht stören
      const regler = ziel.closest('input[type="range"]')
      darf = !regler && (el.scrollTop <= 0 || !!ziel.closest('.blatt-griff, .karte-kopf'))
    }

    const bewegen = (e: TouchEvent) => {
      if (!darf || e.touches.length !== 1) return
      const t = e.touches[0]
      const d = t.clientY - startY
      const dx = t.clientX - startX
      if (!entschieden) {
        if (Math.abs(d) < 6 && Math.abs(dx) < 6) return
        entschieden = true
        aktiv = d > 0 && Math.abs(d) > Math.abs(dx)
        if (!aktiv) return
        el.style.animation = 'none'
        el.style.transition = 'none'
        el.style.willChange = 'transform'
        ;(document.activeElement as HTMLElement | null)?.blur?.()
      }
      if (!aktiv) return
      e.preventDefault()
      const jetzt = performance.now()
      tempo = (t.clientY - letztY) / Math.max(1, jetzt - letztT)
      letztY = t.clientY
      letztT = jetzt
      dy = Math.max(0, d)
      el.style.transform = `translateY(${dy}px)`
    }

    const ende = () => {
      if (!aktiv) return
      aktiv = false
      if (dy > WEIT || (dy > 24 && tempo > SCHNELL)) {
        el.style.transition = 'transform .2s ease-in'
        el.style.transform = 'translateY(105%)'
        if (hg) {
          hg.style.transition = 'opacity .2s ease-in'
          hg.style.opacity = '0'
        }
        window.setTimeout(() => zuRef.current(), 190)
      } else zurueckfedern()
      el.style.willChange = ''
    }
    /** iOS hat die Geste übernommen → offen lassen */
    const abbruch = () => {
      if (aktiv) zurueckfedern()
      aktiv = darf = false
      el.style.willChange = ''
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
  }, [])

  return ref
}
