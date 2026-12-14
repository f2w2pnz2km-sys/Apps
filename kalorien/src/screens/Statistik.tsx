import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, datumKey, ladeEinstellungen, summe } from '../db'
import Icon from '../ui/Icon'
import { topLebensmittel } from '../auswertung'
import { fmt, kalenderwoche, tagVerschieben, zuDatum } from '../ui/format'

type Zeitraum = 7 | 30

interface Tag {
  datum: string
  kcal: number
  eiweiss_g: number
  kohlenhydrate_g: number
  fett_g: number
  anzahl: number
}

const KCAL_PRO_KG = 7700 // Faustregel, grob

function Balkendiagramm({ tage, ziel, aktiv, setAktiv, heute }: {
  tage: Tag[]; ziel: number; aktiv?: string; setAktiv: (d?: string) => void; heute: string
}) {
  const B = 340, H = 190, L = 6, R = 6, O = 18, U = 22
  const max = Math.max(ziel * 1.15, ...tage.map((t) => t.kcal), 500)
  const breit = (B - L - R) / tage.length
  const y = (v: number) => O + (H - O - U) * (1 - v / max)
  const lueckeAnteil = tage.length > 10 ? 0.25 : 0.38
  const bw = Math.max(3, breit * (1 - lueckeAnteil))
  const zy = y(ziel)
  return (
    <svg viewBox={`0 0 ${B} ${H}`} className="diagramm" role="img" aria-label="Kalorien pro Tag">
      <line x1={L} x2={B - R} y1={H - U} y2={H - U} className="gitter" />
      <line x1={L} x2={B - R} y1={zy} y2={zy} className="zielinie" />
      <text x={B - R} y={zy - 5} textAnchor="end" className="ziel-text">Ziel {fmt(ziel)}</text>
      {tage.map((t, i) => {
        const x = L + i * breit + (breit - bw) / 2
        const h = t.kcal > 0 ? Math.max(4, H - U - y(t.kcal)) : 0
        const klasse = aktiv && t.datum !== aktiv ? 'balken leise' : 'balken'
        const d = zuDatum(t.datum)
        const zeigeLabel = tage.length <= 7 || d.getDay() === 1
        return (
          <g key={t.datum}>
            {h > 0 && <rect x={x} y={H - U - h} width={bw} height={h} rx={Math.min(4, bw / 2)} className={klasse} />}
            {zeigeLabel && (
              <text x={x + bw / 2} y={H - 6} textAnchor="middle" className="achse" style={t.datum === heute ? { fontWeight: 700, fill: 'var(--text)' } : undefined}>
                {tage.length <= 7 ? d.toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '') : `${d.getDate()}.${d.getMonth() + 1}.`}
              </text>
            )}
            <rect x={L + i * breit} y={0} width={breit} height={H} className="treffer"
              onClick={() => setAktiv(aktiv === t.datum ? undefined : t.datum)} />
          </g>
        )
      })}
    </svg>
  )
}

