import { useLiveQuery } from 'dexie-react-hooks'
import { db, datumKey, ladeEinstellungen, summe, wasserHinzu, MAHLZEIT_TYPEN } from '../db'
import type { Ansicht } from '../App'
import FotoBild from './FotoBild'

function Ring({ wert, ziel }: { wert: number; ziel: number }) {
  const r = 52
  const u = 2 * Math.PI * r
  const anteil = Math.min(1, ziel ? wert / ziel : 0)
  const ueber = wert > ziel
  return (
    <svg viewBox="0 0 120 120" className="ring">
      <circle cx="60" cy="60" r={r} className="ring-bg" />
      <circle
        cx="60" cy="60" r={r}
        className={ueber ? 'ring-fg ueber' : 'ring-fg'}
        strokeDasharray={`${anteil * u} ${u}`}
        transform="rotate(-90 60 60)"
      />
      <text x="60" y="56" textAnchor="middle" className="ring-zahl">{Math.round(wert)}</text>
      <text x="60" y="76" textAnchor="middle" className="ring-label">von {ziel} kcal</text>
    </svg>
  )
}

function Balken({ label, wert, ziel, einheit }: { label: string; wert: number; ziel: number; einheit: string }) {
  return (
    <div className="balken">
      <div className="balken-kopf">
        <span>{label}</span>
        <span>{Math.round(wert)} / {ziel} {einheit}</span>
      </div>
      <div className="balken-bahn">
        <div className={wert > ziel ? 'balken-fuell ueber' : 'balken-fuell'} style={{ width: `${Math.min(100, ziel ? (wert / ziel) * 100 : 0)}%` }} />
      </div>
    </div>
  )
}

function tagVerschieben(tag: string, d: number) {
  const [y, m, t] = tag.split('-').map(Number)
  return datumKey(new Date(y, m - 1, t + d))
}

function tagTitel(tag: string) {
  const heute = datumKey()
  if (tag === heute) return 'Heute'
  if (tag === tagVerschieben(heute, -1)) return 'Gestern'
  const [y, m, t] = tag.split('-').map(Number)
  return new Date(y, m - 1, t).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })
}

export default function Heute({ tag, setTag, geh }: { tag: string; setTag: (t: string) => void; geh: (a: Ansicht) => void }) {
  const eintraege = useLiveQuery(() => db.eintraege.where('datum').equals(tag).sortBy('zeitpunkt'), [tag]) ?? []
  const ziel = useLiveQuery(ladeEinstellungen)
  const wasser = useLiveQuery(() => db.wasser.get(tag), [tag])
  if (!ziel) return null
  const s = summe(eintraege)
  const istHeute = tag === datumKey()

  return (
    <section>
      <header className="tag-kopf">
        <button className="pfeil" onClick={() => setTag(tagVerschieben(tag, -1))}>‹</button>
        <h1>{tagTitel(tag)}</h1>
        <button className="pfeil" disabled={istHeute} onClick={() => setTag(tagVerschieben(tag, 1))}>›</button>
      </header>

      <div className="karte uebersicht">
        <Ring wert={s.kcal} ziel={ziel.kcal_ziel} />
        <div className="makros">
          <Balken label="Eiweiß" wert={s.eiweiss_g} ziel={ziel.eiweiss_ziel_g} einheit="g" />
          <Balken label="Kohlenhydrate" wert={s.kohlenhydrate_g} ziel={ziel.kohlenhydrate_ziel_g} einheit="g" />
          <Balken label="Fett" wert={s.fett_g} ziel={ziel.fett_ziel_g} einheit="g" />
        </div>
      </div>

      <div className="karte wasser">
        <div>
          <div className="wasser-zahl">💧 {((wasser?.ml ?? 0) / 1000).toLocaleString('de-DE', { maximumFractionDigits: 2 })} l</div>
          <div className="klein">Ziel {(ziel.wasser_ziel_ml / 1000).toLocaleString('de-DE')} l</div>
        </div>
        <div className="wasser-knoepfe">
          <button className="sekundaer" onClick={() => wasserHinzu(-250, tag)} disabled={!wasser?.ml}>−</button>
          <button onClick={() => wasserHinzu(250, tag)}>+250 ml</button>
        </div>
      </div>

      {eintraege.length === 0 && (
        <p className="leer">Noch nichts eingetragen. Tipp unten auf 📷.</p>
      )}

      {MAHLZEIT_TYPEN.map((typ) => {
        const liste = eintraege.filter((e) => e.typ === typ)
        if (!liste.length) return null
        return (
          <div key={typ} className="gruppe">
            <h2>{typ} <span className="klein">{Math.round(summe(liste).kcal)} kcal</span></h2>
            <div className="kacheln">
              {liste.map((e) => (
                <button key={e.id} className="kachel" onClick={() => geh({ screen: 'bearbeiten', id: e.id! })}>
                  <FotoBild fotoId={e.fotoId} className="kachel-foto" />
                  <div className="kachel-text">
                    <div className="kachel-name">{e.name}</div>
                    <div className="klein">
                      {Math.round(e.kcal)} kcal · {new Date(e.zeitpunkt).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}
                      {e.quelle === 'KI' && !e.korrigiert ? ' · KI' : ''}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )
      })}
    </section>
  )
}
