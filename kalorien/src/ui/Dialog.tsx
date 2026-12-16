// Eigene Dialoge statt confirm()/prompt(): passen zum Design, gehen mit Zurück zu.
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useEbene } from './ebenen'

import { registrieren, type Antwort, type DialogDaten } from './dialoge'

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
    return registrieren((d, fertig) => setAktuell({ d, fertig }))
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
