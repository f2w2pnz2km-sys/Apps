import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, datumKey, ladeEinstellungen, summe } from '../db'
import Icon from '../ui/Icon'
import { topLebensmittel } from '../auswertung'
import { fmt, kalenderwoche, tagVerschieben, zuDatum } from '../ui/format'
import { Gewichtsverlauf } from './Ziele'
import BerichtKarte from './BerichtKarte'
import EssmusterKarte from './EssmusterKarte'
import { bereich, type Bereich } from '../tagesziel'

type Zeitraum = 7 | 30 | 90

interface Tag {
  datum: string
  kcal: number
  eiweiss_g: number
  kohlenhydrate_g: number
  fett_g: number
  anzahl: number
}

const KCAL_PRO_KG = 7700 // Faustregel, grob

function Balkendiagramm({ tage, ziel, ber, aktiv, setAktiv, heute }: {
  tage: Tag[]; ziel: number; ber?: Bereich; aktiv?: string; setAktiv: (d?: string) => void; heute: string
}) {
  const B = 340, H = 190, L = 6, R = 6, O = 18, U = 22
  const max = Math.max((ber?.bis ?? ziel) * 1.15, ...tage.map((t) => t.kcal), 500)
  const breit = (B - L - R) / tage.length
  const y = (v: number) => O + (H - O - U) * (1 - v / max)
  const lueckeAnteil = tage.length > 10 ? 0.25 : 0.38
  const bw = Math.max(3, breit * (1 - lueckeAnteil))
  const zy = y(ziel)
  return (
    <svg viewBox={`0 0 ${B} ${H}`} className="diagramm" role="img" aria-label="Kalorien pro Tag">
      <line x1={L} x2={B - R} y1={H - U} y2={H - U} className="gitter" />
      {ber ? (
          <rect x={L} y={y(ber.bis)} width={B - L - R} height={y(ber.von) - y(ber.bis)} rx={4} className="bereich-band" />
      ) : (
        <>
          <line x1={L} x2={B - R} y1={zy} y2={zy} className="zielinie" />
          <text x={B - R} y={zy - 5} textAnchor="end" className="ziel-text">Ziel {fmt(ziel)}</text>
        </>
      )}
      {tage.map((t, i) => {
        const x = L + i * breit + (breit - bw) / 2
        const h = t.kcal > 0 ? Math.max(4, H - U - y(t.kcal)) : 0
        const klasse = `balken${aktiv && t.datum !== aktiv ? ' leise' : ''}${ber && t.kcal >= ber.von && t.kcal <= ber.bis ? ' gut' : ''}`
        const d = zuDatum(t.datum)
        const zeigeLabel = tage.length <= 7 || (tage.length <= 31 ? d.getDay() === 1 : d.getDate() === 1)
        return (
          <g key={t.datum}>
            {h > 0 && <rect x={x} y={H - U - h} width={bw} height={h} rx={Math.min(4, bw / 2)} className={klasse} />}
            {zeigeLabel && (
              <text x={x + bw / 2} y={H - 6} textAnchor="middle" className="achse" style={t.datum === heute ? { fontWeight: 700, fill: 'var(--text)' } : undefined}>
                {tage.length <= 7 ? d.toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '') : tage.length > 31 ? d.toLocaleDateString('de-DE', { month: 'short' }) : `${d.getDate()}.${d.getMonth() + 1}.`}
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
  const vorStart = tagVerschieben(start, -zeitraum)
  const eintraege = useLiveQuery(() => db.eintraege.where('datum').between(start, ende, true, true).toArray(), [start, ende])
  const davor = useLiveQuery(() => db.eintraege.where('datum').between(vorStart, start, true, false).toArray(), [vorStart, start])
  const infos = useLiveQuery(async () => new Map((await db.tage.where('datum').between(vorStart, ende, true, true).toArray()).map((t) => [t.datum, t])), [vorStart, ende])
  const gewichte = useLiveQuery(() => db.gewicht.where('datum').between(start, ende, true, true).toArray(), [start, ende])
  // pro Tag gruppieren statt für jeden Tag alle Einträge zu durchsuchen
  const proTag = useMemo(() => {
    const m = new Map<string, NonNullable<typeof eintraege>>()
    for (const e of [...(eintraege ?? []), ...(davor ?? [])]) {
      const l = m.get(e.datum)
      if (l) l.push(e)
      else m.set(e.datum, [e])
    }
    return m
  }, [eintraege, davor])
  if (!einst || !eintraege || !davor || !infos || !gewichte) {
    return <section><div className="platzhalter" style={{ height: 50 }} /><div className="platzhalter" style={{ height: 180 }} /><div className="platzhalter" style={{ height: 220 }} /></section>
  }

  const ber = bereich(einst)
  const imBereich = (t: Tag) => !!ber && t.kcal >= ber.von && t.kcal <= ber.bis
  const tageAus = (von: string): Tag[] => Array.from({ length: zeitraum }, (_, i) => {
    const datum = tagVerschieben(von, i)
    const l = proTag.get(datum) ?? []
    return { datum, anzahl: l.length, ...summe(l) }
  })
  const tage = tageAus(start)
  // Welche Tage zählen für den Schnitt? Gibt es als „vollständig“ markierte Tage, nur diese –
  // sonst alle Tage mit Einträgen außer heute (läuft noch).
  const zaehlende = (liste: Tag[]) => {
    const voll = liste.filter((t) => infos.get(t.datum)?.vollstaendig && t.anzahl > 0)
    if (voll.length) return { tage: voll, nurVoll: true }
    const fertig = liste.filter((t) => t.anzahl > 0 && t.datum < heute)
    return { tage: fertig.length ? fertig : liste.filter((t) => t.anzahl > 0), nurVoll: false }
  }
  const { tage: erfasst, nurVoll } = zaehlende(tage)
  const ohneHeute = !nurVoll && erfasst.length > 0 && !erfasst.some((t) => t.datum === heute) && tage.some((t) => t.datum === heute && t.anzahl > 0)
  const n = erfasst.length
  const schnitt = (f: keyof Omit<Tag, 'datum'>) => (n ? erfasst.reduce((s, t) => s + t[f], 0) / n : 0)
  const vorher = zaehlende(tageAus(vorStart)).tage
  const vorherSchnitt = vorher.length ? vorher.reduce((s, t) => s + t.kcal, 0) / vorher.length : undefined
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
          <button className={zeitraum === 7 ? 'aktiv' : ''} onClick={() => wechsle(7)}>Woche</button>
          <button className={zeitraum === 30 ? 'aktiv' : ''} onClick={() => wechsle(30)}>Monat</button>
          <button className={zeitraum === 90 ? 'aktiv' : ''} onClick={() => wechsle(90)}>3 Mon.</button>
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
          <div className="klein">
            {n && vorherSchnitt !== undefined
              ? Math.abs(kcalSchnitt - vorherSchnitt) < 10 ? 'wie im Zeitraum davor' : ber ? `davor Ø ${fmt(vorherSchnitt)}` : `${kcalSchnitt - vorherSchnitt > 0 ? '+' : '−'}${fmt(Math.abs(kcalSchnitt - vorherSchnitt))} ggü. davor`
              : ber ? `Bereich ${fmt(ber.von)}–${fmt(ber.bis)}` : `Ziel ${fmt(einst.kcal_ziel)}`}
          </div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Ø Eiweiß</div>
          <div className="kpi-wert">{n ? fmt(schnitt('eiweiss_g')) : '–'} <span className="klein">g</span></div>
          <div className="klein">Ziel {einst.eiweiss_ziel_g} g</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Tage erfasst</div>
          <div className="kpi-wert">{tage.filter((t) => t.anzahl > 0).length}<span className="klein"> / {tage.filter((t) => t.datum <= heute).length}</span></div>
          <div className="klein">{nurVoll ? 'Ø nur aus vollständigen Tagen' : ohneHeute ? ber ? 'Ø ohne heute' : 'Ø und Bilanz ohne heute' : 'nur Tage mit Einträgen zählen'}</div>
        </div>
        {ber ? (
          <div className="kpi">
            <div className="kpi-label">Im Bereich</div>
            <div className="kpi-wert">{n ? erfasst.filter(imBereich).length : '–'} <span className="klein">{n ? `von ${n} ${n === 1 ? 'Tag' : 'Tagen'}` : ''}</span></div>
            <div className="klein">{fmt(ber.von)}–{fmt(ber.bis)} kcal</div>
          </div>
        ) : (
        <div className="kpi">
          <div className="kpi-label">Bilanz zum Ziel</div>
          <div className="kpi-wert" style={{ color: n ? (bilanz > 0 ? 'var(--warn)' : 'var(--akzent)') : undefined }}>
            {n ? `${bilanz > 0 ? '+' : '−'}${fmt(Math.abs(bilanz))}` : '–'} <span className="klein">kcal</span>
          </div>
          <div className="klein">{n ? `≈ ${bilanz > 0 ? '+' : '−'}${fmt(Math.abs(bilanz) / KCAL_PRO_KG, 2)} kg (grob)` : 'noch keine Daten'}</div>
        </div>
        )}
      </div>

      <div className="karte">
        <div className="karte-kopf">
          <h2>Kalorien pro Tag</h2>
          <span className="klein">{ber ? 'Grün = dein Bereich' : 'Tippen für Details'}</span>
        </div>
        <Balkendiagramm tage={tage} ziel={einst.kcal_ziel} ber={ber} aktiv={aktiv} setAktiv={setAktiv} heute={heute} />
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

      {gewichte.length > 0 && (
        <div className="karte">
          <div className="karte-kopf">
            <h2>Gewichtstrend</h2>
            {gewichte.length > 1 && (
              <span className="klein">{(() => {
                const d = gewichte[gewichte.length - 1].kg - gewichte[0].kg
                return `${d > 0 ? '+' : d < 0 ? '−' : '±'}${fmt(Math.abs(d), 1)} kg im Zeitraum`
              })()}</span>
            )}
          </div>
          <Gewichtsverlauf werte={gewichte} />
        </div>
      )}

      <div className="karte">
        <h2>Nährstoff-Verteilung</h2>
        {mSumme > 0 ? (
          <>
            <div className="verteilung" role="img" aria-label={`Eiweiß ${pct(e4)} %, Kohlenhydrate ${pct(k4)} %, Fett ${pct(f9)} %`}>
              <span style={{ width: `${(e4 / mSumme) * 100}%`, background: 'var(--eiweiss)' }} />
              <span style={{ width: `${(k4 / mSumme) * 100}%`, background: 'var(--kh)' }} />
              <span style={{ width: `${(f9 / mSumme) * 100}%`, background: 'var(--fett)' }} />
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

      <BerichtKarte eintraege={erfasst.flatMap((t) => proTag.get(t.datum) ?? [])} tage={n} geschlecht={einst.geschlecht} />
      <EssmusterKarte tage={erfasst} eintraege={erfasst.flatMap((t) => proTag.get(t.datum) ?? [])} />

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
        <p className="klein" style={{ marginTop: 0 }}>Halb eingetragene Tage verfälschen den Schnitt. Auf „Heute“ über ⋯ → „Tag ist vollständig“ markieren – dann zählen nur diese Tage.</p>
        <div className="liste">
          {tage.filter((t) => t.datum <= heute).reverse().map((t) => {
            const diff = t.kcal - einst.kcal_ziel
            const info = infos.get(t.datum)
            return (
              <button key={t.datum} className="zeile" onClick={() => oeffneTag(t.datum)}>
                <span>{zuDatum(t.datum).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' })}{info?.vollstaendig && <Icon name="check" size={14} className="voll-haken" />}</span>
                <span className="klein">
                  {t.anzahl ? `${t.anzahl} ${t.anzahl === 1 ? 'Eintrag' : 'Einträge'}${ber ? (imBereich(t) ? ' · im Bereich ✓' : '') : ` · ${diff > 0 ? '+' : '−'}${fmt(Math.abs(diff))} zum Ziel`}` : 'nichts erfasst'}
                  {info?.notiz ? ` · „${info.notiz}“` : ''}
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
