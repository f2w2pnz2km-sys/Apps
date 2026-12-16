/** Kurze Meldung unten einblenden (App.tsx zeigt sie an). Optional mit Knopf, z. B. „Rückgängig“. */
export interface ToastDaten {
  text: string
  aktion?: { label: string; los: () => void | Promise<void> }
  /** Anzeigedauer in ms */
  dauer?: number
}

export const toast = (text: string, aktion?: ToastDaten['aktion']) =>
  window.dispatchEvent(new CustomEvent<ToastDaten>('snapkcal-toast', { detail: { text, aktion, dauer: aktion ? 5000 : 2600 } }))

/** Meldung mit „Rückgängig“ */
export const toastRueckgaengig = (text: string, rueckgaengig: () => void | Promise<void>) =>
  toast(text, { label: 'Rückgängig', los: rueckgaengig })

/** Verständliche Meldung für typische Fehler (voller Speicher, Kamera, kaputtes Bild) */
export function fehlerText(e: unknown): string {
  const name = e instanceof DOMException || e instanceof Error ? e.name : ''
  const msg = e instanceof Error ? e.message : String(e)
  if (name === 'QuotaExceededError' || /quota|storage.*full|disk/i.test(msg)) {
    return 'Der Speicher ist voll. Unter Mehr → Daten alte Fotos löschen oder eine Sicherung machen und Platz schaffen.'
  }
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Kein Zugriff auf die Kamera. In den iPhone-Einstellungen → Safari → Kamera erlauben, oder ein Foto aus der Galerie wählen.'
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'Keine Kamera gefunden. Foto aus der Galerie wählen.'
  if (name === 'InvalidStateError' || name === 'EncodingError' || /decode|bild konnte|image/i.test(msg)) {
    return 'Das Bild lässt sich nicht öffnen. Bitte ein anderes Foto wählen (JPEG oder PNG).'
  }
  if (/failed to fetch|networkerror|load failed/i.test(msg)) return 'Keine Verbindung zum Internet. Später nochmal versuchen.'
  return msg
}
