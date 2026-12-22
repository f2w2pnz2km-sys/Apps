import { profilVollstaendig } from '../bedarf'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, datumKey, einstellungenSetzen, ladeEinstellungen, summe, wasserHinzu, istWasserEintrag, type Eintrag, type HeuteKarte, type MahlzeitTyp } from '../db'
import { checkinErledigt, checkinFaellig, echterVerbrauch, serie } from '../auswertung'
import { toast } from '../ui/toast'
import { useState } from 'react'
import type { Ansicht } from '../App'
import FotoBild from './FotoBild'
import NaehrstoffBlatt from './NaehrstoffBlatt'
import EssenPause from './EssenPause'
import WiegenHinweis from './WiegenHinweis'
import { naechstesWiegen } from '../wiegen'
import { bereich, zielFuerTag, type Bereich } from '../tagesziel'
import { tagMikro } from '../mikroTag'
import { NS_NACH_KEY, tagesziel, type MikroKey } from '../mikro'
import AlkoholZeile from '../ui/AlkoholZeile'
import Icon from '../ui/Icon'
import WischZeile from '../ui/WischZeile'
import Kalender from '../ui/Kalender'
import { eingabe, menue } from '../ui/dialoge'
import { useSeitenWischen } from '../ui/wischen'
import { fmt, volleGlaeser, tagVerschieben, tagTitel, tagUnterzeile, wochenStart, zuDatum } from '../ui/format'
import { eintragMenue, kopierenAuf, loeschen, nochmalHeute, verschieben } from '../eintragAktionen'
import { vorlageSpeichern } from '../vorlagen'
import { typNachUhrzeit } from '../mahlzeit'
import { genugFuerVorschlaege, vorschlaegeLaden } from '../vorschlaege'
import { vorschlagEintragen } from '../vorschlagEintragen'
import { sicherungSpeichern } from '../sicherung'

const MAHLZEITEN: MahlzeitTyp[] = ['Frühstück', 'Mittag', 'Abend', 'Snack', 'Getränk']
const SICHERUNG_TAGE = 14

/** Ring mit Kalorienbereich: erst, was noch zu essen ist. Danach zählt nur noch das Geschaffte: Haken, grün, kein Rest. */
function BereichRing({ gegessen, b, offen, knapp }: { gegessen: number; b: Bereich; offen: boolean; knapp: boolean }) {
  const u = 2 * Math.PI * 74
  const anteil = knapp ? 1 : Math.min(1, gegessen / b.von)
  const drin = gegessen >= b.von && gegessen <= b.bis
  const gut = drin || knapp
  const zahl = offen ? b.von - gegessen : gegessen
  const text = offen ? 'kcal noch essen' : drin ? 'geschafft!' : knapp ? 'passt für heute' : 'kcal gegessen'
  return (
    <svg viewBox="0 0 172 172" className="ring" role="img" aria-label={`${offen ? `${fmt(zahl)} ${text}, ` : ''}${fmt(gegessen)} kcal gegessen${drin ? ', in deinem Bereich' : ''}`}>
      <defs>
        <linearGradient id="ring-verlauf" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" className="ring-verlauf-1" />
          <stop offset="1" className="ring-verlauf-2" />
        </linearGradient>
      </defs>
      <circle cx="86" cy="86" r={74} className="ring-bg" strokeWidth="14" />
      <circle cx="86" cy="86" r={74} className={gut ? 'ring-fg gut' : 'ring-fg'} strokeWidth="14" style={{ opacity: anteil > 0 ? 1 : 0 }}
        strokeDasharray={`${anteil * u} ${u}`} transform="rotate(-90 86 86)" />
      {gut && <path d="M75 50l8 8 15-16" className="ring-haken" />}
      <text x="86" y={gut ? 95 : 86} textAnchor="middle" className="ring-zahl">{fmt(zahl)}</text>
      <text x="86" y={gut ? 115 : 108} textAnchor="middle" className={gut ? 'ring-label gut' : 'ring-label'}>{text}</text>
    </svg>
  )
}

