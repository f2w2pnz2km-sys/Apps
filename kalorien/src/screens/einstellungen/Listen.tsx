// Gelernte Lebensmittel, eigene Lebensmittel, Vorlagen – jeweils mit Suche, Bearbeiten und Löschen (rückgängig machbar)
import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, MAHLZEIT_TYPEN, type Eigenes, type Favorit, type MahlzeitTyp, type Vorlage } from '../../db'
import { norm } from '../../erkennung/text'
import { ListeGruppe, ListeZeile } from '../../ui/Liste'
import Blatt from '../../ui/Blatt'
import Icon from '../../ui/Icon'
import ZahlFeld from '../../ui/ZahlFeld'
import { fmt } from '../../ui/format'
import { toast, toastRueckgaengig } from '../../ui/toast'

function SuchZeile({ q, setQ, platzhalter }: { q: string; setQ: (q: string) => void; platzhalter: string }) {
  return (
    <div className="suche-einst">
      <Icon name="suche" size={18} />
      <input type="search" aria-label={platzhalter} placeholder={platzhalter} value={q} onChange={(e) => setQ(e.target.value)} />
    </div>
  )
}

const passt = (q: string, name: string) => !q.trim() || norm(name).includes(norm(q))

/** Werte-Felder (kcal + Makros) für ein Blatt */
function Werte({ w, setW, einheit }: {
  w: { kcal: number; e: number; kh: number; f: number }
  setW: (w: { kcal: number; e: number; kh: number; f: number }) => void
  einheit: string
}) {
  return (
    <div className="naehr-gitter">
      <label className="feld">kcal {einheit}<ZahlFeld wert={w.kcal} stellen={0} setWert={(kcal) => setW({ ...w, kcal })} /></label>
      <label className="feld">Eiweiß g<ZahlFeld wert={w.e} setWert={(e) => setW({ ...w, e })} /></label>
      <label className="feld">KH g<ZahlFeld wert={w.kh} setWert={(kh) => setW({ ...w, kh })} /></label>
      <label className="feld">Fett g<ZahlFeld wert={w.f} setWert={(f) => setW({ ...w, f })} /></label>
    </div>
  )
}

export function Gelernt() {
  const favs = useLiveQuery(() => db.favoriten.orderBy('anzahl').reverse().toArray(), [])
  const [q, setQ] = useState('')
  const [offen, setOffen] = useState<Favorit>()
  const liste = useMemo(() => (favs ?? []).filter((f) => passt(q, f.name)), [favs, q])
  if (!favs) return <div className="platzhalter" style={{ height: 200 }} />
  return (
    <>
      <p className="klein">Alles, was du speicherst, merkt sich die App mit deinen Werten. Beim nächsten Mal reicht der Name.</p>
      <SuchZeile q={q} setQ={setQ} platzhalter={`${fmt(favs.length)} gelernte durchsuchen`} />
      {!favs.length ? <div className="leer">Noch nichts gelernt. Trag etwas ein – es taucht dann hier auf.</div> : !liste.length ? <div className="leer">Nichts gefunden.</div> : (
        <ListeGruppe>
          {liste.slice(0, 200).map((f) => (
            <ListeZeile key={f.id} name={f.name} unter={`${fmt(f.kcal)} kcal · ${fmt(f.menge)} ${f.einheit} · ${f.anzahl}× gegessen`} onClick={() => setOffen(f)} />
          ))}
        </ListeGruppe>
      )}
      {offen && <GelerntBlatt f={offen} zu={() => setOffen(undefined)} />}
    </>
  )
}

function GelerntBlatt({ f, zu }: { f: Favorit; zu: () => void }) {
  const [name, setName] = useState(f.name)
  const [menge, setMenge] = useState(f.menge)
  const [w, setW] = useState({ kcal: f.kcal, e: f.eiweiss_g, kh: f.kohlenhydrate_g, f: f.fett_g })
  return (
    <Blatt titel="Gelerntes Lebensmittel" zu={zu}>
      <label className="feld">Name<input value={name} onChange={(e) => setName(e.target.value)} /></label>
      <label className="feld">Menge ({f.einheit})<ZahlFeld wert={menge} stellen={0} setWert={setMenge} /></label>
      <Werte w={w} setW={setW} einheit={`für ${fmt(menge)} ${f.einheit}`} />
      <button className="gross" onClick={async () => {
        await db.favoriten.update(f.id!, { name: name.trim() || f.name, schluessel: norm(name.trim() || f.name), menge, kcal: w.kcal, eiweiss_g: w.e, kohlenhydrate_g: w.kh, fett_g: w.f })
        toast('Gespeichert')
        zu()
      }}>Speichern</button>
      <button className="gefahr voll" onClick={async () => {
        await db.favoriten.delete(f.id!)
        zu()
        toastRueckgaengig(`„${f.name}“ vergessen`, async () => { await db.favoriten.put(f) })
      }}><Icon name="muell" size={18} /> Vergessen</button>
    </Blatt>
  )
}

