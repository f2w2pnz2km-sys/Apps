import { useLiveQuery } from 'dexie-react-hooks'
import { db, ladeEinstellungen } from '../db'

export default function Verlauf({ oeffneTag }: { oeffneTag: (d: string) => void }) {
  const ziel = useLiveQuery(ladeEinstellungen)
  const tage = useLiveQuery(async () => {
    const m = new Map<string, { kcal: number; n: number }>()
    await db.eintraege.orderBy('datum').reverse().each((e) => {
      const t = m.get(e.datum) ?? { kcal: 0, n: 0 }
      t.kcal += e.kcal
      t.n++
      m.set(e.datum, t)
    })
    return [...m.entries()]
  })
  if (!tage || !ziel) return null

  return (
    <section>
      <h1>Verlauf</h1>
      {tage.length === 0 && <p className="leer">Noch keine Einträge.</p>}
      <div className="liste">
        {tage.map(([datum, t]) => {
          const [y, mo, d] = datum.split('-').map(Number)
          const anteil = Math.min(100, (t.kcal / ziel.kcal_ziel) * 100)
          return (
            <button key={datum} className="zeile" onClick={() => oeffneTag(datum)}>
              <div className="zeile-datum">
                {new Date(y, mo - 1, d).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: '2-digit' })}
              </div>
              <div className="balken-bahn">
                <div className={t.kcal > ziel.kcal_ziel ? 'balken-fuell ueber' : 'balken-fuell'} style={{ width: `${anteil}%` }} />
              </div>
              <div className="zeile-wert">{Math.round(t.kcal)} kcal</div>
            </button>
          )
        })}
      </div>
    </section>
  )
}
