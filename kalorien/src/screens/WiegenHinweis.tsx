import { useState } from 'react'
import Icon from '../ui/Icon'
import { zahlLesen } from '../ui/zahl'
import { fmt } from '../ui/format'
import { toast } from '../ui/toast'
import { gewichtSpeichern, kgGueltig } from '../wiegen'

/** Karte auf „Heute“ am Wiege-Tag: direkt eintragen */
export default function WiegenHinweis({ letztes, spaeter }: { letztes?: number; spaeter: () => void }) {
  const [text, setText] = useState('')
  const kg = zahlLesen(text)
  return (
    <div className="karte">
      <div className="karte-kopf">
        <h2 style={{ margin: 0 }}>Heute wiegen</h2>
        <button className="geist klein-btn" onClick={spaeter}>Heute nicht</button>
      </div>
      <div className="plus-zeile" style={{ margin: 0 }}>
        <div className="mit-einheit" style={{ flex: 1 }}>
          <input type="text" inputMode="decimal" aria-label="Heutiges Gewicht in kg" placeholder={letztes ? fmt(letztes, 1) : 'Gewicht'} value={text} onChange={(x) => setText(x.target.value)} />
          <span>kg</span>
        </div>
        <button disabled={!kgGueltig(kg)} onClick={async () => { await gewichtSpeichern(kg); toast(`${fmt(kg, 1)} kg gespeichert`) }}><Icon name="waage" size={20} /> Eintragen</button>
      </div>
    </div>
  )
}
