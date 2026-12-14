import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  db, datumKey, eigenesAlsLebensmittel, eintraegeKopieren, favoritAlsLebensmittel, getraenkEintragen, ladeEinstellungen,
  summe, wasserHinzu, type Eintrag, type Quelle,
} from '../db'
import { baueIndex, komponenteAus, mitMenge, summieren, textErkennen, type Komponente } from '../erkennung/text'
import { LM_NACH_ID, type Lebensmittel } from '../erkennung/lebensmittel'
import { portionsAuswahl, suchen } from '../erkennung/suche'
import { GRUPPEN, getraenkeIn, type Gruppe } from '../erkennung/getraenkeGruppen'
import type { Ansicht } from '../App'
import MengenBlatt from './MengenBlatt'
import ZahlFeld from '../ui/ZahlFeld'
import Icon from '../ui/Icon'
import { fmt, tagTitel } from '../ui/format'
import { toast } from '../ui/toast'

const istWasser = (lmId: string) => !!LM_NACH_ID.get(lmId)?.wasser
const liter = (ml: number) => (ml >= 1000 ? `${fmt(ml / 1000, 2)} l` : `${fmt(ml)} ml`)
const quelleVon = (lm: Lebensmittel): Quelle =>
  lm.id.startsWith('eigen:') ? 'manuell' : lm.id.startsWith('fav:') ? 'Favorit' : lm.id.startsWith('off:') ? 'Barcode' : 'Erkennung'