export default function Statistik({ oeffneTag }: { oeffneTag: (d: string) => void }) {
  const heute = datumKey()
  const [zeitraum, setZeitraum] = useState<Zeitraum>(7)
  const [ende, setEnde] = useState(heute)
  const [aktiv, setAktiv] = useState<string>()

  const start = tagVerschieben(ende, -(zeitraum - 1))
  const einst = useLiveQuery(ladeEinstellungen)
  const eintraege = useLiveQuery(() => db.eintraege.where('datum').between(start, ende, true, true).toArray(), [start, ende])
  if (!einst || !eintraege) return null

  const tage: Tag[] = Array.from({ length: zeitraum }, (_, i) => {
    const datum = tagVerschieben(start, i)
    const liste = eintraege.filter((e) => e.datum === datum)
    return { datum, anzahl: liste.length, ...summe(liste) }
  })
  // Heute läuft noch – zählt erst ab morgen in Schnitt und Bilanz (außer es gibt sonst nichts)
  const fertigeTage = tage.filter((t) => t.anzahl > 0 && t.datum < heute)
  const ohneHeute = fertigeTage.length > 0 && tage.some((t) => t.datum === heute && t.anzahl > 0)
  const erfasst = fertigeTage.length ? fertigeTage : tage.filter((t) => t.anzahl > 0)
  const n = erfasst.length
  const schnitt = (f: keyof Omit<Tag, 'datum'>) => (n ? erfasst.reduce((s, t) => s + t[f], 0) / n : 0)
  const kcalSchnitt = schnitt('kcal')
  const bilanz = erfasst.reduce((s, t) => s + (t.kcal - einst.kcal_ziel), 0)
  const e4 = schnitt('eiweiss_g') * 4, k4 = schnitt('kohlenhydrate_g') * 4, f9 = schnitt('fett_g') * 9
  const mSumme = e4 + k4 + f9
  const pct = (v: number) => (mSumme ? Math.round((v / mSumme) * 100) : 0)

  const titel = ende === heute
    ? `Letzte ${zeitraum} Tage`
    : `${zuDatum(start).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })} – ${zuDatum(ende).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })}`
  const zeitraumText = `${zuDatum(start).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })} – ${zuDatum(ende).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}`
  const aktivTag = tage.find((t) => t.datum === aktiv)
  const amEnde = ende >= heute

  const wechsle = (z: Zeitraum) => {
    setZeitraum(z)
    setAktiv(undefined)
    setEnde(heute)
  }
  const blaettern = (r: -1 | 1) => {
    setAktiv(undefined)
    const neu = tagVerschieben(ende, r * zeitraum)
    setEnde(neu > heute ? heute : neu)
  }

  return (
    <section>
      <div className="seitenkopf">
        <h1>Verlauf</h1>
        <div className="segment" role="tablist">
          <button className={zeitraum === 7 ? 'aktiv' : ''} onClick={() => wechsle(7)}>7 Tage</button>
          <button className={zeitraum === 30 ? 'aktiv' : ''} onClick={() => wechsle(30)}>30 Tage</button>
        </div>
      </div>

      <div className="tag-kopf" style={{ margin: '12px 0 14px' }}>
        <button className="pfeil" aria-label="Zurück" onClick={() => blaettern(-1)}><Icon name="links" /></button>
        <div style={{ textAlign: 'center', flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>{titel}</div>
          <div className="klein">{zeitraumText}{zeitraum === 7 ? ` · KW ${kalenderwoche(start)}${kalenderwoche(start) !== kalenderwoche(ende) ? `/${kalenderwoche(ende)}` : ''}` : ''}</div>
        </div>
        <button className="pfeil" aria-label="Weiter" disabled={amEnde} onClick={() => blaettern(1)}><Icon name="rechts" /></button>
      </div>

      <div className="kpis">
        <div className="kpi">
          <div className="kpi-label">Ø pro Tag</div>
          <div className="kpi-wert">{n ? fmt(kcalSchnitt) : '–'} <span className="klein">kcal</span></div>
          <div className="klein">Ziel {fmt(einst.kcal_ziel)}</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Ø Eiweiß</div>
          <div className="kpi-wert">{n ? fmt(schnitt('eiweiss_g')) : '–'} <span className="klein">g</span></div>
          <div className="klein">Ziel {einst.eiweiss_ziel_g} g</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Tage erfasst</div>
          <div className="kpi-wert">{tage.filter((t) => t.anzahl > 0).length}<span className="klein"> / {tage.filter((t) => t.datum <= heute).length}</span></div>
          <div className="klein">{ohneHeute ? 'Ø und Bilanz ohne heute' : 'nur Tage mit Einträgen zählen'}</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Bilanz zum Ziel</div>
          <div className="kpi-wert" style={{ color: n ? (bilanz > 0 ? 'var(--warn)' : 'var(--akzent)') : undefined }}>
            {n ? `${bilanz > 0 ? '+' : '−'}${fmt(Math.abs(bilanz))}` : '–'} <span className="klein">kcal</span>
          </div>
          <div className="klein">{n ? `≈ ${bilanz > 0 ? '+' : '−'}${fmt(Math.abs(bilanz) / KCAL_PRO_KG, 2)} kg (grob)` : 'noch keine Daten'}</div>
        </div>
      </div>

      <div className="karte">
        <div className="karte-kopf">
          <h2>Kalorien pro Tag</h2>
          <span className="klein">Tippen für Details</span>
        </div>
        <Balkendiagramm tage={tage} ziel={einst.kcal_ziel} aktiv={aktiv} setAktiv={setAktiv} heute={heute} />
        {aktivTag ? (
          <div className="tooltip" role="status">
            <div>
              <div>{zuDatum(aktivTag.datum).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'short' })}</div>
              <b>{fmt(aktivTag.kcal)} kcal</b>
              <div>E {Math.round(aktivTag.eiweiss_g)} g · KH {Math.round(aktivTag.kohlenhydrate_g)} g · F {Math.round(aktivTag.fett_g)} g</div>
            </div>
            {aktivTag.datum <= heute && <button onClick={() => oeffneTag(aktivTag.datum)}>Öffnen</button>}
          </div>
        ) : null}
      </div>

      <div className="karte">
        <h2>Nährstoff-Verteilung</h2>
        {mSumme > 0 ? (
          <>
            <div className="verteilung" role="img" aria-label={`Eiweiß ${pct(e4)} %, Kohlenhydrate ${pct(k4)} %, Fett ${pct(f9)} %`}>
              <span style={{ width: `${pct(e4)}%`, background: 'var(--eiweiss)' }} />
              <span style={{ width: `${pct(k4)}%`, background: 'var(--kh)' }} />
              <span style={{ width: `${pct(f9)}%`, background: 'var(--fett)' }} />
            </div>
            <div className="legende">
              <span><i style={{ background: 'var(--eiweiss)' }} />Eiweiß {pct(e4)} % · Ø {fmt(schnitt('eiweiss_g'))} g</span>
              <span><i style={{ background: 'var(--kh)' }} />Kohlenhydrate {pct(k4)} % · Ø {fmt(schnitt('kohlenhydrate_g'))} g</span>
              <span><i style={{ background: 'var(--fett)' }} />Fett {pct(f9)} % · Ø {fmt(schnitt('fett_g'))} g</span>
            </div>
            <p className="klein" style={{ marginBottom: 0 }}>Anteil an den Kalorien (Eiweiß/KH 4 kcal/g, Fett 9 kcal/g).</p>
          </>
        ) : (
          <div className="leer">Noch keine Einträge in diesem Zeitraum.</div>
        )}
      </div>

      {eintraege.length > 0 && (() => {
        const top = topLebensmittel(eintraege)
        const max = top[0]?.kcal || 1
        const gesamt = eintraege.reduce((x, e) => x + e.kcal, 0) || 1
        return (
          <div className="karte">
            <div className="karte-kopf">
              <h2>Größte Kalorienquellen</h2>
              <span className="klein">Anteil am Zeitraum</span>
            </div>
            {top.map((t, i) => (
              <div key={t.name} className="top-zeile">
                <span className="rang">{i + 1}</span>
                <div style={{ minWidth: 0 }}>
                  <div className="eintrag-name">{t.name}</div>
                  <div className="top-balken" style={{ width: `${(t.kcal / max) * 100}%` }} />
                </div>
                <span className="zeile-wert">{fmt(t.kcal)} <span className="klein">kcal · {t.mal}× · {Math.round((t.kcal / gesamt) * 100)} %</span></span>
              </div>
            ))}
          </div>
        )
      })()}

      <div className="karte">
        <h2>Alle Tage</h2>
        <div className="liste">
          {tage.filter((t) => t.datum <= heute).reverse().map((t) => {
            const diff = t.kcal - einst.kcal_ziel
            return (
              <button key={t.datum} className="zeile" onClick={() => oeffneTag(t.datum)}>
                <span>{zuDatum(t.datum).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' })}</span>
                <span className="klein">
                  {t.anzahl ? `${t.anzahl} ${t.anzahl === 1 ? 'Eintrag' : 'Einträge'} · ${diff > 0 ? '+' : '−'}${fmt(Math.abs(diff))} zum Ziel` : 'nichts erfasst'}
                </span>
                <span className="zeile-wert">{t.anzahl ? `${fmt(t.kcal)}` : '–'}</span>
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}
