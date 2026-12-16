// Eigene Dialoge statt confirm()/prompt() – Aufruf von überall, angezeigt vom DialogHost (Dialog.tsx)
import type { ReactNode } from 'react'

export interface DialogDaten {
  titel: string
  text?: ReactNode
  ok?: string
  abbrechen?: string
  gefahr?: boolean
  /** Weitere Knöpfe (z. B. Menü) – Rückgabe ist dann deren Wert */
  optionen?: { label: string; wert: string; gefahr?: boolean }[]
  /** Eingabefeld (Wert wird zurückgegeben) */
  eingabe?: { wert: string; typ?: string; placeholder?: string }
}

export type Antwort = string | boolean | undefined
let zeigen: ((d: DialogDaten, fertig: (a: Antwort) => void) => void) | undefined

/** DialogHost meldet sich hier an */
export function registrieren(f: NonNullable<typeof zeigen>) {
  zeigen = f
  return () => { if (zeigen === f) zeigen = undefined }
}

function oeffnen<T extends Antwort>(d: DialogDaten): Promise<T> {
  return new Promise((ok) => {
    if (!zeigen) return ok(false as T)
    zeigen(d, (a) => ok(a as T))
  })
}

/** Ja/Nein-Frage */
export const frage = (d: Omit<DialogDaten, 'optionen' | 'eingabe'>) => oeffnen<boolean>(d)
/** Auswahl aus mehreren Möglichkeiten (undefined = abgebrochen) */
export const menue = (titel: string, optionen: NonNullable<DialogDaten['optionen']>, text?: ReactNode) =>
  oeffnen<string | undefined>({ titel, text, optionen })
/** Eingabe (undefined = abgebrochen) */
export const eingabe = (d: Omit<DialogDaten, 'optionen'> & { eingabe: NonNullable<DialogDaten['eingabe']> }) =>
  oeffnen<string | undefined>(d)

