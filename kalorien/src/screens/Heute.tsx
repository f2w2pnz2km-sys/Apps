import { profilVollstaendig } from '../bedarf'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, datumKey, eintraegeKopieren, ladeEinstellungen, summe, wasserHinzu, istWasserEintrag, type MahlzeitTyp } from '../db'
import { checkinErledigt, checkinFaellig, echterVerbrauch, serie } from '../auswertung'
import { toast } from '../ui/toast'
import { useState } from 'react'
import type { Ansicht } from '../App'
import FotoBild from './FotoBild'
import NaehrstoffBlatt from './NaehrstoffBlatt'
import { tagMikro } from '../mikroTag'
import { NS_NACH_KEY, tagesziel, type MikroKey } from '../mikro'
import AlkoholZeile from '../ui/AlkoholZeile'
import Icon from '../ui/Icon'
import { fmt, tagVerschieben, tagTitel, tagUnterzeile, wochenStart } from '../ui/format'

const MAHLZEITEN: MahlzeitTyp[] = ['Frühstück', 'Mittag', 'Abend', 'Snack', 'Getränk']

function Ring({ gegessen, ziel }: { gegessen: number; ziel: number }) {
  const r = 74
  const u = 2 * Math.PI * r
  const anteil = Math.min(1, ziel ? gegessen / ziel : 0)
  const rest = Math.round(ziel - gegessen)
  const ueber = rest < 0
  return (
    <svg viewBox="0 0 172 172" className="ring" role="img" aria-label={`${fmt(gegessen)} von ${fmt(ziel)} kcal gegessen`}>
      <defs>
        <linearGradient id="ring-verlauf" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" className="ring-verlauf-1" />
          <stop offset="1" className="ring-verlauf-2" />
        </linearGradient>
      </defs>
      <circle cx="86" cy="86" r={r} className="ring-bg" strokeWidth="14" />
      {anteil > 0 && (
        <circle cx="86" cy="86" r={r} className={ueber ? 'ring-fg ueber' : 'ring-fg'} strokeWidth="14"
          strokeDasharray={`${anteil * u} ${u}`} transform="rotate(-90 86 86)" />
      )}
      <text x="86" y="86" textAnchor="middle" className="ring-zahl">{fmt(Math.abs(rest))}</text>
      <text x="86" y="108" textAnchor="middle" className="ring-label">{ueber ? 'kcal drüber' : 'kcal übrig'}</text>
    </svg>
  )
}

function Makro({ label, wert, ziel, farbe }: { label: string; wert: number; ziel: number; farbe: string }) {
  return (
    <div>
      <div className="makro-kopf"><span>{label}</span></div>
      <div className="balken-bahn" role="meter" aria-label={label} aria-valuenow={Math.round(wert)} aria-valuemax={ziel}>
        <div className="balken-fuell" style={{ width: `${Math.min(100, ziel ? (wert / ziel) * 100 : 0)}%`, background: farbe }} />
      </div>
      <div className="makro-wert">{Math.round(wert)} <span className="klein">/ {ziel} g</span></div>
    </div>
  )
}

const istHeuteCheck = (tag: string) => tag === datumKey()

