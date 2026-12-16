// Suchen oder beschreiben: Ergebnisse, Listen „Zuletzt / Häufig / Meine“, und nie eine Sackgasse
// (immer: selbst anlegen, online suchen, Claude fragen).
import { useMemo, useState } from 'react'
import type { Eigenes, Favorit, Quelle } from '../../db'
import { favoritAlsLebensmittel } from '../../db'
import { textErkennen, type baueIndex, type Komponente } from '../../erkennung/text'
import { suchen } from '../../erkennung/suche'
import { produkteSuchen } from '../../erkennung/barcode'
import type { Lebensmittel } from '../../erkennung/lebensmittel'
import Icon from '../../ui/Icon'
import { fmt } from '../../ui/format'
import { fehlerText } from '../../ui/toast'
import { useOnline } from '../../ui/online'

type Reiter = 'zuletzt' | 'haeufig' | 'meine'

export const quelleVon = (lm: Lebensmittel): Quelle =>
  lm.id.startsWith('eigen:') ? 'manuell' : lm.id.startsWith('fav:') ? 'Favorit' : lm.id.startsWith('off:') ? 'Barcode' : 'Erkennung'

export default function Suche({ q, favs, eigeneLm, favLm, index, waehlen, plus, alleHinzu, eigenesAnlegen, rezeptAnlegen, claudeMitText }: {
  q: string
  favs: Favorit[]
  eigene: Eigenes[]
  eigeneLm: Lebensmittel[]
  favLm: Lebensmittel[]
  index: ReturnType<typeof baueIndex>
  waehlen: (lm: Lebensmittel, quelle: Quelle, g?: number) => void
  plus: (lm: Lebensmittel, quelle: Quelle, g: number) => void
  alleHinzu: (k: Komponente[]) => void
  eigenesAnlegen: (name: string) => void
  rezeptAnlegen: () => void
  claudeMitText: (text: string) => void
}) {
  const [reiter, setReiter] = useState<Reiter>('zuletzt')
  const [online, setOnline] = useState<{ q: string; liste: Lebensmittel[] }>()
  const [laedt, setLaedt] = useState(false)
  const [fehler, setFehler] = useState<string>()
  const istOnline = useOnline()
  const haeufig = useMemo(() => new Map(favs.map((f) => [f.name.toLowerCase(), f.anzahl])), [favs])
  const beschreibung = useMemo(() => (q ? textErkennen(q, index) : undefined), [q, index])
  // eigene und gelernte Lebensmittel zuerst (Bonus in suchen())
  const ergebnisse = useMemo(() => (q ? suchen(q, [...eigeneLm, ...favLm], haeufig, 25) : []), [q, eigeneLm, favLm, haeufig])
  const beschreibungZeigen = !!beschreibung?.komponenten.length &&
    (beschreibung.komponenten.length > 1 || /\d/.test(q) || beschreibung.komponenten.some((k) => k.explizit))

  async function onlineSuchen() {
    setLaedt(true)
    setFehler(undefined)
    try {
      setOnline({ q, liste: await produkteSuchen(q) })
    } catch (e) {
      setFehler(fehlerText(e))
    } finally {
      setLaedt(false)
    }
  }

  const zeile = (lm: Lebensmittel, quelle: Quelle, marke?: string, g = lm.portion, stueck?: number) => (
    <div key={lm.id + ':' + g} className="ergebnis">
      <button className="ergebnis-text" onClick={() => waehlen(lm, quelle, g !== lm.portion ? g : undefined)}>
        <span className="ergebnis-name">{lm.name}{marke && <span className="marke">{marke}</span>}</span>
        <span className="klein">{stueck ? `${stueck} Stück · ` : ''}{fmt(g)} {lm.getraenk ? 'ml' : 'g'} · {fmt((lm.kcal * g) / 100)} kcal{lm.kategorie && lm.kategorie !== 'Eigene' ? ` · ${lm.kategorie}` : ''}</span>
      </button>
      <button className="plus-rund" aria-label={`${lm.name} hinzufügen`} onClick={() => plus(lm, quelle, g)}>
        <Icon name="plus" size={20} />
      </button>
    </div>
  )

  if (!q) {
    const zuletzt = [...favs].sort((a, b) => b.zuletzt - a.zuletzt).slice(0, 15)
    const oft = [...favs].sort((a, b) => b.anzahl - a.anzahl).slice(0, 15)
    const liste = reiter === 'zuletzt' ? zuletzt : oft
    return (
      <div className="karte">
        <div className="segment voll-breit" style={{ marginBottom: 8 }} role="tablist">
          {([['zuletzt', 'Zuletzt'], ['haeufig', 'Häufig'], ['meine', 'Meine']] as const).map(([r, t]) => (
            <button key={r} role="tab" aria-selected={reiter === r} className={reiter === r ? 'aktiv' : ''} onClick={() => setReiter(r)}>{t}</button>
          ))}
        </div>
        {reiter !== 'meine' ? (
          liste.length ? (
            <div className="ergebnisse">
              {liste.map((f) => zeile(favoritAlsLebensmittel(f), 'Favorit', reiter === 'haeufig' ? `${f.anzahl}×` : undefined, f.menge))}
            </div>
          ) : (
            <div className="leer">Noch nichts gespeichert. Alles, was du einträgst, taucht hier auf – mit deinen Mengen.</div>
          )
        ) : (
          <>
            {eigeneLm.length ? (
              <div className="ergebnisse">{eigeneLm.map((lm) => zeile(lm, 'manuell'))}</div>
            ) : (
              <div className="leer">Hier landen deine Rezepte und Lebensmittel, die du selbst anlegst – z. B. Omas Lasagne oder dein Müsli.</div>
            )}
            <button className="sekundaer voll" onClick={rezeptAnlegen}><Icon name="stift" size={18} /> Rezept aus Zutaten anlegen</button>
            <button className="geist voll" onClick={() => eigenesAnlegen('')}><Icon name="plus" size={18} /> Eigenes Lebensmittel (Packungswerte)</button>
          </>
        )}
      </div>
    )
  }

  return (
    <>
      {beschreibungZeigen && beschreibung && (
        <div className="karte">
          <div className="karte-kopf">
            <h2>Aus deiner Beschreibung</h2>
            <span className={`sicherheit-punkt s-${beschreibung.sicherheit}`}>
              {beschreibung.sicherheit === 'hoch' ? 'genau' : beschreibung.sicherheit === 'mittel' ? 'typische Mengen' : 'unsicher'}
            </span>
          </div>
          <div className="erkannt">
            {beschreibung.komponenten.map((x, i) => (
              <div key={i} className={x.enthalten ? 'erkannt-zeile enthalten' : 'erkannt-zeile'}>
                <span>{x.name}</span>
                <span className="klein">{x.enthalten ? 'enthalten' : `${fmt(x.menge)} ${x.einheit}${x.explizit ? '' : ' (typisch)'} · ${fmt(x.kcal)} kcal`}</span>
              </div>
            ))}
            {beschreibung.unbekannt.length > 0 && (
              <div className="erkannt-zeile unbekannt"><span>Nicht erkannt: {beschreibung.unbekannt.join(', ')}</span></div>
            )}
            <div className="erkannt-summe">
              <span>≈ {fmt(beschreibung.summe.kcal)} kcal</span>
              <span className="klein">E {Math.round(beschreibung.summe.eiweiss_g)} g · KH {Math.round(beschreibung.summe.kohlenhydrate_g)} g · F {Math.round(beschreibung.summe.fett_g)} g</span>
            </div>
          </div>
          <button className="voll" style={{ marginTop: 0 }} onClick={() => alleHinzu(beschreibung.komponenten)}><Icon name="plus" size={18} /> Alles hinzufügen</button>
        </div>
      )}

      <div className="karte">
        <div className="karte-kopf">
          <h2>{ergebnisse.length ? 'Lebensmittel' : 'Nichts gefunden'}</h2>
          {ergebnisse.length > 0 && <span className="klein">{fmt(ergebnisse.length)} Treffer</span>}
        </div>
        {!ergebnisse.length && <p className="klein" style={{ marginTop: 0 }}>Kein Treffer für „{q}“. So geht's weiter:</p>}
        {ergebnisse.length > 0 && (
          <div className="ergebnisse">
            {ergebnisse.map((t) => zeile(t.lm, quelleVon(t.lm),
              t.lm.id.startsWith('fav:') ? 'deins' : t.lm.id.startsWith('eigen:') ? 'eigenes' : undefined))}
          </div>
        )}
        {fehler && <p className="fehler">{fehler}</p>}
        {online?.q === q ? (
          <>
            <h3 style={{ marginTop: 14 }}>Open Food Facts</h3>
            {online.liste.length ? (
              <div className="ergebnisse">{online.liste.map((lm) => zeile(lm, 'Barcode'))}</div>
            ) : <div className="leer">Online auch nichts gefunden.</div>}
          </>
        ) : (
          <button className="sekundaer voll" disabled={laedt || q.length < 3 || !istOnline} onClick={onlineSuchen}>
            <Icon name="barcode" size={18} /> {!istOnline ? 'Online-Suche geht offline nicht' : laedt ? 'Suche …' : 'Markenprodukte online suchen'}
          </button>
        )}
        <button className="sekundaer voll" onClick={() => claudeMitText(q)}>
          <Icon name="funken" size={18} /> „{q.length > 22 ? q.slice(0, 22) + '…' : q}“ von Claude schätzen lassen
        </button>
        <button className="geist voll" onClick={() => eigenesAnlegen(q)}>
          <Icon name="plus" size={18} /> „{q.length > 24 ? q.slice(0, 24) + '…' : q}“ selbst anlegen
        </button>
      </div>
    </>
  )
}
