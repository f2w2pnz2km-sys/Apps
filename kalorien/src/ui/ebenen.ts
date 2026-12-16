// Zurück-Taste / Zurück-Geste: geht einen Schritt zurück statt aus der App.
//
// Jede offene „Ebene“ (Blatt, Dialog, Unterseite, Erfassen …) legt einen Eintrag in die
// Browser-History. Zurück (Taste, Geste, history.back) schließt die oberste Ebene.
// Schließt man eine Ebene per Knopf, wird der History-Eintrag still wieder entfernt.
//
// History-Aufrufe laufen nacheinander (history.go ist asynchron), sonst kämen sich
// „Blatt zu“ und „neues Blatt auf“ im selben Moment in die Quere.
import { useEffect, useRef } from 'react'

interface Ebene { id: number; zu: () => void }

const stapel: Ebene[] = []
let naechsteId = 1
let kette: Promise<void> = Promise.resolve()
let stillZurueck: (() => void) | undefined

function inReihe(f: () => Promise<void> | void) {
  kette = kette.then(f).catch(() => {})
}

function stillEinenZurueck() {
  inReihe(() => new Promise<void>((fertig) => {
    const t = window.setTimeout(() => { stillZurueck = undefined; fertig() }, 400)
    stillZurueck = () => { clearTimeout(t); stillZurueck = undefined; fertig() }
    history.back()
  }))
}

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    if (stillZurueck) return stillZurueck()
    const oben = stapel.pop()
    oben?.zu()
  })
}

/** Anzahl offener Ebenen (z. B. um bei einem Update nichts zu unterbrechen) */
export const offeneEbenen = () => stapel.length

/** Solange `offen`, zählt diese Ebene für Zurück. `zu` wird bei Zurück aufgerufen. */
export function useEbene(offen: boolean, zu: () => void) {
  const zuRef = useRef(zu)
  useEffect(() => {
    zuRef.current = zu
  })
  useEffect(() => {
    if (!offen) return
    const e: Ebene = { id: naechsteId++, zu: () => zuRef.current() }
    stapel.push(e)
    inReihe(() => history.pushState({ snapkcal: e.id }, ''))
    return () => {
      const i = stapel.indexOf(e)
      if (i < 0) return // schon per Zurück geschlossen
      stapel.splice(i, 1)
      stillEinenZurueck()
    }
  }, [offen])
}