export default function Heute({ tag, setTag, geh }: { tag: string; setTag: (t: string) => void; geh: (a: Ansicht) => void }) {
  const eintraege = useLiveQuery(() => db.eintraege.where('datum').equals(tag).sortBy('zeitpunkt'), [tag])
  const ziel = useLiveQuery(ladeEinstellungen)
  const wasser = useLiveQuery(() => db.wasser.get(tag), [tag])
  const vortag = useLiveQuery(() => db.eintraege.where('datum').equals(tagVerschieben(tag, -1)).sortBy('zeitpunkt'), [tag]) ?? []
  const folge = useLiveQuery(serie, []) ?? 0
  const woStart = wochenStart(tag)
  const wocheVorher = useLiveQuery(() => db.eintraege.where('datum').between(woStart, tag, true, false).toArray(), [woStart, tag]) ?? []
  const echt = useLiveQuery(echterVerbrauch, [])
  const [checkinWeg, setCheckinWeg] = useState(false)
  const [naehrOffen, setNaehrOffen] = useState(false)
  const [installHinweis, setInstallHinweis] = useState(
    () => !matchMedia('(display-mode: standalone)').matches
      && !(navigator as Navigator & { standalone?: boolean }).standalone
      && localStorage.getItem('snapkcal-install-weg') !== '1',
  )
  if (!ziel || !eintraege) return null
  const s = summe(eintraege)
  const istHeute = tag === datumKey()
  // Wochen-Budget: was an den Vortagen (Mo bis gestern) übrig blieb oder zu viel war, verteilt sich auf die restlichen Tage
  const tagNr = Math.round((new Date(tag).getTime() - new Date(woStart).getTime()) / 864e5) // Mo = 0
  const wocheGegessen = summe(wocheVorher).kcal
  const wochenZiel = ziel.kcal_ziel * 7
  const tagZiel = ziel.wochen_budget
    ? Math.round(Math.min(ziel.kcal_ziel * 1.3, Math.max(ziel.kcal_ziel * 0.7, (wochenZiel - wocheGegessen) / (7 - tagNr))) / 10) * 10
    : ziel.kcal_ziel
  const rest = Math.round(tagZiel - s.kcal)
  const neueZiele = istHeuteCheck(tag) && !checkinWeg ? checkinFaellig(ziel, echt) : undefined
  const eiweissRest = Math.round(ziel.eiweiss_ziel_g - s.eiweiss_g)
  const wasserMl = (wasser?.ml ?? 0) + eintraege.filter(istWasserEintrag).reduce((a, e) => a + (e.ml ?? 0), 0)
  const getraenkeMl = eintraege.reduce((a, e) => a + (e.ml ?? 0), 0)
  const getrunken = (wasser?.ml ?? 0) + getraenkeMl
  const glaeser = Math.max(1, Math.round(ziel.wasser_ziel_ml / 250))
  const mikroTag = tagMikro(eintraege)
  const vorschau = (['bal', 'zuc', 'sal'] as MikroKey[]).map((k) => {
    const n = NS_NACH_KEY.get(k)!
    return { k, n, wert: mikroTag.summe[k] ?? 0, ziel: tagesziel(n, ziel.geschlecht) }
  })

  // Ein Satz, der sagt, was als Nächstes zählt
  let tipp: { text: string; warn?: boolean } | undefined
  if (!istHeute) {
    tipp = eintraege.length
      ? { text: `Bilanz: ${fmt(s.kcal)} von ${fmt(tagZiel)} kcal (${rest >= 0 ? `${fmt(rest)} unter` : `${fmt(-rest)} über`} dem Ziel).` }
      : { text: 'An diesem Tag ist nichts eingetragen. Über das + bei einer Mahlzeit kannst du nachtragen.' }
  } else if (!eintraege.length) {
    tipp = { text: `Dein Ziel heute: ${fmt(tagZiel)} kcal und ${ziel.eiweiss_ziel_g} g Eiweiß. Unten grün = Essen, blau = Trinken.` }
  } else if (rest < 0) {
    tipp = { text: `${fmt(-rest)} kcal über dem Ziel. Kein Drama – über die Woche zählt der Schnitt.`, warn: true }
  } else if (eiweissRest > 25) {
    tipp = { text: `Noch ${fmt(rest)} kcal übrig. Beim Eiweiß fehlen ${eiweissRest} g – z. B. Skyr, Quark, Hähnchen oder Eier.` }
  } else {
    tipp = { text: `Noch ${fmt(rest)} kcal übrig. Eiweiß ist ${eiweissRest <= 0 ? 'geschafft' : 'fast geschafft'} 💪` }
  }

  return (
    <section>
      <header className="tag-kopf">
        <button className="pfeil" aria-label="Vorheriger Tag" onClick={() => setTag(tagVerschieben(tag, -1))}><Icon name="links" /></button>
        <h1>{tagTitel(tag)}</h1>
        <button className="pfeil" aria-label="Nächster Tag" disabled={istHeute} onClick={() => setTag(tagVerschieben(tag, 1))}><Icon name="rechts" /></button>
      </header>
      <div className="kopf-zeile">
        <span className="unterzeile">{tagUnterzeile(tag)}</span>
        {istHeute && folge >= 2 && (
          <span className="serie" title="Tage in Folge mit Einträgen"><Icon name="flamme" size={14} />{folge} Tage in Folge</span>
        )}
      </div>

      {installHinweis && (
        <div className="karte profil-banner">
          <div>
            <h2 style={{ marginBottom: 4 }}>Als App installieren</h2>
            <div className="klein">In Safari unten auf <b>Teilen</b> → <b>Zum Home-Bildschirm</b>. Dann startet SnapKcal wie eine echte App und deine Daten sind sicherer.</div>
          </div>
          <button className="geist" aria-label="Hinweis ausblenden" onClick={() => { localStorage.setItem('snapkcal-install-weg', '1'); setInstallHinweis(false) }}><Icon name="x" /></button>
        </div>
      )}

      {!profilVollstaendig(ziel) && (
        <div className="karte profil-banner">
          <div>
            <h2 style={{ marginBottom: 4 }}>Dein Bedarf fehlt noch</h2>
            <div className="klein">Geschlecht, Größe, Gewicht und Geburtsdatum eintragen – dann rechnet die App deine Ziele aus.</div>
          </div>
          <button onClick={() => geh({ screen: 'ziele' })}>Los</button>
        </div>
      )}

      {neueZiele && echt && (
        <div className="karte checkin">
          <h2 style={{ marginBottom: 4 }}>Wochen-Check-in</h2>
          <div className="klein">
            Laut deinem Gewichtstrend und Essen verbrauchst du ca. <b>{fmt(echt.kcal)} kcal</b> am Tag.
            Neues Tagesziel: <b>{fmt(neueZiele.kcal_ziel)} kcal</b> statt {fmt(ziel.kcal_ziel)}.
          </div>
          <div className="knoepfe">
            <button onClick={async () => {
              await db.einstellungen.put({ ...ziel, ...neueZiele, ziele_auto: false })
              checkinErledigt(); setCheckinWeg(true)
              toast(`Neues Ziel: ${fmt(neueZiele.kcal_ziel)} kcal`)
            }}>Übernehmen</button>
            <button className="sekundaer" onClick={() => { checkinErledigt(); setCheckinWeg(true) }}>Später</button>
          </div>
        </div>
      )}

      {tipp && (
        <div className={tipp.warn ? 'tipp warn' : 'tipp'}>
          <Icon name={tipp.warn ? 'info' : 'funken'} size={20} />
          <span>{tipp.text}</span>
        </div>
      )}

      <div className="karte klickbar" role="button" tabIndex={0} aria-label="Alle Nährstoffe anzeigen"
        onClick={() => setNaehrOffen(true)} onKeyDown={(ev) => (ev.key === 'Enter' || ev.key === ' ') && setNaehrOffen(true)}>
        <div className="bilanz">
          <div className="bilanz-seite">
            <div className="klein">Gegessen</div>
            <div className="kpi-wert">{fmt(s.kcal)}</div>
          </div>
          <Ring gegessen={s.kcal} ziel={tagZiel} />
          <div className="bilanz-seite">
            <div className="klein">Ziel</div>
            <div className="kpi-wert">{fmt(tagZiel)}</div>
          </div>
        </div>
        <div className="makros">
          <Makro label="Eiweiß" wert={s.eiweiss_g} ziel={ziel.eiweiss_ziel_g} farbe="var(--eiweiss)" />
          <Makro label="Kohlenhydrate" wert={s.kohlenhydrate_g} ziel={ziel.kohlenhydrate_ziel_g} farbe="var(--kh)" />
          <Makro label="Fett" wert={s.fett_g} ziel={ziel.fett_ziel_g} farbe="var(--fett)" />
        </div>
        {ziel.wochen_budget && (
          <div className="woche-zeile">
            <span>Woche: <b>{fmt(wocheGegessen + s.kcal)}</b> von {fmt(wochenZiel)} kcal</span>
            <span>{tagZiel > ziel.kcal_ziel ? `+${fmt(tagZiel - ziel.kcal_ziel)} heute extra` : tagZiel < ziel.kcal_ziel ? `${fmt(tagZiel - ziel.kcal_ziel)} zum Ausgleich` : 'genau im Plan'}</span>
          </div>
        )}
        <div className="mikro-vorschau">
          {vorschau.map(({ k, n, wert, ziel: z }) => (
            <span key={k} className={n.art === 'max' && wert > z ? 'warn-text' : ''}>
              {n.name} <b>{fmt(wert, wert < 10 ? 1 : 0)}</b>/{z} g
            </span>
          ))}
          <span className="mikro-mehr">Vitamine & Mineralstoffe <Icon name="rechts" size={16} /></span>
        </div>
      </div>
      {naehrOffen && <NaehrstoffBlatt tag={tag} eintraege={eintraege} ziel={ziel} kcalZiel={tagZiel} zu={() => setNaehrOffen(false)} />}

      <div className="karte">
        <div className="wasser">
          <div className="wasser-info">
            <div className="wasser-icon"><Icon name="wasser" /></div>
            <div>
              <div className="wasser-zahl">{fmt(getrunken / 1000, 2)} l <span className="klein">von {fmt(ziel.wasser_ziel_ml / 1000, 1)} l</span></div>
              <div className="klein">{getrunken - wasserMl ? `Wasser ${fmt(wasserMl / 1000, 2)} l · Getränke ${fmt((getrunken - wasserMl) / 1000, 2)} l` : 'getrunken'}</div>
            </div>
          </div>
          <div className="wasser-knoepfe">
            <button className="sekundaer rund" aria-label="250 ml abziehen" onClick={() => wasserHinzu(-250, tag)} disabled={!wasserMl}>−</button>
            <button onClick={() => wasserHinzu(250, tag)}>+ Glas</button>
          </div>
        </div>
        <div className="wasser-glaeser" aria-hidden="true">
          {Array.from({ length: glaeser }, (_, i) => <span key={i} className={i < Math.round(getrunken / 250) ? 'voll' : ''} />)}
        </div>
        <button className="getraenk-link" onClick={() => geh({ screen: 'trinken' })}>
          <Icon name="glas" size={18} /> Anderes Getränk eintragen
        </button>
      </div>

      {MAHLZEITEN.map((typ) => {
        const trinken = typ === 'Getränk'
        const alle = eintraege.filter((e) => e.typ === typ)
        // Getränk: Wasser als ein Block zusammenfassen, andere Getränke einzeln
        const liste = trinken ? alle.filter((e) => !istWasserEintrag(e)) : alle
        const wasserAnzahl = alle.length - liste.length
        if (trinken && !alle.length && !wasserMl) return null
        const k = Math.round(summe(liste).kcal)
        const gesternListe = vortag.filter((e) => e.typ === typ)
        return (
          <div key={typ} className="karte mahlzeit">
            <div className="mahlzeit-kopf">
              <div>
                <h3>{typ}</h3>
                <div className="klein">{trinken ? `${fmt(getrunken / 1000, 2)} l getrunken · ${fmt(k)} kcal` : liste.length ? `${fmt(k)} kcal` : 'Noch nichts eingetragen'}</div>
              </div>
              <button aria-label={`${typ} hinzufügen`} onClick={() => geh(typ === 'Getränk' ? { screen: 'trinken' } : { screen: 'erfassen', typ })}><Icon name="plus" size={20} /></button>
            </div>
            {!alle.length && !trinken && gesternListe.length > 0 && (
              <button className="wie-gestern" onClick={async () => {
                const n = await eintraegeKopieren(gesternListe, tag)
                toast(`${n} ${n === 1 ? 'Eintrag' : 'Einträge'} vom Vortag übernommen`)
              }}>
                <Icon name="plus" size={16} /> Wie am Vortag: {gesternListe.map((e) => e.name).join(', ').slice(0, 40)} · {fmt(summe(gesternListe).kcal)} kcal
              </button>
            )}
            {(liste.length > 0 || (trinken && wasserMl > 0)) && (
              <div className="eintraege">
                {trinken && wasserMl > 0 && (
                  <button className="eintrag" onClick={() => geh({ screen: 'trinken' })}>
                    <div className="eintrag-foto wasser-block"><Icon name="wasser" size={22} /></div>
                    <div style={{ minWidth: 0 }}>
                      <div className="eintrag-name">Wasser · {fmt(wasserMl / 1000, 2)} l</div>
                      <div className="klein">{wasserAnzahl ? `${wasserAnzahl}× eingetragen` : 'getrunken'}</div>
                    </div>
                    <div className="eintrag-kcal">0<div className="klein">kcal</div></div>
                  </button>
                )}
                {liste.map((e) => (
                  <button key={e.id} className="eintrag" onClick={() => geh({ screen: 'bearbeiten', id: e.id! })}>
                    <FotoBild fotoId={e.fotoId} className="eintrag-foto" />
                    <div style={{ minWidth: 0 }}>
                      <div className="eintrag-name">{e.name}</div>
                      <div className="klein">
                        {new Date(e.zeitpunkt).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}
                        {e.ml ? ` · ${fmt(e.ml / 1000, 2)} l` : ''}
                        {' · '}E {Math.round(e.eiweiss_g)} · KH {Math.round(e.kohlenhydrate_g)} · F {Math.round(e.fett_g)}
                      </div>
                    </div>
                    <div className="eintrag-kcal">{fmt(e.kcal)}<div className="klein">kcal</div></div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )
      })}

      <AlkoholZeile tag={tag} />
    </section>
  )
}
