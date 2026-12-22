// Alle Wiegungen: korrigieren, löschen
import { useState } from 'react'
import { db, datumKey, type Gewicht } from '../db'
import Blatt from '../ui/Blatt'
import Icon from '../ui/Icon'
import ZahlFeld from '../ui/ZahlFeld'
import { ListeGruppe, ListeZeile } from '../ui/Liste'
import { fmt, zuDatum } from '../ui/format'
import { toast, toastRueckgaengig } from '../ui/toast'

const text = (d: string) => zuDatum(d).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

export default function GewichtBlatt({ werte, zu, geaendert }: { werte: Gewicht[]; zu: () => void; geaendert: () => Promise<void> }) {
  const [offen, setOffen] = useState<Gewicht>()
  if (offen) return <Bearbeiten key={offen.datum} alt={offen} werte={werte} zu={() => setOffen(undefined)} geaendert={geaendert} />
  return (
    <Blatt titel="Alle Wiegungen" unter="Antippen zum Ändern oder Löschen" zu={zu}>
      {werte.length ? (
        <ListeGruppe>
          {[...werte].reverse().map((w) => (
            <ListeZeile key={w.datum} name={text(w.datum)} wert={`${fmt(w.kg, 1)} kg`} onClick={() => setOffen(w)} />
          ))}
        </ListeGruppe>
      ) : <div className="leer">Noch keine Wiegung.</div>}
    </Blatt>
  )
}

function Bearbeiten({ alt, werte, zu, geaendert }: { alt: Gewicht; werte: Gewicht[]; zu: () => void; geaendert: () => Promise<void> }) {
  const heute = datumKey()
  const [datum, setDatum] = useState(alt.datum)
  const [kg, setKg] = useState(alt.kg)
  const belegt = datum !== alt.datum && werte.some((w) => w.datum === datum)
  const ok = kg > 30 && kg < 300 && !!datum && datum <= heute
  return (
    <Blatt titel="Wiegung ändern" zu={zu}>
      <label className="feld">Tag<input type="date" max={heute} value={datum} onChange={(ev) => setDatum(ev.target.value)} /></label>
      <label className="feld">Gewicht (kg)<ZahlFeld wert={kg} setWert={setKg} /></label>
      {belegt && <p className="klein">An diesem Tag gibt es schon eine Wiegung – sie wird ersetzt.</p>}
      <button className="gross" disabled={!ok} onClick={async () => {
        await db.transaction('rw', db.gewicht, async () => {
          if (alt.datum !== datum) await db.gewicht.delete(alt.datum)
          await db.gewicht.put({ datum, kg })
        })
        await geaendert()
        toast('Gewicht gespeichert')
        zu()
      }}>Speichern</button>
      <button className="gefahr voll" style={{ marginTop: 8 }} onClick={async () => {
          await db.gewicht.delete(alt.datum)
          await geaendert()
          zu()
          toastRueckgaengig(`Wiegung vom ${text(alt.datum)} gelöscht`, async () => { await db.gewicht.put(alt); await geaendert() })
        }}><Icon name="muell" size={18} /> Löschen</button>
    </Blatt>
  )
}