function Ring({ gegessen, ziel }: { gegessen: number; ziel: number }) {
  const r = 74
  const u = 2 * Math.PI * r
  const anteil = Math.min(1, ziel ? gegessen / ziel : 0)
  const rest = Math.round(ziel - gegessen)
  const ueber = rest < 0
  return (
    <svg viewBox="0 0 172 172" className="ring" role="img" aria-label={`${fmt(Math.abs(rest))} kcal ${ueber ? 'über dem Ziel' : 'übrig'}, ${fmt(gegessen)} von ${fmt(ziel)} gegessen`}>
      <defs>
        <linearGradient id="ring-verlauf" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" className="ring-verlauf-1" />
          <stop offset="1" className="ring-verlauf-2" />
        </linearGradient>
      </defs>
      <circle cx="86" cy="86" r={r} className="ring-bg" strokeWidth="14" />
      <circle cx="86" cy="86" r={r} className={ueber ? 'ring-fg ueber' : 'ring-fg'} strokeWidth="14" style={{ opacity: anteil > 0 ? 1 : 0 }}
        strokeDasharray={`${anteil * u} ${u}`} transform="rotate(-90 86 86)" />
      <text x="86" y="86" textAnchor="middle" className="ring-zahl">{fmt(Math.abs(rest))}</text>
      <text x="86" y="108" textAnchor="middle" className="ring-label">{ueber ? 'kcal drüber' : 'kcal übrig'}</text>
    </svg>
  )
}

function Makro({ label, wert, ziel, farbe }: { label: string; wert: number; ziel: number; farbe: string }) {
  return (
    <div>
      <div className="makro-kopf"><span>{label}</span></div>
      <div className="balken-bahn" role="meter" aria-label={label} aria-valuenow={Math.round(wert)} aria-valuemin={0} aria-valuemax={ziel}>
        <div className="balken-fuell" style={{ width: `${Math.min(100, ziel ? (wert / ziel) * 100 : 0)}%`, background: farbe }} />
      </div>
      <div className="makro-wert">{Math.round(wert)} <span className="klein">/ {ziel} g</span></div>
    </div>
  )
}

/** Schmale Zeile unter dem Ring: bis zu 2 Vorschläge passend zur Uhrzeit */
function VorschlagZeile({ typ, tag }: { typ: MahlzeitTyp; tag: string }) {
  const daten = useLiveQuery(async () => ((await genugFuerVorschlaege(typ)) ? (await vorschlaegeLaden(typ)).slice(0, 2) : []), [typ, tag])
  if (!daten?.length) return null
  return (
    <div className="vorschlag-zeile" data-kein-wischen>
      {daten.map((v) => (
        <button key={v.schluessel} className="vorschlag-pille" onClick={() => vorschlagEintragen(v, tag, typ)} aria-label={`${v.titel} eintragen, ${fmt(v.kcal)} kcal`}>
          <span className="vorschlag-text"><b>{v.titel}</b> · {fmt(v.kcal)} kcal</span>
          <span className="vorschlag-plus"><Icon name="plus" size={16} /></span>
        </button>
      ))}
    </div>
  )
}

