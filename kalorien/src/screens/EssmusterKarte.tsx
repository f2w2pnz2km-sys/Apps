import { MAHLZEIT_TYPEN, type Eintrag } from '../db'
import { fmt, zuDatum } from '../ui/format'

/** Verlauf: Auf welche Mahlzeiten verteilen sich die Kalorien? Werktags anders als am Wochenende? */
export default function EssmusterKarte({ tage, eintraege }: { tage: { datum: string; kcal: number }[]; eintraege: Eintrag[] }) {
  const gesamt = eintraege.reduce((a, e) => a + e.kcal, 0)
  if (tage.length < 3 || !gesamt) return null
  const teile = MAHLZEIT_TYPEN.map((typ) => ({ typ, kcal: eintraege.filter((e) => e.typ === typ).reduce((a, e) => a + e.kcal, 0) })).filter((t) => t.kcal > 0)
  const max = Math.max(...teile.map((t) => t.kcal))
  const we = (d: string) => [0, 6].includes(zuDatum(d).getDay())
  const schnitt = (l: { kcal: number }[]) => (l.length ? l.reduce((a, t) => a + t.kcal, 0) / l.length : undefined)
  const wochenende = schnitt(tage.filter((t) => we(t.datum)))
  const werktag = schnitt(tage.filter((t) => !we(t.datum)))
  return (
    <div className="karte">
      <div className="karte-kopf">
        <h2>Dein Essmuster</h2>
        <span className="klein">Ø pro Tag</span>
      </div>
      {teile.map((t) => (
        <div key={t.typ} className="top-zeile muster-zeile">
          <div style={{ minWidth: 0 }}>
            <div className="eintrag-name">{t.typ}</div>
            <div className="top-balken" style={{ width: `${(t.kcal / max) * 100}%` }} />
          </div>
          <span className="zeile-wert">{fmt(t.kcal / tage.length)} <span className="klein">kcal · {Math.round((t.kcal / gesamt) * 100)} %</span></span>
        </div>
      ))}
      {wochenende !== undefined && werktag !== undefined && (
        <p className="klein" style={{ marginBottom: 0 }}>
          Werktags Ø {fmt(werktag)} kcal, am Wochenende Ø {fmt(wochenende)} kcal
          {Math.abs(wochenende - werktag) >= 50 ? ` (${wochenende > werktag ? '+' : '−'}${fmt(Math.abs(wochenende - werktag))})` : ' – ziemlich gleichmäßig'}.
        </p>
      )}
    </div>
  )
}
