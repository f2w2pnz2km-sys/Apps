import { useEffect, useState } from 'react'
import type { Eintrag, Geschlecht } from '../db'
import { berichtVorbereiten, naehrstoffBericht, type Bericht } from '../naehrstoffBericht'
import { fmt, mikroZahl } from '../ui/format'
import MikroListe from '../ui/MikroListe'

/** Verlauf: Welche Nährstoffe kommen im Schnitt zu kurz, was ist zu viel? */
export default function BerichtKarte({ eintraege, tage, geschlecht }: { eintraege: Eintrag[]; tage: number; geschlecht: Geschlecht }) {
  const [alle, setAlle] = useState(false)
  // Schlüssel statt Array-Vergleich: nur neu rechnen, wenn sich wirklich etwas geändert hat
  const kennung = `${tage}|${eintraege.length}|${Math.round(eintraege.reduce((a, e) => a + e.kcal + e.eiweiss_g + e.zeitpunkt / 1e6, 0))}`
  const [b, setB] = useState<Bericht>()
  useEffect(() => {
    let weg = false
    // erst den Verlauf zeigen, dann rechnen
    const t = setTimeout(async () => {
      await berichtVorbereiten(eintraege, () => weg)
      if (!weg) setB(naehrstoffBericht(eintraege, tage, geschlecht))
    }, 60)
    return () => { weg = true; clearTimeout(t) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kennung, geschlecht])
  if (!b || tage < 3) return null
  const zeile = (key: string, name: string, wert: string, prozent: number, text: string, ueber: boolean) => (
    <div key={key} className="bericht-zeile">
      <div className="zeile-flex"><b>{name}</b><span className="klein">{wert}</span></div>
      <div className="balken-bahn"><div className={ueber ? 'balken-fuell ueber' : 'balken-fuell'} style={{ width: `${Math.min(100, prozent)}%` }} /></div>
      {text && <div className="klein" style={{ marginTop: 5 }}>{text}</div>}
    </div>
  )
  return (
    <div className="karte">
      <div className="karte-kopf">
        <h2>Nährstoff-Bericht</h2>
        <span className="klein">Ø pro Tag</span>
      </div>
      {!b.wenig.length && !b.viel.length && <p className="klein" style={{ marginTop: 0 }}>Alles im grünen Bereich.</p>}
      {b.viel.map((z) => zeile(z.n.key, `${z.n.name}: eher viel`, `${mikroZahl(z.wert)} / max. ${mikroZahl(z.ziel)} ${z.n.einheit}`, z.prozent, z.aus.length ? `Vor allem aus: ${z.aus.join(', ')}` : '', true))}
      {b.wenig.map((z) => zeile(z.n.key, `${z.n.name}: eher wenig`, `${mikroZahl(z.wert)} / ${mikroZahl(z.ziel)} ${z.n.einheit}`, z.prozent, '', false))}
      {alle && <MikroListe mikro={b.schnitt} geschlecht={geschlecht} />}
      <button className="geist voll" onClick={() => setAlle(!alle)}>{alle ? 'Weniger zeigen' : 'Alle 18 Nährstoffe'}</button>
      <p className="klein" style={{ marginBottom: 0 }}>
        Aus {b.tage} Tagen, grobe Richtwerte{b.abdeckung < 0.9 ? `. Für ${fmt((1 - b.abdeckung) * 100)} % der Kalorien fehlen Werte, echt ist es also eher mehr` : ''}. Kein Ersatz für einen Bluttest.
      </p>
    </div>
  )
}
