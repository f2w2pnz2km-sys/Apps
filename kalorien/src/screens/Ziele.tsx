import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, datumKey, ladeEinstellungen, type Einstellungen, type Gewicht } from '../db'
import { AKTIVITAET, ZIELE, zielDelta, alter, berechneBedarf, mitBerechnetenZielen, profilVollstaendig } from '../bedarf'
import Icon from '../ui/Icon'
import { fmt, zuDatum } from '../ui/format'
import ZahlFeld from '../ui/ZahlFeld'
import { zahlLesen } from '../ui/zahl'
import { echterVerbrauch, gewichtTrend, zieleAusVerbrauch } from '../auswertung'
import { profilLinkErstellen } from '../profilLink'
import { toast } from '../ui/toast'
import GewichtBlatt from './GewichtBlatt'
import { prognose } from '../prognose'
import { bereich } from '../tagesziel'
import { ListeZeile, Segment } from '../ui/Liste'
import { gewichtSpeichern, kgGueltig, naechstesWiegen, wiegeTagKurz, wiegenInKalender } from '../wiegen'

const langesDatum = (d: string) => zuDatum(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })
const proWoche = (kg: number) => `${kg > 0 ? '+' : '−'}${fmt(Math.abs(kg), 2)} kg pro Woche`

/** Zeile mit Pfeil: zeigt den aktuellen Wert, Antippen klappt die Einstellung auf */
function Klapp({ icon, name, wert, startOffen = false, children }: {
  icon: string
  name: string
  wert?: ReactNode
  startOffen?: boolean
  children: ReactNode | ((zu: () => void) => ReactNode)
}) {
  const [auf, setAuf] = useState(startOffen)
  return (
    <div className={auf ? 'klapp auf' : 'klapp'}>
      <button className="lzeile" aria-expanded={auf} onClick={() => setAuf(!auf)}>
        <span className="lzeile-icon"><Icon name={icon} size={18} /></span>
        <span className="lzeile-text"><span className="lzeile-name">{name}</span></span>
        <span className="lzeile-wert">{wert}</span>
        <span className="lzeile-pfeil"><Icon name="rechts" size={18} /></span>
      </button>
      {auf && <div className="klapp-inhalt">{typeof children === 'function' ? children(() => setAuf(false)) : children}</div>}
    </div>
  )
}

