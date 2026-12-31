import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  db, datumKey, eigenesAlsLebensmittel, eintraegeKopieren, favoritAlsLebensmittel, getraenkEintragen, ladeEinstellungen,
  summe, wasserHinzu, istWasserEintrag, type Eintrag, type Quelle,
} from '../db'
import { baueIndex, mitMenge, summieren, textErkennen, type Komponente } from '../erkennung/text'
import { LM_NACH_ID, type Lebensmittel } from '../erkennung/lebensmittel'
import { portionsAuswahl, suchen } from '../erkennung/suche'
import { GRUPPEN, getraenkeIn, type Gruppe } from '../erkennung/getraenkeGruppen'
import type { Ansicht } from '../App'
import MengenBlatt from './MengenBlatt'
import AlkoholBlatt from './AlkoholBlatt'
import ZahlFeld from '../ui/ZahlFeld'
import AlkoholZeile from '../ui/AlkoholZeile'
import { koffeinZucker } from '../erkennung/alkohol'
import Icon from '../ui/Icon'
import { volleGlaeser, fmt, tagTitel } from '../ui/format'
import { toast } from '../ui/toast'

const istWasser = (lmId: string) => !!LM_NACH_ID.get(lmId)?.wasser
const liter = (ml: number) => (ml >= 1000 ? `${fmt(ml / 1000, 2)} l` : `${fmt(ml)} ml`)
const ohneKlammer = (s: string) => s.replace(/\s*\(.*\)/, '')
const quelleVon = (lm: Lebensmittel): Quelle =>
  lm.id.startsWith('eigen:') ? 'manuell' : lm.id.startsWith('fav:') ? 'Favorit' : lm.id.startsWith('off:') ? 'Barcode' : 'Erkennung'

/** Kurze Größen-Chips: „Dose 330“, „0,5 l“ … */
function groessen(lm: Lebensmittel) {
  const gesehen = new Set<number>()
  return portionsAuswahl(lm)
    .filter((p) => !p.name.startsWith('Portion') && !p.name.startsWith('100 '))
    .map((p) => {
      const name = p.name.replace(/\s*\(.*\)/, '')
      const zahl = p.g >= 1000 ? `${fmt(p.g / 1000, 2)} l` : `${p.g}`
      return { g: p.g, name: /^\d/.test(name) ? (p.g >= 1000 ? zahl : `${p.g} ml`) : `${name} ${zahl}` }
    })
    .filter((p) => (gesehen.has(p.g) ? false : (gesehen.add(p.g), true)))
    .slice(0, 6)
}

