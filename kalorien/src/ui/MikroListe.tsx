import { useState } from 'react'
import type { Geschlecht } from '../db'
import { NAEHRSTOFFE, tagesziel, type Gruppe, type Mikro, type MikroKey } from '../mikro'
import { fmt, mikroZahl } from './format'

const GRUPPEN: Gruppe[] = ['Extras', 'Mineralstoffe', 'Vitamine']

/** Nährstoffe mit Balken „hab ich / Tagesziel“. Antippen zeigt die größten Lieferanten. */
export default function MikroListe({ mikro, geschlecht, quellen, anteil }: {
  mikro: Mikro
  geschlecht: Geschlecht
  quellen?: Partial<Record<MikroKey, { name: string; wert: number }[]>>
  /** Nur Anteil am Tagesziel zeigen (für einzelne Einträge) */
  anteil?: boolean
}) {
  const [offen, setOffen] = useState<MikroKey>()
  return (
    <div className="mikro-liste">
      {GRUPPEN.map((g) => (
        <div key={g} className="mikro-gruppe">
          <h3>{g}</h3>
          {NAEHRSTOFFE.filter((n) => n.gruppe === g).map((n) => {
            const wert = mikro[n.key]
            const ziel = tagesziel(n, geschlecht)
            const p = wert !== undefined && ziel ? (wert / ziel) * 100 : 0
            const ueber = n.art === 'max' && p > 100
            const geschafft = n.art !== 'max' && p >= 100
            const q = quellen?.[n.key] ?? []
            const kannOeffnen = !anteil && (q.length > 0 || !!n.hinweis)
            return (
              <div key={n.key} className="mikro-zeile">
                <button className="mikro-kopf" disabled={!kannOeffnen} onClick={() => setOffen(offen === n.key ? undefined : n.key)}>
                  <span className="mikro-name">{n.name}{n.hinweis && !anteil ? <span className="mikro-stern"> *</span> : ''}</span>
                  <span className="mikro-wert">
                    {wert === undefined ? <span className="klein">keine Angabe</span> : (
                      <>
                        <b className={ueber ? 'warn-text' : ''}>{mikroZahl(wert)} {n.einheit}</b>
                        <span className="klein"> {anteil ? `· ${fmt(p)} %` : `/ ${n.art === 'max' ? 'max. ' : n.art === 'min' ? 'mind. ' : ''}${mikroZahl(ziel)} ${n.einheit}`}</span>
                      </>
                    )}
                  </span>
                </button>
                <div className="balken-bahn" role="meter" aria-label={n.name} aria-valuenow={Math.round(p)} aria-valuemax={100}>
                  <div className={`balken-fuell${ueber ? ' ueber' : ''}${geschafft ? ' voll' : ''}`} style={{ width: `${Math.min(100, p)}%` }} />
                </div>
                {offen === n.key && (
                  <div className="mikro-quellen klein">
                    {q.length > 0 && (
                      <>Am meisten aus: {q.map((x, i) => <span key={x.name}>{i ? ', ' : ''}{x.name} <b>{mikroZahl(x.wert)} {n.einheit}</b></span>)}</>
                    )}
                    {n.hinweis && <div style={{ marginTop: q.length ? 4 : 0 }}>* {n.hinweis}</div>}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}
