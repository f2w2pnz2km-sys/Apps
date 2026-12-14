import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ladeEinstellungen, MAHLZEIT_TYPEN, type MahlzeitTyp } from '../db'
import { verkleinern } from '../bild'
import { schaetzen } from '../ki'
import Pruefen, { type Entwurf } from './Pruefen'
import { useBlobUrl } from './FotoBild'

function typNachUhrzeit(): MahlzeitTyp {
  const h = new Date().getHours()
  if (h < 10) return 'Frühstück'
  if (h < 15) return 'Mittag'
  if (h >= 17 && h < 22) return 'Abend'
  return 'Snack'
}

const ML_SCHNELL = [250, 330, 500]

export default function Erfassen({ fertig }: { fertig: () => void }) {
  const einst = useLiveQuery(ladeEinstellungen)
  const [foto, setFoto] = useState<Blob>()
  const [text, setText] = useState('')
  const [typ, setTyp] = useState<MahlzeitTyp>(typNachUhrzeit())
  const [ml, setMl] = useState<number>(330)
  const [laedt, setLaedt] = useState(false)
  const [fehler, setFehler] = useState<string>()
  const [entwurf, setEntwurf] = useState<Entwurf>()
  const vorschau = useBlobUrl(foto)

  async function fotoGewaehlt(f?: File) {
    if (!f) return
    setFehler(undefined)
    try {
      setFoto(await verkleinern(f))
    } catch (e) {
      setFehler(String(e))
    }
  }

  const basis = (): Entwurf => ({
    foto,
    typ,
    name: text.split(',')[0].trim() || (typ === 'Getränk' ? 'Getränk' : 'Mahlzeit'),
    beschreibung: text,
    ml: typ === 'Getränk' ? ml : undefined,
    kcal: 0, eiweiss_g: 0, kohlenhydrate_g: 0, fett_g: 0,
    quelle: 'manuell',
    bestandteile: [],
  })

  async function kiSchaetzen() {
    if (!einst) return
    if (!foto && !text.trim()) return setFehler('Foto oder Beschreibung angeben.')
    setLaedt(true)
    setFehler(undefined)
    try {
      const { schaetzung: s, roh } = await schaetzen(einst, { foto, text, typ, ml: typ === 'Getränk' ? ml : undefined })
      setEntwurf({
        ...basis(),
        name: s.name,
        portion: s.portion,
        gramm: s.gramm ?? undefined,
        ml: s.ml ?? (typ === 'Getränk' ? ml : undefined),
        kcal: s.kcal,
        eiweiss_g: s.eiweiss_g,
        kohlenhydrate_g: s.kohlenhydrate_g,
        fett_g: s.fett_g,
        quelle: 'KI',
        ki_sicherheit: s.sicherheit,
        bestandteile: s.bestandteile,
        rueckfrage: s.rueckfrage ?? undefined,
        ki_roh: roh,
      })
    } catch (e) {
      setFehler(e instanceof Error ? e.message : String(e))
    } finally {
      setLaedt(false)
    }
  }

  if (entwurf) return <Pruefen entwurf={entwurf} fertig={fertig} zurueck={() => setEntwurf(undefined)} />

  const kiBereit = !!einst?.proxy_url

  return (
    <section>
      <h1>Erfassen</h1>

      <div className="karte">
        {vorschau ? (
          <div className="foto-gross-wrap">
            <img src={vorschau} className="foto-gross" alt="Vorschau" />
            <button className="sekundaer klein-btn" onClick={() => setFoto(undefined)}>Foto entfernen</button>
          </div>
        ) : (
          <div className="foto-wahl">
            <label className="btn">
              📷 Kamera
              <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => fotoGewaehlt(e.target.files?.[0])} />
            </label>
            <label className="btn sekundaer">
              🖼️ Galerie
              <input type="file" accept="image/*" hidden onChange={(e) => fotoGewaehlt(e.target.files?.[0])} />
            </label>
          </div>
        )}
      </div>

      <div className="karte">
        <label className="feld">
          Was ist es?
          <textarea
            rows={2}
            value={text}
            placeholder="z. B. Döner mit Kräutersauce, groß"
            onChange={(e) => setText(e.target.value)}
          />
        </label>

        <div className="chips">
          {MAHLZEIT_TYPEN.map((t) => (
            <button key={t} className={t === typ ? 'chip aktiv' : 'chip'} onClick={() => setTyp(t)}>{t}</button>
          ))}
        </div>

        {typ === 'Getränk' && (
          <div className="chips">
            {ML_SCHNELL.map((m) => (
              <button key={m} className={m === ml ? 'chip aktiv' : 'chip'} onClick={() => setMl(m)}>{m} ml</button>
            ))}
            <input
              type="number" inputMode="numeric" className="ml-feld" value={ml}
              onChange={(e) => setMl(Number(e.target.value))}
            />
          </div>
        )}
      </div>

      {fehler && <p className="fehler">{fehler}</p>}

      <div className="aktionen">
        {kiBereit ? (
          <button className="gross" disabled={laedt} onClick={kiSchaetzen}>
            {laedt ? 'Schätze …' : '✨ Schätzen'}
          </button>
        ) : (
          <p className="klein hinweis">KI-Schätzung noch nicht eingerichtet – siehe Einstellungen. Bis dahin Werte selbst eintragen.</p>
        )}
        <button className="sekundaer" disabled={laedt} onClick={() => setEntwurf(basis())}>
          Werte selbst eintragen
        </button>
      </div>
    </section>
  )
}