/** Getränke schnell eintragen: kurzer Satz, Wasser per Knopf, Regal */
export default function Trinken({ tag, geh }: { tag: string; geh: (a: Ansicht) => void }) {
  const einst = useLiveQuery(ladeEinstellungen)
  const wasser = useLiveQuery(() => db.wasser.get(tag), [tag])
  const tagEintraege = useLiveQuery(() => db.eintraege.where('datum').equals(tag).sortBy('zeitpunkt'), [tag])
  const favs = useLiveQuery(() => db.favoriten.toArray(), [])
  const eigene = useLiveQuery(() => db.eigene.toArray(), [])
  const [eingabe, setEingabe] = useState('')
  const [gruppe, setGruppe] = useState<Gruppe>('Beliebt')
  const [auswahl, setAuswahl] = useState<{ lm: Lebensmittel; index?: number; start?: number }>()
  const [ersetzt, setErsetzt] = useState<Record<number, Komponente>>({})
  const [eigeneMl, setEigeneMl] = useState(0)
  const [alkohol, setAlkohol] = useState(false)

  const favLm = useMemo(() => (favs ?? []).filter((f) => f.einheit === 'ml').map(favoritAlsLebensmittel), [favs])
  const eigeneLm = useMemo(() => (eigene ?? []).filter((e) => e.einheit === 'ml').map(eigenesAlsLebensmittel), [eigene])
  const extraLm = useMemo(() => [...eigeneLm, ...favLm], [eigeneLm, favLm])
  const index = useMemo(() => baueIndex([...favLm, ...eigeneLm]), [favLm, eigeneLm])
  const haeufig = useMemo(() => new Map((favs ?? []).map((f) => [f.name.toLowerCase(), f.anzahl])), [favs])

  const q = eingabe.trim()
  const erkannt = useMemo(() => (q ? textErkennen(q, index) : undefined), [q, index])
  const teile = useMemo(
    () => (erkannt?.komponenten ?? []).filter((k) => k.einheit === 'ml' && !k.enthalten && k.menge > 0).map((k) => ersetzt[(erkannt?.komponenten ?? []).indexOf(k)] ?? k),
    [erkannt, ersetzt],
  )
  const essen = (erkannt?.komponenten ?? []).filter((k) => k.einheit === 'g' && !k.enthalten)
  const treffer = useMemo(
    () => (q ? suchen(q, [...eigeneLm, ...favLm], haeufig, 120).filter((t) => t.lm.getraenk).slice(0, 18) : []),
    [q, eigeneLm, favLm, haeufig],
  )
  const zuletzt = useMemo(() => [...(favs ?? [])].filter((f) => f.einheit === 'ml').sort((a, b) => b.zuletzt - a.zuletzt).slice(0, 6), [favs])
  const regal = useMemo(() => getraenkeIn(gruppe), [gruppe])

  if (!einst || !tagEintraege) return null
  const getraenke = tagEintraege.filter((e) => !!e.ml)
  const wasserMl = (wasser?.ml ?? 0) + getraenke.filter(istWasserEintrag).reduce((a, e) => a + (e.ml ?? 0), 0)
  const getraenkeMl = getraenke.reduce((a, e) => a + (e.ml ?? 0), 0)
  const getrunken = (wasser?.ml ?? 0) + getraenkeMl
  const kcal = summe(getraenke.filter((e) => !e.gramm)).kcal
  const glas = einst.glaeser[0] ?? { name: 'Glas', ml: 250 }
  const glaeser = Math.max(1, Math.min(16, Math.round(einst.wasser_ziel_ml / glas.ml)))
  const kz = getraenke.reduce((a, e) => { const x = koffeinZucker(e); return { mg: a.mg + x.mg, zucker: a.zucker + x.zucker } }, { mg: 0, zucker: 0 })
  const istHeute = tag === datumKey()

  async function wasserPlus(ml: number) {
    if (!ml) return
    await wasserHinzu(ml, tag)
    toast(ml > 0 ? `+ ${liter(ml)} Wasser` : `${liter(-ml)} Wasser abgezogen`)
  }

  async function eintragen(k: Komponente, quelle: Quelle = 'Erkennung') {
    const art = await getraenkEintragen(k, { datum: tag, wasser: istWasser(k.lmId), quelle })
    toast(art === 'wasser' ? `+ ${liter(k.menge)} Wasser` : `${ohneKlammer(k.name)} · ${liter(k.menge)} · ${fmt(k.kcal)} kcal eingetragen`)
  }

  async function alleEintragen() {
    for (const k of teile) await getraenkEintragen(k, { datum: tag, wasser: istWasser(k.lmId) })
    const s = summieren(teile)
    toast(teile.length === 1 ? `${teile[0].name} · ${liter(teile[0].menge)} · ${fmt(s.kcal)} kcal eingetragen` : `${teile.length} Getränke · ${fmt(s.kcal)} kcal eingetragen`)
    setEingabe('')
    setErsetzt({})
  }

  async function nochmal(e: Eintrag) {
    await eintraegeKopieren([e], tag)
    toast(`Nochmal ${e.name} · ${fmt(e.kcal)} kcal`)
  }

  // Kompakte Kachel: nur der Name, antippen → Menge wählen
  const kachel = (lm: Lebensmittel, unter?: string, start?: number) => (
    <button key={lm.id + ':' + (start ?? '')} className="getraenk-kachel" onClick={() => setAuswahl({ lm, start })}>
      <span className="kachel-name">{lm.name}</span>
      {unter && <span className="kachel-unter">{unter}</span>}
    </button>
  )

  return (
    <section>
      <h1>Trinken</h1>
      {!istHeute && <p className="unterzeile">Wird für {tagTitel(tag) === 'Gestern' ? 'gestern' : tagTitel(tag)} eingetragen.</p>}

      {/* Groß und oben: einfach hinschreiben */}
      <div className="trink-feld">
        <Icon name="glas" size={24} />
        <input
          type="text" enterKeyHint="done" autoComplete="off" aria-label="Was hast du getrunken?"
          placeholder="Was hast du getrunken?"
          value={eingabe}
          onChange={(e) => { setEingabe(e.target.value); setErsetzt({}) }}
          onKeyDown={(e) => { if (e.key === 'Enter' && teile.length && teile.every((k) => k.explizit)) alleEintragen() }}
        />
        {eingabe && <button className="geist rund" aria-label="Eingabe löschen" onClick={() => setEingabe('')}><Icon name="x" size={18} /></button>}
      </div>
      {!q && <p className="trink-beispiele">z. B. „Cola Zero 0,5“ · „2 Bier“ · „Bacardi Razz Sprite“ · „Rotwein Glas“</p>}
      {!q && (
        <button className="alkohol-knopf" onClick={() => setAlkohol(true)}>
          <span className="alkohol-knopf-bild" aria-hidden="true">🍹</span>
          <span><b>Alkohol</b><span className="klein">Pur oder selbst mischen, Stärke per Regler</span></span>
          <Icon name="rechts" size={18} />
        </button>
      )}

      {q ? (
        <>
          {teile.length > 0 && (
            <div className="karte">
              {(erkannt?.komponenten ?? []).map((k0, i) => {
                const k = ersetzt[i] ?? k0
                if (k0.einheit !== 'ml' || k0.enthalten || k0.menge <= 0) return null
                const lm = LM_NACH_ID.get(k.lmId)
                return (
                  <div key={i} className="trink-teil">
                    <div className="trink-teil-kopf">
                      <b>{k.name}</b>
                      <span className="klein">{fmt(k.kcal)} kcal</span>
                    </div>
                    {lm && (
                      <div className="chips mengen-chips">
                        {groessen(lm).map((p) => (
                          <button key={p.g} className={p.g === k.menge ? 'chip aktiv' : 'chip'} onClick={() => setErsetzt((x) => ({ ...x, [i]: mitMenge(k, p.g) }))}>{p.name}</button>
                        ))}
                      </div>
                    )}
                    <label className="ml-gross">
                      <ZahlFeld wert={k.menge} stellen={0} setWert={(n) => setErsetzt((x) => ({ ...x, [i]: mitMenge(k, n) }))} aria-label={`Menge ${k.name} in ml`} />
                      <span>ml</span>
                    </label>
                  </div>
                )
              })}
              {erkannt && erkannt.unbekannt.length > 0 && <p className="klein warn-text">Nicht erkannt: {erkannt.unbekannt.join(', ')}</p>}
              {essen.length > 0 && <p className="klein warn-text">Essen ({essen.map((k) => k.name).join(', ')}) bitte über den grünen Knopf eintragen.</p>}
              <button className="gross" style={{ marginTop: 6 }} disabled={teile.some((k) => k.menge <= 0)} onClick={alleEintragen}>
                <Icon name="check" size={20} /> Eintragen · {liter(teile.reduce((a, k) => a + k.menge, 0))} · {fmt(summieren(teile).kcal)} kcal
              </button>
            </div>
          )}

          <div className="karte">
            <h2>{treffer.length ? (teile.length ? 'Oder meintest du …' : 'Getränke') : 'Nichts gefunden'}</h2>
            {treffer.length > 0 ? (
              <div className="kachel-raster">{treffer.map((t) => kachel(t.lm, `${fmt(t.lm.kcal)} kcal/100 ml`))}</div>
            ) : (
              <button className="sekundaer voll" onClick={() => geh({ screen: 'erfassen', typ: 'Getränk' })}>
                <Icon name="barcode" size={18} /> Barcode scannen oder selbst anlegen
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          {/* Getrunken heute – wie „Gegessen“ auf der Startseite */}
          <div className="karte">
            <div className="wasser">
              <div className="wasser-info">
                <div className="wasser-icon"><Icon name="wasser" /></div>
                <div>
                  <div className="wasser-zahl">{fmt(getrunken / 1000, 2)} l <span className="klein">von {fmt(einst.wasser_ziel_ml / 1000, 1)} l</span></div>
                  <div className="klein">Wasser {fmt(wasserMl / 1000, 2)} l · Getränke {fmt((getrunken - wasserMl) / 1000, 2)} l · {fmt(kcal)} kcal</div>
                </div>
              </div>
              <button className="sekundaer rund" aria-label={`${glas.ml} ml Wasser abziehen`} onClick={() => wasserPlus(-glas.ml)} disabled={!wasserMl}>−</button>
            </div>
            <div className="wasser-glaeser" aria-hidden="true">
              {Array.from({ length: glaeser }, (_, i) => <span key={i} className={i < volleGlaeser(getrunken, glas.ml, einst.wasser_ziel_ml, glaeser) ? 'voll' : ''} />)}
            </div>
            {(kz.mg > 0 || kz.zucker > 0) && (
              <div className="koffein-zeile">
                <span className={kz.mg > 400 ? 'warn-text' : ''}>☕ Koffein <b>{fmt(kz.mg)} mg</b> von max. 400</span>
                <span className={kz.zucker > 50 ? 'warn-text' : ''}>🍬 Zucker aus Getränken <b>{fmt(kz.zucker)} g</b>{kz.zucker > 50 ? ' (WHO-Grenze 50 g)' : ''}</span>
              </div>
            )}
            <div className="wasser-schnell">
              {einst.glaeser.map((g, i) => (
                <button key={i} onClick={() => wasserPlus(g.ml)} aria-label={`${g.name} Wasser, ${g.ml} ml`}>+ {g.ml >= 1000 ? `${fmt(g.ml / 1000, 1)} l` : g.ml}<span>{g.name}</span></button>
              ))}
            </div>
            <div className="plus-zeile">
              <ZahlFeld wert={eigeneMl} stellen={0} setWert={setEigeneMl} placeholder="Wasser: eigene ml" aria-label="Eigene Menge Wasser in ml" />
              <button className="sekundaer" disabled={eigeneMl <= 0} onClick={() => { wasserPlus(Math.round(eigeneMl)); setEigeneMl(0) }}>+ Wasser</button>
            </div>
          </div>

          {zuletzt.length > 0 && (
            <div className="karte">
              <h2>Zuletzt</h2>
              <div className="kachel-raster">{zuletzt.map((f) => kachel(favoritAlsLebensmittel(f), liter(f.menge), f.menge))}</div>
            </div>
          )}

          <div className="karte">
            <h2>Aus dem Regal</h2>
            <div className="chips regal-chips">
              {GRUPPEN.map((g) => (
                <button key={g} className={g === gruppe ? 'chip aktiv' : 'chip'} onClick={() => setGruppe(g)}>{g}</button>
              ))}
            </div>
            <div className="kachel-raster">{regal.map((lm) => kachel(lm))}</div>
          </div>

          {/* Was heute schon getrunken wurde */}
          <div className="karte">
            <div className="karte-kopf">
              <h2>{istHeute ? 'Heute getrunken' : 'Getrunken'}</h2>
              <span className="klein">{liter(getrunken)}</span>
            </div>
            {getraenke.length ? (
              <div className="eintraege">
                {getraenke.map((e) => (
                  <div key={e.id} className="getraenk-eintrag">
                    <button className="eintrag" onClick={() => geh({ screen: 'bearbeiten', id: e.id! })}>
                      <div style={{ minWidth: 0 }}>
                        <div className="eintrag-name">{e.name}</div>
                        <div className="klein">
                          {new Date(e.zeitpunkt).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}
                          {e.ml ? ` · ${liter(e.ml)}` : ''}
                        </div>
                      </div>
                      <div className="eintrag-kcal">{fmt(e.kcal)}<div className="klein">kcal</div></div>
                    </button>
                    <button className="plus-rund" aria-label={`Nochmal ${e.name}`} onClick={() => nochmal(e)}><Icon name="plus" size={20} /></button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="leer">{wasserMl ? `Bisher nur Wasser (${liter(wasserMl)}).` : 'Noch nichts getrunken.'}</div>
            )}
          </div>

          <AlkoholZeile tag={tag} immer />
        </>
      )}

      {alkohol && <AlkoholBlatt tag={tag} extra={extraLm} hinweise={einst.claude_hinweise} zu={() => setAlkohol(false)} />}

      {auswahl && (
        <MengenBlatt
          key={auswahl.lm.id + (auswahl.index ?? '')}
          lm={auswahl.lm}
          start={auswahl.start}
          knopf={auswahl.index !== undefined ? 'Übernehmen' : 'Eintragen'}
          zu={() => setAuswahl(undefined)}
          hinzu={(k) => {
            if (auswahl.index !== undefined) {
              const i = auswahl.index
              setErsetzt((x) => ({ ...x, [i]: k }))
            } else eintragen(k, quelleVon(auswahl.lm))
            setAuswahl(undefined)
          }}
        />
      )}
    </section>
  )
}
