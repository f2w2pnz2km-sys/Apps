// Eigene Dialoge statt confirm()/prompt(): passen zum Design, gehen mit Zurück zu.
import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useEbene } from './ebenen'

interface DialogDaten {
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

type Antwort = string | boolean | undefined
let zeigen: ((d: DialogDaten, fertig: (a: Antwort) => void) => void) | undefined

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

function DialogFenster({ d, fertig }: { d: DialogDaten; fertig: (a: Antwort) => void }) {
  const [wert, setWert] = useState(d.eingabe?.wert ?? '')
  const abbruch = () => fertig(d.optionen || d.eingabe ? undefined : false)
  useEbene(true, abbruch)
  return createPortal(
    <div className="dialog-hg" onClick={abbruch}>
      <div className="dialog" role="alertdialog" aria-modal="true" aria-label={d.titel} onClick={(e) => e.stopPropagation()}>
        <h2>{d.titel}</h2>
        {d.text && <div className="dialog-text">{d.text}</div>}
        {d.eingabe && (
          <input autoFocus type={d.eingabe.typ ?? 'text'} placeholder={d.eingabe.placeholder} value={wert}
            onChange={(e) => setWert(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && fertig(wert)} />
        )}
        <div className="dialog-knoepfe">
          {d.optionen ? (
            <>
              {d.optionen.map((o) => (
                <button key={o.wert} className={o.gefahr ? 'gefahr' : 'sekundaer'} onClick={() => fertig(o.wert)}>{o.label}</button>
              ))}
              <button className="geist" onClick={abbruch}>{d.abbrechen ?? 'Abbrechen'}</button>
            </>
          ) : (
            <>
              <button className="sekundaer" onClick={abbruch}>{d.abbrechen ?? 'Abbrechen'}</button>
              <button className={d.gefahr ? 'gefahr voll-farbe' : ''} autoFocus={!d.eingabe} onClick={() => fertig(d.eingabe ? wert : true)}>
                {d.ok ?? 'OK'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}

/** Einmal in App einbinden */
export function DialogHost() {
  const [aktuell, setAktuell] = useState<{ d: DialogDaten; fertig: (a: Antwort) => void }>()
  useEffect(() => {
    zeigen = (d, fertig) => setAktuell({ d, fertig })
    return () => { zeigen = undefined }
  }, [])
  if (!aktuell) return null
  return (
    <DialogFenster
      key={aktuell.d.titel}
      d={aktuell.d}
      fertig={(a) => { setAktuell(undefined); aktuell.fertig(a) }}
    />
  )
}