export default function Heute({ tag, setTag, geh }: { tag: string; setTag: (t: string) => void; geh: (a: Ansicht) => void }) {
  const eintraege = useLiveQuery(() => db.eintraege.where('datum').equals(tag).sortBy('zeitpunkt'), [tag])
  const ziel = useLiveQuery(ladeEinstellungen)
  const wasser = useLiveQuery(() => db.wasser.get(tag), [tag])
  const tagInfo = useLiveQuery(() => db.tage.get(tag), [tag])
  const vortag = useLiveQuery(() => db.eintraege.where('datum').equals(tagVerschieben(tag, -1)).sortBy('zeitpunkt'), [tag]) ?? []
  const folge = useLiveQuery(serie, []) ?? 0
  const anzahlGesamt = useLiveQuery(() => db.eintraege.count(), []) ?? 0
  const woStart = wochenStart(tag, ziel?.wochenstart)
  const wocheVorher = useLiveQuery(() => db.eintraege.where('datum').between(woStart, tag, true, false).toArray(), [woStart, tag]) ?? []
  const echt = useLiveQuery(echterVerbrauch, [])
  // null = noch keine Wiegung, undefined = lädt noch
  const letzteWiegung = useLiveQuery(async () => (await db.gewicht.orderBy('datum').last()) ?? null, [])
  const [wiegenWeg, setWiegenWeg] = useState(() => localStorage.getItem('snapkcal-wiegen-weg'))
  const [checkinWeg, setCheckinWeg] = useState(false)
  const [sicherungWeg, setSicherungWeg] = useState(() => Number(localStorage.getItem('snapkcal-sicherung-spaeter') ?? 0) > Date.now())
  const [naehrOffen, setNaehrOffen] = useState(false)
  const [jetzt] = useState(() => Date.now())
  const [kalender, setKalender] = useState<{ zweck: 'tag' } | { zweck: 'verschieben'; e: Eintrag } | { zweck: 'kopieren'; liste: Eintrag[]; typ?: MahlzeitTyp }>()
  const [installHinweis, setInstallHinweis] = useState(
    () => !matchMedia('(display-mode: standalone)').matches
      && !(navigator as Navigator & { standalone?: boolean }).standalone
      && localStorage.getItem('snapkcal-install-weg') !== '1',
  )
  const heute = datumKey()
  const istHeute = tag === heute
  const wisch = useSeitenWischen<HTMLDivElement>({
    ignorieren: '.wisch-zeile, .vorschlag-zeile',
    kann: (r) => (r === 1 ? tag < heute : true),
    wechsel: (r) => setTag(tagVerschieben(tag, r)),
  })

  if (!ziel || !eintraege) {
    return (
      <section>
        <div className="platzhalter" style={{ height: 44, width: '50%', margin: '0 auto 24px' }} />
        <div className="platzhalter" style={{ height: 320 }} />
        <div className="platzhalter" style={{ height: 90 }} />
      </section>
    )
  }
  const s = summe(eintraege)
  const tz = zielFuerTag(ziel, tag, woStart, wocheVorher)
  const ber = bereich(ziel)
  const wocheGegessen = summe(wocheVorher).kcal
  const wochenZiel = ziel.kcal_ziel * 7
  const tagZiel = tz.kcal
  const rest = Math.round(tagZiel - s.kcal)
  const neueZiele = istHeute && !checkinWeg && !ber ? checkinFaellig(ziel, echt) : undefined
  const eiweissRest = Math.round(ziel.eiweiss_ziel_g - s.eiweiss_g)
  const wasserMl = (wasser?.ml ?? 0) + eintraege.filter(istWasserEintrag).reduce((a, e) => a + (e.ml ?? 0), 0)
  const getraenkeMl = eintraege.reduce((a, e) => a + (e.ml ?? 0), 0)
  const getrunken = (wasser?.ml ?? 0) + getraenkeMl
  const glas = ziel.glaeser[0] ?? { name: 'Glas', ml: 250 }
  const glaeser = Math.max(1, Math.round(ziel.wasser_ziel_ml / glas.ml))
  const mikroTag = tagMikro(eintraege)
  const vorschau = (['bal', 'zuc', 'sal'] as MikroKey[]).map((k) => {
    const n = NS_NACH_KEY.get(k)!
    return { k, n, wert: mikroTag.summe[k] ?? 0, ziel: tagesziel(n, ziel.geschlecht) }
  })
  const jetztTyp = typNachUhrzeit(ziel.uhrzeiten)
  const tageSeitSicherung = ziel.letzte_sicherung ? (jetzt - ziel.letzte_sicherung) / 864e5 : Infinity

  // Die letzten 5 % bis zum Bereich zählen heute schon als „passt“ (Schätzwerte sind eh nicht genauer)
  const knapp = !!ber && istHeute && s.kcal < ber.von && s.kcal >= ber.von * 0.95
  const nochOffen = !!ber && istHeute && s.kcal < ber.von && !knapp
  const wiegenAm = istHeute && letzteWiegung !== undefined ? naechstesWiegen(letzteWiegung?.datum, ziel.wiegen_alle, heute) : undefined

  // Höchstens ein Hinweis gleichzeitig (wichtigster zuerst)
  let hinweis: 'checkin' | 'profil' | 'wiegen' | 'sicherung' | 'install' | 'tipp' = 'tipp'
  if (neueZiele && echt) hinweis = 'checkin'
  else if (!profilVollstaendig(ziel)) hinweis = 'profil'
  else if (wiegenAm === heute && wiegenWeg !== heute) hinweis = 'wiegen'
  else if (istHeute && !sicherungWeg && anzahlGesamt >= 20 && tageSeitSicherung > SICHERUNG_TAGE) hinweis = 'sicherung'
  else if (installHinweis && istHeute) hinweis = 'install'

  // Ein Satz, der sagt, was als Nächstes zählt (freundlich, ohne Druck)
  let tipp: { text: string; warn?: boolean } | undefined
  if (ber && eintraege.length) {
    const eiweiss = eiweissRest <= 0 ? 'Eiweiß geschafft' : `Eiweiß ${Math.round(s.eiweiss_g)} von ${ziel.eiweiss_ziel_g} g`
    // Essen ist durch → ans Trinken denken
    const durst = Math.round((ziel.wasser_ziel_ml - getrunken) / 100) / 10
    const trinken = !istHeute ? '' : durst > 0 ? ` Noch ${fmt(durst, 1)} l trinken.` : ' Getrunken auch.'
    tipp = { text: s.kcal >= ber.von && s.kcal <= ber.bis ? `Stark, genau in deinem Bereich. ${eiweiss}.${trinken}`
      : s.kcal < ber.von ? (knapp ? `Passt für heute. ${eiweiss}.${trinken}` : istHeute ? `Läuft. ${eiweiss}.` : `${fmt(s.kcal)} kcal eingetragen. ${eiweiss}.`)
        : `Gut gegessen${istHeute ? ' heute' : ''}. ${eiweiss}.` }
  } else if (!istHeute) {
    tipp = eintraege.length
      ? { text: `Bilanz: ${fmt(s.kcal)} von ${fmt(tagZiel)} kcal (${rest >= 0 ? `${fmt(rest)} unter` : `${fmt(-rest)} über`} dem Ziel).` }
      : { text: 'An diesem Tag ist nichts eingetragen. Über das + bei einer Mahlzeit kannst du nachtragen.' }
  } else if (!eintraege.length) {
    tipp = { text: `Dein ${ber ? `Bereich heute: ${fmt(ber.von)} bis ${fmt(ber.bis)}` : `Ziel heute: ${fmt(tagZiel)}`} kcal und ${ziel.eiweiss_ziel_g} g Eiweiß. Unten: Gabel = Essen erfassen, Glas = Trinken.` }
  } else if (rest < 0) {
    tipp = { text: `${fmt(-rest)} kcal über dem Ziel. Kein Problem – über die Woche zählt der Schnitt.` }
  } else if (eiweissRest > 25) {
    tipp = { text: `Noch ${fmt(rest)} kcal übrig. Beim Eiweiß fehlen ${eiweissRest} g.` }
  } else {
    tipp = { text: `Noch ${fmt(rest)} kcal übrig. Eiweiß ist ${eiweissRest <= 0 ? 'geschafft' : 'fast geschafft'}.` }
  }

  async function tagMenue() {
    const w = await menue(tagTitel(tag), [
      { label: tagInfo?.vollstaendig ? 'Nicht mehr als vollständig markieren' : 'Tag ist vollständig eingetragen', wert: 'voll' },
      { label: tagInfo?.notiz ? 'Notiz ändern' : 'Notiz zum Tag', wert: 'notiz' },
      ...(eintraege!.length ? [{ label: 'Ganzen Tag kopieren nach …', wert: 'kopieren' }] : []),
      { label: 'Kalender', wert: 'kalender' },
    ])
    if (w === 'voll') {
      await db.tage.put({ ...tagInfo, datum: tag, vollstaendig: !tagInfo?.vollstaendig })
      toast(tagInfo?.vollstaendig ? 'Markierung entfernt' : 'Als vollständig markiert – zählt im Verlauf sicher mit')
    }
    if (w === 'notiz') {
      const n = await eingabe({ titel: 'Notiz zum Tag', text: 'Z. B. „Geburtstag“, „krank“, „viel Sport“.', ok: 'Speichern', eingabe: { wert: tagInfo?.notiz ?? '', placeholder: 'Notiz' } })
      if (n !== undefined) await db.tage.put({ ...tagInfo, datum: tag, notiz: n.trim() || undefined })
    }
    if (w === 'kopieren') setKalender({ zweck: 'kopieren', liste: eintraege! })
    if (w === 'kalender') setKalender({ zweck: 'tag' })
  }

  async function mahlzeitMenue(typ: MahlzeitTyp, liste: Eintrag[]) {
    const w = await menue(typ, [
      { label: 'Als Vorlage speichern', wert: 'vorlage' },
      { label: 'Auf anderen Tag kopieren …', wert: 'kopieren' },
      { label: 'Heute nochmal essen', wert: 'nochmal' },
      { label: 'Alle löschen', wert: 'loeschen', gefahr: true },
    ])
    if (w === 'vorlage') {
      const name = await eingabe({ titel: 'Als Vorlage speichern', text: `${liste.length} ${liste.length === 1 ? 'Eintrag' : 'Einträge'} · ${fmt(summe(liste).kcal)} kcal. Danach mit einem Tipp in Erfassen eintragen.`, ok: 'Speichern', eingabe: { wert: `Mein ${typ === 'Abend' ? 'Abendessen' : typ === 'Mittag' ? 'Mittagessen' : typ}` } })
      if (name !== undefined) { await vorlageSpeichern(name, typ, liste); toast(`Vorlage „${name || typ}“ gespeichert`) }
    }
    if (w === 'kopieren') setKalender({ zweck: 'kopieren', liste, typ })
    if (w === 'nochmal') await kopierenAuf(liste, heute)
    if (w === 'loeschen') await loeschen(liste)
  }

  const karten: Record<HeuteKarte, React.ReactNode> = {
    bilanz: (
      <div key="bilanz" className="karte klickbar bilanz-karte" role="button" tabIndex={0} aria-label="Alle Nährstoffe anzeigen"
        onClick={() => setNaehrOffen(true)} onKeyDown={(ev) => (ev.key === 'Enter' || ev.key === ' ') && setNaehrOffen(true)}>
        {istHeute && ziel.pause_zeigen && <EssenPause />}
        <div className="bilanz">
          <div className="bilanz-seite">
            {(!ber || nochOffen) && <>
              <div className="klein">Gegessen</div>
              <div className="kpi-wert">{fmt(s.kcal)}</div>
            </>}
          </div>
          {ber ? <BereichRing gegessen={s.kcal} b={ber} offen={nochOffen} knapp={knapp} /> : <Ring gegessen={s.kcal} ziel={tagZiel} />}
          <div className="bilanz-seite">
            {!ber ? <>
              <div className="klein">Ziel</div>
              <div className="kpi-wert">{fmt(tagZiel)}</div>
            </> : nochOffen && <>
              <div className="klein">Max. noch</div>
              <div className="kpi-wert">{fmt(ber.bis - s.kcal)}</div>
            </>}
          </div>
        </div>
        {ber && <div className="bereich-zeile">Dein Bereich: <b>{fmt(ber.von)}–{fmt(ber.bis)}</b> kcal</div>}
        <div className="makros">
          <Makro label="Eiweiß" wert={s.eiweiss_g} ziel={ziel.eiweiss_ziel_g} farbe="var(--eiweiss)" />
          <Makro label="Kohlenhydrate" wert={s.kohlenhydrate_g} ziel={tz.kohlenhydrate_g} farbe="var(--kh)" />
          <Makro label="Fett" wert={s.fett_g} ziel={ziel.fett_ziel_g} farbe="var(--fett)" />
        </div>
        {/* Trinken gleich mit im Blick */}
        <div className="trink-zeile">
          <span className="trink-name"><Icon name="wasser" size={15} />Wasser</span>
          <div className="balken-bahn" role="meter" aria-label="Getrunken in ml" aria-valuenow={Math.round(getrunken)} aria-valuemin={0} aria-valuemax={ziel.wasser_ziel_ml}>
            <div className="balken-fuell" style={{ width: `${Math.min(100, ziel.wasser_ziel_ml ? (getrunken / ziel.wasser_ziel_ml) * 100 : 0)}%`, background: 'var(--wasser)' }} />
          </div>
          <span className="trink-wert"><b>{fmt(getrunken / 1000, 2)}</b> / {fmt(ziel.wasser_ziel_ml / 1000, 1)} l</span>
          <button className="trink-plus" aria-label={`Trinken: ${glas.ml} ml Wasser dazu`} onKeyDown={(ev) => ev.stopPropagation()}
            onClick={(ev) => { ev.stopPropagation(); void wasserHinzu(glas.ml, tag) }}><Icon name="plus" size={18} /></button>
        </div>
        {ziel.wochen_budget && !ber && (
          <div className="woche-zeile">
            <span>Woche: <b>{fmt(wocheGegessen + s.kcal)}</b> von {fmt(wochenZiel)} kcal</span>
            <span>{tz.ausgleich > 0 ? `+${fmt(tz.ausgleich)} heute extra` : tz.ausgleich < 0 ? `−${fmt(-tz.ausgleich)} zum Ausgleich` : 'genau im Plan'}{tz.leereTage ? ` · ${tz.leereTage} ${tz.leereTage === 1 ? 'Tag' : 'Tage'} ohne Eintrag neutral` : ''}</span>
          </div>
        )}
        <div className="mikro-vorschau">
          {vorschau.map(({ k, n, wert, ziel: z }) => (
            <span key={k} className={n.art === 'max' && wert > z ? 'warn-text' : ''}>
              {n.name} <b>{fmt(wert, wert < 10 ? 1 : 0)}</b>/{z} g
            </span>
          ))}
          <span className="mikro-mehr">Mehr <Icon name="rechts" size={16} /></span>
        </div>
      </div>
    ),
    vorschlaege: istHeute && ziel.vorschlaege_heute && !eintraege.some((e) => e.typ === jetztTyp)
      ? <VorschlagZeile key="vorschlaege" typ={jetztTyp} tag={tag} /> : null,
    wasser: (
      <div key="wasser" className="karte">
        <div className="wasser">
          <div className="wasser-info">
            <div className="wasser-icon"><Icon name="wasser" /></div>
            <div>
              <div className="wasser-zahl">{fmt(getrunken / 1000, 2)} l <span className="klein">von {fmt(ziel.wasser_ziel_ml / 1000, 1)} l</span></div>
              <div className="klein">{getrunken - wasserMl ? `Wasser ${fmt(wasserMl / 1000, 2)} l · Getränke ${fmt((getrunken - wasserMl) / 1000, 2)} l` : 'getrunken'}</div>
            </div>
          </div>
          <div className="wasser-knoepfe">
            <button className="sekundaer rund" aria-label={`${glas.ml} ml Wasser abziehen`} onClick={() => wasserHinzu(-glas.ml, tag)} disabled={!wasserMl}>−</button>
            <button onClick={() => wasserHinzu(glas.ml, tag)} aria-label={`${glas.name} Wasser, ${glas.ml} ml`}>+ {glas.name}</button>
          </div>
        </div>
        <div className="wasser-glaeser" aria-hidden="true">
          {Array.from({ length: Math.min(16, glaeser) }, (_, i) => <span key={i} className={i < volleGlaeser(getrunken, glas.ml, ziel.wasser_ziel_ml, Math.min(16, glaeser)) ? 'voll' : ''} />)}
        </div>
        <button className="getraenk-link" onClick={() => geh({ screen: 'trinken' })}>
          <Icon name="glas" size={18} /> Anderes Getränk eintragen
        </button>
      </div>
    ),
    mahlzeiten: (
      <div key="mahlzeiten">
        {MAHLZEITEN.map((typ) => {
          const trinken = typ === 'Getränk'
          const alle = eintraege.filter((e) => e.typ === typ)
          const liste = trinken ? alle.filter((e) => !istWasserEintrag(e)) : alle
          const wasserAnzahl = alle.length - liste.length
          if (trinken && !alle.length && !wasserMl) return null
          const k = Math.round(summe(liste).kcal)
          const gesternListe = vortag.filter((e) => e.typ === typ)
          const jetzt = istHeute && typ === jetztTyp
          return (
            <div key={typ} className={jetzt ? 'karte mahlzeit jetzt' : 'karte mahlzeit'}>
              <div className="mahlzeit-kopf">
                <div>
                  <h3>{typ}{jetzt && !liste.length && <span className="jetzt-marke">jetzt</span>}</h3>
                  <div className="klein">{trinken ? `${fmt(getrunken / 1000, 2)} l getrunken · ${fmt(k)} kcal` : liste.length ? `${fmt(k)} kcal · ${Math.round(summe(liste).eiweiss_g)} g Eiweiß` : 'Noch nichts eingetragen'}</div>
                </div>
                <div className="mahlzeit-knoepfe">
                  {liste.length > 0 && <button className="geist rund" aria-label={`Menü ${typ}`} onClick={() => mahlzeitMenue(typ, liste)}><Icon name="menue" size={20} /></button>}
                  <button aria-label={`${typ} hinzufügen`} onClick={() => geh(typ === 'Getränk' ? { screen: 'trinken' } : { screen: 'erfassen', typ, tag })}><Icon name="plus" size={20} /></button>
                </div>
              </div>
              {!alle.length && !trinken && gesternListe.length > 0 && (
                <button className="wie-gestern" onClick={() => kopierenAuf(gesternListe, tag)}>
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
                    <WischZeile key={e.id} label={`${e.name}, ${fmt(e.kcal)} kcal. Wischen: links löschen, rechts nochmal essen. Lange drücken für mehr.`}
                      klick={() => geh({ screen: 'bearbeiten', id: e.id! })}
                      links={() => loeschen([e])}
                      rechts={() => nochmalHeute(e)}
                      lang={async () => { if ((await eintragMenue(e, () => geh({ screen: 'bearbeiten', id: e.id! }))) === 'tag') setKalender({ zweck: 'verschieben', e }) }}>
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
                    </WischZeile>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    ),
    alkohol: <AlkoholZeile key="alkohol" tag={tag} />,
  }

  return (
    <section ref={wisch} className="wisch-flaeche">
      <header className="tag-kopf">
        <button className="pfeil" aria-label="Vorheriger Tag" onClick={() => setTag(tagVerschieben(tag, -1))}><Icon name="links" /></button>
        <button className="tag-titel" onClick={() => setKalender({ zweck: 'tag' })} aria-label={`${tagUnterzeile(tag)} – Kalender öffnen`}>
          <h1>{tagTitel(tag)}</h1>
          <Icon name="kalender" size={16} />
        </button>
        <button className="pfeil" aria-label="Nächster Tag" disabled={istHeute} onClick={() => setTag(tagVerschieben(tag, 1))}><Icon name="rechts" /></button>
      </header>
      <div className="kopf-zeile">
        <span className="unterzeile">{zuDatum(tag).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long' })}</span>
        {istHeute && ziel.serie_zeigen && folge >= 2 && (
          <span className="serie" title="Tage in Folge mit Einträgen"><Icon name="flamme" size={14} />{folge} Tage in Folge</span>
        )}
        {tagInfo?.vollstaendig && <span className="serie"><Icon name="check" size={14} />vollständig</span>}
        <button className="geist rund klein-rund" aria-label="Menü für diesen Tag" onClick={tagMenue}><Icon name="menue" size={20} /></button>
      </div>
      {tagInfo?.notiz && <p className="tag-notiz"><Icon name="stift" size={14} /> {tagInfo.notiz}</p>}

      {hinweis === 'install' && (
        <div className="karte profil-banner">
          <div>
            <h2 style={{ marginBottom: 4 }}>Als App installieren</h2>
            <div className="klein">In Safari unten auf <b>Teilen</b> → <b>Zum Home-Bildschirm</b>. Dann startet SnapKcal wie eine echte App und deine Daten sind sicherer.</div>
          </div>
          <button className="geist" aria-label="Hinweis ausblenden" onClick={() => { localStorage.setItem('snapkcal-install-weg', '1'); setInstallHinweis(false) }}><Icon name="x" /></button>
        </div>
      )}
      {hinweis === 'profil' && (
        <div className="karte profil-banner">
          <div>
            <h2 style={{ marginBottom: 4 }}>Dein Bedarf fehlt noch</h2>
            <div className="klein">Geschlecht, Größe, Gewicht und Geburtsdatum eintragen – dann rechnet die App deine Ziele aus.</div>
          </div>
          <button onClick={() => geh({ screen: 'ziele' })}>Los</button>
        </div>
      )}
      {hinweis === 'wiegen' && (
        <WiegenHinweis letztes={letzteWiegung?.kg} spaeter={() => { localStorage.setItem('snapkcal-wiegen-weg', heute); setWiegenWeg(heute) }} />
      )}
      {wiegenAm === tagVerschieben(heute, 1) && new Date(jetzt).getHours() >= 17 && (
        <div className="tipp"><Icon name="waage" size={20} /><span>Morgen früh bitte wiegen – nüchtern, nach dem Klo.</span></div>
      )}
      {hinweis === 'sicherung' && (
        <div className="karte profil-banner">
          <div>
            <h2 style={{ marginBottom: 4 }}>Zeit für eine Sicherung</h2>
            <div className="klein">{Number.isFinite(tageSeitSicherung) ? `Letzte Sicherung vor ${Math.floor(tageSeitSicherung)} Tagen.` : 'Noch keine Sicherung gemacht.'} Eine Datei in „Dateien“ oder iCloud schützt deine Einträge.</div>
          </div>
          <div className="knoepfe-senkrecht">
            <button onClick={() => sicherungSpeichern(true).then((ok) => ok && toast('Sicherung gespeichert'))}>Sichern</button>
            <button className="geist" onClick={() => { localStorage.setItem('snapkcal-sicherung-spaeter', String(Date.now() + 3 * 864e5)); setSicherungWeg(true) }}>Später</button>
          </div>
        </div>
      )}
      {hinweis === 'checkin' && neueZiele && echt && (
        <div className="karte checkin">
          <h2 style={{ marginBottom: 4 }}>Wochen-Check-in</h2>
          <div className="klein">
            Laut deinem Gewichtstrend und Essen verbrauchst du ca. <b>{fmt(echt.kcal)} kcal</b> am Tag.
            Neues Tagesziel: <b>{fmt(neueZiele.kcal_ziel)} kcal</b> statt {fmt(ziel.kcal_ziel)}.
          </div>
          <div className="knoepfe">
            <button onClick={async () => {
              await einstellungenSetzen({ ...neueZiele, ziele_auto: false })
              checkinErledigt(); setCheckinWeg(true)
              toast(`Neues Ziel: ${fmt(neueZiele.kcal_ziel)} kcal`)
            }}>Übernehmen</button>
            <button className="sekundaer" onClick={() => { checkinErledigt(); setCheckinWeg(true) }}>Später</button>
          </div>
        </div>
      )}
      {hinweis === 'tipp' && tipp && (
        <div className={tipp.warn ? 'tipp warn' : 'tipp'}>
          <Icon name={tipp.warn ? 'info' : 'funken'} size={20} />
          <span>{tipp.text}</span>
        </div>
      )}

      {ziel.heute_karten.filter((k) => k.an).map((k) => karten[k.id])}

      {naehrOffen && <NaehrstoffBlatt tag={tag} eintraege={eintraege} ziel={{ ...ziel, kohlenhydrate_ziel_g: tz.kohlenhydrate_g }} kcalZiel={ber ? ber.bis : tagZiel} bereich={ber} zu={() => setNaehrOffen(false)} />}
      {kalender && (
        <Kalender
          tag={kalender.zweck === 'tag' ? tag : heute}
          wochenstart={ziel.wochenstart}
          titel={kalender.zweck === 'tag' ? 'Tag wählen' : kalender.zweck === 'verschieben' ? `„${kalender.e.name}“ verschieben auf …` : 'Kopieren auf …'}
          zu={() => setKalender(undefined)}
          wahl={async (t) => {
            const k = kalender
            setKalender(undefined)
            if (k.zweck === 'tag') setTag(t)
            if (k.zweck === 'verschieben') await verschieben(k.e, t)
            if (k.zweck === 'kopieren') await kopierenAuf(k.liste, t, k.typ)
          }}
        />
      )}
    </section>
  )
}