export function EigeneListe() {
  const eigene = useLiveQuery(() => db.eigene.orderBy('name').toArray(), [])
  const [q, setQ] = useState('')
  const [offen, setOffen] = useState<Eigenes>()
  const liste = useMemo(() => (eigene ?? []).filter((f) => passt(q, f.name)), [eigene, q])
  if (!eigene) return <div className="platzhalter" style={{ height: 200 }} />
  return (
    <>
      <p className="klein">Selbst angelegt (Erfassen → „Meine“ oder bei der Suche „selbst anlegen“). Werte pro 100 g bzw. ml.</p>
      <SuchZeile q={q} setQ={setQ} platzhalter="Eigene durchsuchen" />
      {!eigene.length ? <div className="leer">Noch keine angelegt.</div> : !liste.length ? <div className="leer">Nichts gefunden.</div> : (
        <ListeGruppe>
          {liste.map((f) => (
            <ListeZeile key={f.id} name={f.name} unter={`${fmt(f.kcal)} kcal/100 ${f.einheit} · ${f.portionName} ${fmt(f.portion)} ${f.einheit}`} onClick={() => setOffen(f)} />
          ))}
        </ListeGruppe>
      )}
      {offen && <EigenesBearbeiten f={offen} zu={() => setOffen(undefined)} />}
    </>
  )
}

function EigenesBearbeiten({ f, zu }: { f: Eigenes; zu: () => void }) {
  const [name, setName] = useState(f.name)
  const [portion, setPortion] = useState(f.portion)
  const [portionName, setPortionName] = useState(f.portionName)
  const [w, setW] = useState({ kcal: f.kcal, e: f.eiweiss, kh: f.kh, f: f.fett })
  return (
    <Blatt titel="Eigenes Lebensmittel" zu={zu}>
      <label className="feld">Name<input value={name} onChange={(e) => setName(e.target.value)} /></label>
      <Werte w={w} setW={setW} einheit={`pro 100 ${f.einheit}`} />
      <div className="naehr-gitter">
        <label className="feld">Portion heißt<input value={portionName} onChange={(e) => setPortionName(e.target.value)} /></label>
        <label className="feld">Portion ({f.einheit})<ZahlFeld wert={portion} stellen={0} setWert={setPortion} /></label>
      </div>
      <button className="gross" onClick={async () => {
        const n = name.trim() || f.name
        await db.eigene.update(f.id!, { name: n, schluessel: norm(n), kcal: w.kcal, eiweiss: w.e, kh: w.kh, fett: w.f, portion: portion || f.portion, portionName })
        toast('Gespeichert')
        zu()
      }}>Speichern</button>
      <button className="gefahr voll" onClick={async () => {
        await db.eigene.delete(f.id!)
        zu()
        toastRueckgaengig(`„${f.name}“ gelöscht`, async () => { await db.eigene.put(f) })
      }}><Icon name="muell" size={18} /> Löschen</button>
    </Blatt>
  )
}

export function Vorlagen() {
  const vorlagen = useLiveQuery(() => db.vorlagen.orderBy('name').toArray(), [])
  const [q, setQ] = useState('')
  const [offen, setOffen] = useState<Vorlage>()
  const liste = useMemo(() => (vorlagen ?? []).filter((v) => passt(q, v.name)), [vorlagen, q])
  if (!vorlagen) return <div className="platzhalter" style={{ height: 200 }} />
  return (
    <>
      <p className="klein">Ganze Mahlzeiten mit einem Tipp eintragen. Anlegen: auf „Heute“ beim Mahlzeit-Kopf ⋯ → „Als Vorlage speichern“. Vorlagen erscheinen in Erfassen unter „Passt gerade“.</p>
      <SuchZeile q={q} setQ={setQ} platzhalter="Vorlagen durchsuchen" />
      {!vorlagen.length ? <div className="leer">Noch keine Vorlagen.</div> : !liste.length ? <div className="leer">Nichts gefunden.</div> : (
        <ListeGruppe>
          {liste.map((v) => (
            <ListeZeile key={v.id} icon="stern" name={v.name} unter={`${v.typ} · ${v.teile.length} Teile · ${fmt(v.teile.reduce((a, t) => a + t.kcal, 0))} kcal`} onClick={() => setOffen(v)} />
          ))}
        </ListeGruppe>
      )}
      {offen && <VorlageBlatt v={offen} zu={() => setOffen(undefined)} />}
    </>
  )
}

function VorlageBlatt({ v, zu }: { v: Vorlage; zu: () => void }) {
  const [name, setName] = useState(v.name)
  const [typ, setTyp] = useState<MahlzeitTyp>(v.typ)
  const [teile, setTeile] = useState(v.teile)
  return (
    <Blatt titel="Vorlage" zu={zu}>
      <label className="feld">Name<input value={name} onChange={(e) => setName(e.target.value)} /></label>
      <div className="chips">
        {MAHLZEIT_TYPEN.map((t) => <button key={t} className={t === typ ? 'chip aktiv' : 'chip'} onClick={() => setTyp(t)}>{t}</button>)}
      </div>
      <div className="komponenten">
        {teile.map((t, i) => (
          <div key={i} className="komp">
            <div className="komp-name">{t.name}<div className="klein">{fmt(t.kcal)} kcal{t.gramm ? ` · ${fmt(t.gramm)} g` : t.ml ? ` · ${fmt(t.ml)} ml` : ''}</div></div>
            <span />
            <button className="komp-weg" aria-label={`${t.name} aus Vorlage entfernen`} disabled={teile.length <= 1} onClick={() => setTeile(teile.filter((_, j) => j !== i))}><Icon name="x" size={18} /></button>
          </div>
        ))}
      </div>
      <button className="gross" style={{ marginTop: 12 }} onClick={async () => {
        await db.vorlagen.update(v.id!, { name: name.trim() || v.name, typ, teile })
        toast('Vorlage gespeichert')
        zu()
      }}>Speichern</button>
      <button className="gefahr voll" onClick={async () => {
        await db.vorlagen.delete(v.id!)
        zu()
        toastRueckgaengig(`Vorlage „${v.name}“ gelöscht`, async () => { await db.vorlagen.put(v) })
      }}><Icon name="muell" size={18} /> Löschen</button>
    </Blatt>
  )
}