/** Getränke schnell eintragen: Wasser per Knopf, alles andere per kurzem Satz, Suche oder Regal */
export default function Trinken({ tag, geh }: { tag: string; geh: (a: Ansicht) => void }) {
  const einst = useLiveQuery(ladeEinstellungen)
  const wasser = useLiveQuery(() => db.wasser.get(tag), [tag])
  const getraenke = useLiveQuery(
    () => db.eintraege.where('datum').equals(tag).filter((e) => e.typ === 'Getränk' || (!!e.ml && !e.gramm)).sortBy('zeitpunkt'),
    [tag],
  )
  const favs = useLiveQuery(() => db.favoriten.toArray(), [])
  const eigene = useLiveQuery(() => db.eigene.toArray(), [])
  const [eingabe, setEingabe] = useState('')
  const [gruppe, setGruppe] = useState<Gruppe>('Beliebt')
  const [auswahl, setAuswahl] = useState<{ lm: Lebensmittel; index?: number; start?: number }>()
  const [ersetzt, setErsetzt] = useState<Record<number, Komponente>>({})
  const [eigeneMl, setEigeneMl] = useState(0)

  const favLm = useMemo(() => (favs ?? []).filter((f) => f.einheit === 'ml').map(favoritAlsLebensmittel), [favs])
  const eigeneLm = useMemo(() => (eigene ?? []).filter((e) => e.einheit === 'ml').map(eigenesAlsLebensmittel), [eigene])
  const index = useMemo(() => baueIndex([...favLm, ...eigeneLm]), [favLm, eigeneLm])
  const haeufig = useMemo(() => new Map((favs ?? []).map((f) => [f.name.toLowerCase(), f.anzahl])), [favs])

  const q = eingabe.trim()
  const erkannt = useMemo(() => (q ? textErkennen(q, index) : undefined), [q, index])
  const teile = useMemo(
    () => (erkannt?.komponenten ?? []).map((k, i) => ersetzt[i] ?? k).filter((k) => k.einheit === 'ml' && !k.enthalten && k.menge > 0),
    [erkannt, ersetzt],
  )
  const essen = (erkannt?.komponenten ?? []).filter((k) => k.einheit === 'g' && !k.enthalten)
  const treffer = useMemo(
    () => (q ? suchen(q, [...eigeneLm, ...favLm], haeufig, 120).filter((t) => t.lm.getraenk).slice(0, 25) : []),
    [q, eigeneLm, favLm, haeufig],
  )
  const zuletzt = useMemo(() => [...(favs ?? [])].filter((f) => f.einheit === 'ml').sort((a, b) => b.zuletzt - a.zuletzt).slice(0, 6), [favs])
  const regal = useMemo(() => getraenkeIn(gruppe), [gruppe])

  if (!einst || !getraenke) return null
  const wasserMl = wasser?.ml ?? 0
  const getraenkeMl = getraenke.reduce((a, e) => a + (e.ml ?? 0), 0)
  const kcal = summe(getraenke).kcal
  const glaeser = Math.max(1, Math.round(einst.wasser_ziel_ml / 250))
  const istHeute = tag === datumKey()

  async function wasserPlus(ml: number) {
    if (!ml) return
    await wasserHinzu(ml, tag)
    toast(ml > 0 ? `+ ${liter(ml)} Wasser` : `${liter(-ml)} Wasser abgezogen`)
  }

  async function eintragen(k: Komponente, quelle: Quelle = 'Erkennung') {
    const art = await getraenkEintragen(k, { datum: tag, wasser: istWasser(k.lmId), quelle })
    toast(art === 'wasser' ? `+ ${liter(k.menge)} Wasser` : `${k.name.replace(/\s*\(.*\)/, '')} · ${liter(k.menge)} · ${fmt(k.kcal)} kcal eingetragen`)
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

  const zeile = (lm: Lebensmittel, marke?: string, ml = lm.portion) => (
    <div key={lm.id + ':' + ml} className="ergebnis">
      <button className="ergebnis-text" onClick={() => setAuswahl({ lm })}>
        <span className="ergebnis-name">{lm.name}{marke && <span className="marke">{marke}</span>}</span>
        <span className="klein">{liter(ml)} · {fmt((lm.kcal * ml) / 100)} kcal</span>
      </button>
      <button className="plus-rund" aria-label={`${lm.name} eintragen`} onClick={() => eintragen(komponenteAus(lm, ml), quelleVon(lm))}>
        <Icon name="plus" size={20} />
      </button>
    </div>
  )

  return (
    <section>
      <h1>Trinken</h1>
      <p className="unterzeile">{istHeute ? 'Wasser per Knopf, alles andere einfach hinschreiben.' : `Wird für ${tagTitel(tag) === 'Gestern' ? 'gestern' : tagTitel(tag)} eingetragen.`}</p>

      {/* Wasser */}
      <div className="karte">
        <div className="wasser">
          <div className="wasser-info">
            <div className="wasser-icon"><Icon name="wasser" /></div>
            <div>
              <div className="wasser-zahl">{fmt(wasserMl / 1000, 2)} l</div>
              <div className="klein">von {fmt(einst.wasser_ziel_ml / 1000, 1)} l Wasser</div>
            </div>
          </div>
          <button className="sekundaer rund" aria-label="250 ml abziehen" onClick={() => wasserPlus(-250)} disabled={!wasserMl}>−</button>
        </div>
        <div className="wasser-glaeser" aria-hidden="true">
          {Array.from({ length: glaeser }, (_, i) => <span key={i} className={i < Math.round(wasserMl / 250) ? 'voll' : ''} />)}
        </div>
        <div className="wasser-schnell">
          <button onClick={() => wasserPlus(250)}>+ 250<span>Glas</span></button>
          <button onClick={() => wasserPlus(330)}>+ 330<span>kleine Flasche</span></button>
          <button onClick={() => wasserPlus(500)}>+ 500<span>Flasche</span></button>
          <button onClick={() => wasserPlus(1000)}>+ 1 l<span>große Flasche</span></button>
        </div>
        <div className="plus-zeile">
          <ZahlFeld wert={eigeneMl} stellen={0} setWert={setEigeneMl} placeholder="eigene Menge in ml" aria-label="Eigene Menge Wasser in ml" />
          <button className="sekundaer" disabled={eigeneMl <= 0} onClick={() => { wasserPlus(Math.round(eigeneMl)); setEigeneMl(0) }}>+ ml Wasser</button>
        </div>
      </div>

      {/* Kurzer Satz oder Suche */}
      <div className="suchfeld">
        <Icon name="glas" size={20} />
        <input
          type="search" enterKeyHint="done" autoComplete="off" aria-label="Getränk eintippen"
          placeholder="z. B. „Cola Zero 0,5“, „2 Bier“, „Bacardi Razz Sprite“"
          value={eingabe}
          onChange={(e) => { setEingabe(e.target.value); setErsetzt({}) }}
          onKeyDown={(e) => { if (e.key === 'Enter' && teile.length && teile.every((k) => k.explizit)) alleEintragen() }}
        />
        {eingabe && <button className="geist rund" aria-label="Eingabe löschen" onClick={() => setEingabe('')}><Icon name="x" size={18} /></button>}
      </div>

      {q ? (
        <>
          {teile.length > 0 && (
            <div className="karte">
              <div className="karte-kopf">
                <h2>Erkannt</h2>
                <span className="klein">{liter(teile.reduce((a, k) => a + k.menge, 0))}</span>
              </div>
              <div className="erkannt">
                {(erkannt?.komponenten ?? []).map((k0, i) => {
                  const k = ersetzt[i] ?? k0
                  if (k.einheit !== 'ml' || k.enthalten || k.menge <= 0) return null
                  const lm = LM_NACH_ID.get(k.lmId)
                  return (
                    <div key={i} className="getraenk-teil">
                      <button className="erkannt-zeile" onClick={() => lm && setAuswahl({ lm, index: i, start: k.menge })}>
                        <span>{k.name}</span>
                        <span className="klein">{liter(k.menge)}{k.explizit ? '' : ' (typisch)'} · {fmt(k.kcal)} kcal</span>
                      </button>
                      {!k.explizit && lm && (
                        <div className="chips mengen-chips">
                          <span className="klein">Wie viel?</span>
                          {portionsAuswahl(lm).filter((p) => !p.name.startsWith('Portion')).slice(0, 7).map((p) => (
                            <button key={p.name} className="chip" onClick={() => setErsetzt((x) => ({ ...x, [i]: mitMenge(k, p.g) }))}>{p.name}</button>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
                {erkannt && erkannt.unbekannt.length > 0 && (
                  <div className="erkannt-zeile unbekannt"><span>Nicht erkannt: {erkannt.unbekannt.join(', ')}</span></div>
                )}
                {essen.length > 0 && (
                  <div className="erkannt-zeile unbekannt"><span>Essen ({essen.map((k) => k.name).join(', ')}) bitte über die Kamera eintragen.</span></div>
                )}
              </div>
              <button className="voll" style={{ marginTop: 10 }} onClick={alleEintragen}>
                <Icon name="check" size={18} /> Eintragen · {fmt(summieren(teile).kcal)} kcal
              </button>
            </div>
          )}

          <div className="karte">
            <div className="karte-kopf">
              <h2>{treffer.length ? 'Getränke' : 'Nichts gefunden'}</h2>
              {treffer.length > 0 && <span className="klein">antippen für die Menge, + für typische Größe</span>}
            </div>
            {treffer.length > 0 ? (
              <div className="ergebnisse">
                {treffer.map((t) => zeile(t.lm, t.lm.id.startsWith('fav:') ? 'deins' : t.lm.id.startsWith('eigen:') ? 'eigenes' : undefined))}
              </div>
            ) : (
              <button className="sekundaer voll" onClick={() => geh({ screen: 'erfassen', typ: 'Getränk' })}>
                <Icon name="barcode" size={18} /> Barcode scannen oder selbst anlegen
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          {zuletzt.length > 0 && (
            <div className="karte">
              <h2>Zuletzt getrunken</h2>
              <div className="ergebnisse">{zuletzt.map((f) => zeile(favoritAlsLebensmittel(f), undefined, f.menge))}</div>
            </div>
          )}

          <div className="karte">
            <h2>Aus dem Regal</h2>
            <div className="chips regal-chips">
              {GRUPPEN.map((g) => (
                <button key={g} className={g === gruppe ? 'chip aktiv' : 'chip'} onClick={() => setGruppe(g)}>{g}</button>
              ))}
            </div>
            <div className="ergebnisse">{regal.map((lm) => zeile(lm))}</div>
          </div>
        </>
      )}

      {/* Was heute schon getrunken wurde */}
      <div className="karte">
        <div className="karte-kopf">
          <h2>{istHeute ? 'Heute getrunken' : 'Getrunken'}</h2>
          <span className="klein">{liter(wasserMl + getraenkeMl)} gesamt · {fmt(kcal)} kcal</span>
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