export function Gewichtsverlauf({ werte }: { werte: Gewicht[] }) {
  const [aktiv, setAktiv] = useState<number>()
  if (werte.length < 2) return <p className="klein">Ab zwei Einträgen siehst du hier deinen Verlauf.</p>
  const B = 340, H = 150, L = 34, R = 10, O = 12, U = 22
  const kg = werte.map((w) => w.kg)
  const min = Math.floor(Math.min(...kg) - 1), max = Math.ceil(Math.max(...kg) + 1)
  const t0 = zuDatum(werte[0].datum).getTime(), t1 = zuDatum(werte[werte.length - 1].datum).getTime()
  const x = (d: string) => L + ((zuDatum(d).getTime() - t0) / Math.max(1, t1 - t0)) * (B - L - R)
  const y = (v: number) => O + (H - O - U) * (1 - (v - min) / (max - min))
  const trend = gewichtTrend(werte)
  const pfad = trend.map((w, i) => `${i ? 'L' : 'M'}${x(w.datum).toFixed(1)},${y(w.trend).toFixed(1)}`).join('')
  const a = aktiv !== undefined ? werte[aktiv] : undefined
  const kurz = (d: string) => zuDatum(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' })
  return (
    <>
      <svg viewBox={`0 0 ${B} ${H}`} className="diagramm" role="img" aria-label="Gewichtsverlauf">
        {[min, (min + max) / 2, max].map((v) => (
          <g key={v}>
            <line x1={L} x2={B - R} y1={y(v)} y2={y(v)} className="gitter" />
            <text x={L - 6} y={y(v) + 4} textAnchor="end" className="achse">{fmt(v, 1)}</text>
          </g>
        ))}
        <text x={L} y={H - 4} className="achse">{kurz(werte[0].datum)}</text>
        <text x={B - R} y={H - 4} textAnchor="end" className="achse">{kurz(werte[werte.length - 1].datum)}</text>
        <path d={pfad} className="linie" />
        {werte.map((w, i) => (
          <g key={w.datum} onClick={() => setAktiv(aktiv === i ? undefined : i)}>
            <circle cx={x(w.datum)} cy={y(w.kg)} r={aktiv === i ? 6 : 3.5} className={aktiv === i ? 'punkt' : 'punkt leise'} />
            <circle cx={x(w.datum)} cy={y(w.kg)} r={16} className="treffer" />
          </g>
        ))}
      </svg>
      {a && (
        <div className="tooltip" role="status">
          <span>{zuDatum(a.datum).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long' })}</span>
          <b>{fmt(a.kg, 1)} kg <span className="klein">Trend {fmt(trend[aktiv!].trend, 1)}</span></b>
        </div>
      )}
      <p className="klein" style={{ marginBottom: 0 }}>Linie = Trend (geglättet), Punkte = einzelne Wiegungen. Der Trend zeigt, wohin es wirklich geht.</p>
    </>
  )
}

export default function Ziele() {
  const gespeichert = useLiveQuery(ladeEinstellungen)
  const gewichte = useLiveQuery(() => db.gewicht.orderBy('datum').toArray())
  const echt = useLiveQuery(echterVerbrauch, [])
  const [e, setE] = useState<Einstellungen>()
  const [neuKg, setNeuKg] = useState('')
  const offen = useRef<() => Promise<void>>(undefined)
  const [listeOffen, setListeOffen] = useState(false)

  useEffect(() => {
    if (gespeichert && !e) setE(gespeichert)
  }, [gespeichert, e])
  // Automatisch speichern, sobald sich etwas ändert (kein „Speichern“ vergessen)
  useEffect(() => {
    if (!e || !gespeichert) return
    const neu = mitBerechnetenZielen({ ...e, profil_fertig: profilVollstaendig(e) || e.profil_fertig })
    offen.current = undefined
    if (JSON.stringify(neu) === JSON.stringify(gespeichert)) return
    const speichern = async () => {
      offen.current = undefined
      await db.einstellungen.put({ ...gespeichert, ...neu })
      // Berechnete Ziele auch hier übernehmen (sonst stünden unter „Eigene“ alte Werte) – außer es wurde schon weitergetippt
      setE((alt) => (alt === e ? neu : alt))
    }
    offen.current = speichern
    const t = setTimeout(speichern, 500)
    return () => clearTimeout(t)
  }, [e, gespeichert])
  // Seite schnell verlassen: letzte Änderung trotzdem noch speichern
  useEffect(() => () => { void offen.current?.() }, [])
  if (!e || !gewichte) return null

  const set = <K extends keyof Einstellungen>(k: K, v: Einstellungen[K]) => {
    setE((alt) => (alt ? { ...alt, [k]: v } : alt))
  }
  const voll = profilVollstaendig(e)
  const fehlt = [
    !e.geschlecht && 'Geschlecht',
    !(e.groesse_cm > 100) && 'Größe',
    !(e.gewicht_kg > 30) && 'Gewicht',
    !(alter(e.geburtsdatum) >= 14) && 'Geburtsdatum',
  ].filter(Boolean) as string[]
  const b = voll ? berechneBedarf(e) : undefined
  const a = alter(e.geburtsdatum)
  const koerperFehlt = fehlt.some((x) => x !== 'Gewicht')

  const gewichtEintragen = async () => {
    const kg = zahlLesen(neuKg)
    if (!kgGueltig(kg)) return
    await gewichtSpeichern(kg)
    set('gewicht_kg', kg)
    toast(`${fmt(kg, 1)} kg gespeichert`)
    setNeuKg('')
  }

  /** Nach Änderungen in der Liste: Profil bekommt das neueste Gewicht */
  const gewichtGeaendert = async () => {
    const neueste = await db.gewicht.orderBy('datum').last()
    if (neueste && neueste.kg !== e.gewicht_kg) set('gewicht_kg', neueste.kg)
  }

  const letzte = gewichte[gewichte.length - 1]
  const erste = gewichte[0]
  // Noch keine Wiegung? Dann zählt das Gewicht aus dem Profil als Start
  const basis = gewichte.length ? gewichte : e.gewicht_kg > 30 ? [{ datum: datumKey(), kg: e.gewicht_kg }] : []
  const p = e.zielgewicht_kg > 30 ? prognose(basis, e.zielgewicht_kg) : undefined
  const startKg = basis[0]?.kg
  const naechste = naechstesWiegen(letzte?.datum, e.wiegen_alle)

  const b_ = bereich(e)
  const gewichtJetzt = letzte?.kg ?? (e.gewicht_kg > 30 ? e.gewicht_kg : undefined)

  return (
    <section>
      <h1>Ziele</h1>

      <div className="karte">
        <div className="karte-kopf">
          <h2 style={{ margin: 0 }}>Gewicht</h2>
          {letzte && erste && letzte !== erste && (() => {
            const t = gewichtTrend(gewichte)
            const d = t[t.length - 1].trend - t[0].trend
            return <span className="klein">Trend {d > 0 ? '+' : '−'}{fmt(Math.abs(d), 1)} kg seit {zuDatum(erste.datum).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })}</span>
          })()}
        </div>
        <div className="gewicht-jetzt">{gewichtJetzt ? fmt(gewichtJetzt, 1) : '–'} <span className="klein">kg{letzte ? ` · ${zuDatum(letzte.datum).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}` : ''}</span></div>
        <div className="plus-zeile" style={{ marginTop: 0, marginBottom: 12 }}>
          <div className="mit-einheit" style={{ flex: 1 }}>
            <input type="text" inputMode="decimal" aria-label="Heutiges Gewicht in kg" placeholder="Heute"
              value={neuKg} onChange={(x) => setNeuKg(x.target.value)} />
            <span>kg</span>
          </div>
          <button onClick={gewichtEintragen} disabled={!neuKg} ><Icon name="waage" size={20} /> Eintragen</button>
        </div>
        <label className="zielgewicht">
          <span>Dein Zielgewicht</span>
          <div className="mit-einheit">
            <ZahlFeld wert={e.zielgewicht_kg} placeholder="z. B. 80" setWert={(n) => set('zielgewicht_kg', n)} />
            <span>kg</span>
          </div>
        </label>
        {e.zielgewicht_kg > 30 && e.groesse_cm > 100 && e.zielgewicht_kg / (e.groesse_cm / 100) ** 2 < 18.5 && (
            <p className="klein warn-text">Das wäre Untergewicht (BMI unter 18,5). Bitte ein höheres Ziel wählen.</p>
          )}
        {p && (
          <div className="prognose">
            <div className="zeile-flex"><b>Ziel {fmt(e.zielgewicht_kg, 1)} kg</b><span className="klein">{p.art === 'erreicht' ? 'erreicht 🎉' : `noch ${fmt(p.rest, 1)} kg`}</span></div>
            {p.art !== 'erreicht' && Math.abs(startKg - e.zielgewicht_kg) > 0.1 && (
              <div className="balken-bahn"><div className="balken-fuell" style={{ width: `${Math.max(0, Math.min(100, (1 - p.rest / Math.abs(startKg - e.zielgewicht_kg)) * 100))}%` }} /></div>
            )}
            <div className="klein">
              {p.art === 'erreicht' ? 'Stark, geschafft!'
                : p.art === 'trend' ? `Bei deinem jetzigen Trend etwa am ${langesDatum(p.datum!)} · ${proWoche(p.proWoche!)}`
                  : p.art === 'beispiel' ? `Mit ${proWoche(p.proWoche!)} wärst du etwa am ${langesDatum(p.datum!)} da. Das ist nur ein Beispiel. Dein echtes Datum kommt ab 4 Wiegungen über mindestens 2 Wochen.`
                    : p.art === 'falsche-richtung' ? `Dein Trend geht gerade in die andere Richtung (${proWoche(p.proWoche!)}).`
                      : 'Dein Gewicht bewegt sich gerade kaum – noch kein Datum möglich.'}
            </div>
          </div>
        )}
        <Gewichtsverlauf werte={gewichte} />
      </div>

      <div className="lgruppe"><div className="lgruppe-inhalt">
        <Klapp icon="glocke" name="Ans Wiegen erinnern" wert={naechste ? wiegeTagKurz(naechste) : 'aus'}>
          <div className="feld">
          <span className="klein">Erinnern alle … Tage</span>
          <Segment label="Ans Wiegen erinnern" wert={String(e.wiegen_alle)} setWert={(x) => set('wiegen_alle', Number(x))}
            optionen={[['3', '3'], ['7', '7'], ['14', '14'], ['0', 'Aus']]} />
          </div>
        {naechste && (
          <>
            <div className="plus-zeile" style={{ marginTop: 0, marginBottom: 6 }}>
              <input type="time" style={{ flex: 1, minWidth: 0 }} aria-label="Uhrzeit zum Wiegen" value={e.wiegen_zeit} onChange={(x) => x.target.value && set('wiegen_zeit', x.target.value)} />
              <button className="sekundaer" onClick={() => wiegenInKalender(e, naechste)}><Icon name="glocke" size={18} /> In den Kalender</button>
            </div>
            <p className="klein" style={{ marginTop: 0 }}>Dein iPhone meldet sich dann am Abend davor („Morgen früh bitte wiegen“) und morgens. In der App erinnert dich „Heute“ auch ohne Kalender.</p>
          </>
        )}
        </Klapp>
        <ListeZeile icon="waage" name="Alle Wiegungen" wert={fmt(gewichte.length)} onClick={() => setListeOffen(true)} />
      </div></div>
      {listeOffen && <GewichtBlatt werte={gewichte} zu={() => setListeOffen(false)} geaendert={gewichtGeaendert} />}

      <div className="lgruppe">
        <div className="lgruppe-titel">Dein Plan</div>
        <div className="lgruppe-inhalt">
          <Klapp icon="ziele" name="Ziel" wert={ZIELE.find((z) => z.wert === e.ziel)?.titel}>
            {(zu) => (
          <div className="auswahl drei">
            {ZIELE.map((z) => (
              <button key={z.wert} className={e.ziel === z.wert ? 'option aktiv' : 'option'} onClick={() => { set('ziel', z.wert); zu() }}>
                <span>{z.titel}</span>
                <span className="klein">{z.kcal ? `${z.kcal > 0 ? '+' : '−'}${Math.abs(z.kcal)} kcal` : '± 0 kcal'}</span>
              </button>
            ))}
          </div>
            )}
          </Klapp>
          <Klapp icon="flamme" name="Sport & Alltag" wert={AKTIVITAET.find((s) => s.pal === e.aktivitaet)?.titel}>
            {(zu) => (
          <div className="auswahl">
            {AKTIVITAET.map((s) => (
              <button key={s.pal} className={e.aktivitaet === s.pal ? 'option aktiv' : 'option'} onClick={() => { set('aktivitaet', s.pal); zu() }}>
                <span>{s.titel} <span className="klein">· Faktor {fmt(s.pal, 3)}</span></span>
                <span className="klein">{s.text}</span>
              </button>
            ))}
          </div>
            )}
          </Klapp>
          <Klapp icon="essen" name="Tagesziele" wert={b_ ? `${fmt(e.bereich_von)}–${fmt(e.bereich_bis)} kcal` : `${fmt(e.ziele_auto && b ? b.kcal : e.kcal_ziel)} kcal`}>
          <div className="segment" style={{ marginBottom: 12 }}>
            <button className={e.ziele_auto ? 'aktiv' : ''} onClick={() => set('ziele_auto', true)}>Automatisch</button>
            <button className={!e.ziele_auto ? 'aktiv' : ''} onClick={() => set('ziele_auto', false)}>Eigene</button>
          </div>
        {e.ziele_auto ? (
          <p className="klein" style={{ marginTop: 0 }}>Die Ziele kommen aus deinem Profil und passen sich an, wenn du ein neues Gewicht einträgst.</p>
        ) : (
          <div className="raster">
            {([
              ['kcal_ziel', 'Kalorien', 'kcal'],
              ['eiweiss_ziel_g', 'Eiweiß', 'g'],
              ['kohlenhydrate_ziel_g', 'Kohlenhydrate', 'g'],
              ['fett_ziel_g', 'Fett', 'g'],
              ['wasser_ziel_ml', 'Wasser', 'ml'],
            ] as const).map(([k, l, u]) => (
              <label key={k} className="feld">
                {l}
                <div className="mit-einheit">
                  <ZahlFeld wert={e[k]} stellen={0} setWert={(n) => set(k, Math.round(n))} />
                  <span>{u}</span>
                </div>
              </label>
            ))}
          </div>
        )}
        <label className="schalter-zeile">
          <input type="checkbox" checked={e.bereich_an} onChange={(x) => set('bereich_an', x.target.checked)} />
          <span>
            <b>Kalorienbereich</b>
            <span className="klein">Zeigt deinen Tag als Bereich statt als harte Grenze – ohne „drüber“ und „drunter“.</span>
          </span>
        </label>
        {e.bereich_an && (
          <div className="raster" style={{ marginTop: 10 }}>
            {([['bereich_von', 'Von'], ['bereich_bis', 'Bis']] as const).map(([k, l]) => (
              <label key={k} className="feld">
                {l}
                <div className="mit-einheit">
                  <ZahlFeld wert={e[k]} stellen={0} setWert={(n) => set(k, Math.round(n))} />
                  <span>kcal</span>
                </div>
              </label>
            ))}
          </div>
        )}
        {e.bereich_an && !bereich(e) && <p className="fehler">„Bis“ muss größer als „Von“ sein (mindestens 1.000 kcal).</p>}
        {!e.bereich_an && (
          <label className="schalter-zeile">
            <input type="checkbox" checked={!!e.wochen_budget} onChange={(x) => set('wochen_budget', x.target.checked)} />
            <span>
              <b>Wochen-Budget</b>
              <span className="klein">Weniger gegessen? Der Rest wandert in die übrigen Tage der Woche (Mo–So). Zu viel? Die nächsten Tage werden etwas knapper. Tage ohne Einträge zählen neutral.</span>
            </span>
          </label>
        )}
          </Klapp>
          {b && (
            <Klapp icon="info" name="Dein Bedarf" wert={`${fmt(echt?.kcal ?? b.gesamtumsatz)} kcal`}>
          <div className="bedarf-gross">
            <div className="kpi-label">{bereich(e) ? 'Rechnerisch für dein Ziel' : 'Tagesziel'}</div>
            <div className="kpi-wert">{fmt(e.ziele_auto ? b.kcal : e.kcal_ziel)} <span className="klein">kcal</span></div>
            {!e.ziele_auto && <div className="klein">Eigenes Ziel · die Formel käme auf {fmt(b.kcal)} kcal</div>}
          </div>
          <div className="bedarf-zeilen">
            <div className="bedarf-zeile"><span>Grundumsatz <span className="klein">(in Ruhe)</span></span><b>{fmt(b.grundumsatz)} kcal</b></div>
            <div className="bedarf-zeile"><span>Gesamtumsatz <span className="klein">(× {fmt(e.aktivitaet, 3)})</span></span><b>{fmt(b.gesamtumsatz)} kcal</b></div>
            <div className="bedarf-zeile"><span><i className="punkt-farbe" style={{ background: 'var(--eiweiss)' }} />Eiweiß</span><b>{b.eiweiss_g} g</b></div>
            <div className="bedarf-zeile"><span><i className="punkt-farbe" style={{ background: 'var(--kh)' }} />Kohlenhydrate</span><b>{b.kohlenhydrate_g} g</b></div>
            <div className="bedarf-zeile"><span><i className="punkt-farbe" style={{ background: 'var(--fett)' }} />Fett</span><b>{b.fett_g} g</b></div>
            <div className="bedarf-zeile"><span>Wasser</span><b>{fmt(b.wasser_ml / 1000, 1)} l</b></div>
            <div className="bedarf-zeile"><span>BMI</span><b>{fmt(b.bmi, 1)} · {b.bmiText}</b></div>
          </div>
          <details style={{ marginTop: 12 }}>
            <summary className="klein">Wie wird das berechnet?</summary>
            <p className="klein">
              Grundumsatz nach Mifflin-St Jeor: 10 × Gewicht + 6,25 × Größe − 5 × Alter {e.geschlecht === 'w' ? '− 161' : '+ 5'}.
              Mal Aktivitätsfaktor = Gesamtumsatz, dazu dein Ziel ({zielDelta(e) ? `${zielDelta(e) > 0 ? '+' : '−'}${Math.abs(zielDelta(e))} kcal` : 'Gewicht halten'}, nie unter den Grundumsatz).
              Eiweiß {e.ziel === 'abnehmen' ? '2,0' : '1,8'} g pro kg, Fett 30 % der Kalorien, Rest Kohlenhydrate, Wasser 35 ml pro kg.
              Das ist eine Schätzung – ob sie passt, zeigt dein Gewicht nach 2–3 Wochen.
            </p>
          </details>
              <h3 style={{ marginTop: 18 }}>Dein echter Verbrauch</h3>
          {echt ? (
            <>
              <div className="bedarf-gross">
                <div className="kpi-wert">{fmt(echt.kcal)} <span className="klein">kcal/Tag</span></div>
                <div className="klein">
                  {Math.abs(echt.kcal - b.gesamtumsatz) < 100 ? 'passt gut zur Formel' : echt.kcal > b.gesamtumsatz
                    ? `${fmt(echt.kcal - b.gesamtumsatz)} kcal mehr als die Formel`
                    : `${fmt(b.gesamtumsatz - echt.kcal)} kcal weniger als die Formel`}
                </div>
              </div>
              <p className="klein">
                Aus {echt.erfassteTage} erfassten Tagen (Ø {fmt(echt.schnittKcal)} kcal) und {echt.aenderungKg > 0 ? '+' : echt.aenderungKg < 0 ? '−' : '±'}{fmt(Math.abs(echt.aenderungKg), 1)} kg in {echt.tage} Tagen.
                Grobe Schätzung – Wasser im Körper schwankt. Je mehr Tage, desto genauer.
              </p>
              {!e.ziele_auto ? null : (
                <button className="sekundaer voll" onClick={() => {
                                setE({ ...e, ziele_auto: false, ...zieleAusVerbrauch(e, echt.kcal), ...(e.wasser_eigen ? {} : { wasser_ziel_ml: b.wasser_ml }) })
                  toast('Übernommen – neues Tagesziel gespeichert')
                }}>Als Tagesziel nehmen ({fmt(zieleAusVerbrauch(e, echt.kcal).kcal_ziel)} kcal)</button>
              )}
            </>
          ) : (
            <p className="klein" style={{ margin: 0 }}>
              Die Formel ist nur ein Startwert. Wiege dich 1–2× pro Woche (morgens, nach dem Klo) und trag dein Essen ein.
              Nach etwa 2 Wochen rechnet die App hier aus, was du wirklich verbrauchst.
            </p>
          )}
            </Klapp>
          )}
        </div>
      </div>

      <div className="lgruppe">
        <div className="lgruppe-titel">Über dich</div>
        <div className="lgruppe-inhalt">
          <Klapp icon="mehr" name="Körperdaten" startOffen={koerperFehlt} wert={koerperFehlt ? 'fehlt noch' : `${fmt(e.groesse_cm)} cm · ${a} Jahre`}>
        <div className="feld">
          Geschlecht (für die Formel)
          <div className="auswahl zwei">
            <button className={e.geschlecht === 'm' ? 'option aktiv' : 'option'} onClick={() => set('geschlecht', 'm')}>Männlich</button>
            <button className={e.geschlecht === 'w' ? 'option aktiv' : 'option'} onClick={() => set('geschlecht', 'w')}>Weiblich</button>
          </div>
        </div>
          <label className="feld">
            Größe
            <div className="mit-einheit">
              <ZahlFeld wert={e.groesse_cm} stellen={0} placeholder="z. B. 180" setWert={(n) => set('groesse_cm', n)} />
              <span>cm</span>
            </div>
          </label>
        <label className="feld">
          Geburtsdatum{a > 0 ? ` · ${a} Jahre` : ''}
          <input type="date" value={e.geburtsdatum} max={datumKey()} onChange={(x) => set('geburtsdatum', x.target.value)} />
        </label>
            <button className="sekundaer voll" onClick={async () => {
              const link = profilLinkErstellen(e)
              try { await navigator.clipboard.writeText(link); toast('Profil-Link kopiert (z. B. für ein neues Handy)') }
              catch { prompt('Profil-Link', link) }
            }}>Profil-Link kopieren</button>
          </Klapp>
        </div>
        <div className={fehlt.length ? 'lgruppe-fuss fehler' : 'lgruppe-fuss'}>{fehlt.length ? `Für deinen Bedarf fehlt noch: ${fehlt.join(', ')}` : 'Alles wird automatisch gespeichert.'}</div>
      </div>
    </section>
  )
}
