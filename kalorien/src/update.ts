// Updates: Neue Version wird sofort geladen – außer gerade ist etwas offen (Eingabe, Blatt, Erfassen).
// Dann nur der Hinweis „Neue Version, jetzt laden“, damit nichts verloren geht.
import { offeneEbenen } from './ui/ebenen'

let neu: ((neuLaden?: boolean) => Promise<void>) | undefined
let wartet = false
const hoerer = new Set<() => void>()

export const updateAbo = (f: () => void) => {
  hoerer.add(f)
  return () => void hoerer.delete(f)
}
export const updateStand = () => wartet

/** Wird gerade etwas eingegeben? */
export function eingabeOffen(): boolean {
  const aktiv = document.activeElement
  if (aktiv && /^(INPUT|TEXTAREA|SELECT)$/.test(aktiv.tagName)) return true
  return offeneEbenen() > 0
}

export function updateBereit(aktualisieren: (neuLaden?: boolean) => Promise<void>) {
  neu = aktualisieren
  if (!eingabeOffen()) return void aktualisieren(true)
  wartet = true
  hoerer.forEach((f) => f())
}

export function updateLaden() {
  wartet = false
  hoerer.forEach((f) => f())
  if (neu) void neu(true)
  else location.reload()
}
