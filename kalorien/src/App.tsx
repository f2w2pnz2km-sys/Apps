import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import Heute from './screens/Heute'
import Erfassen from './screens/Erfassen'
import Statistik from './screens/Statistik'
import Ziele from './screens/Ziele'
import EinstellungenScreen from './screens/Einstellungen'
import Pruefen from './screens/Pruefen'
import Trinken from './screens/Trinken'
import Icon from './ui/Icon'
import { datumKey, ladeEinstellungen, type MahlzeitTyp } from './db'
import { profilAusLink } from './profilLink'
import { toast } from './ui/toast'

export type Ansicht =
  | { screen: 'heute' }
  | { screen: 'erfassen'; typ?: MahlzeitTyp }
  | { screen: 'trinken' }
  | { screen: 'statistik' }
  | { screen: 'ziele' }
  | { screen: 'einstellungen' }
  | { screen: 'bearbeiten'; id: number }

const TABS: { screen: 'heute' | 'statistik' | 'ziele' | 'einstellungen'; titel: string; icon: string }[] = [
  { screen: 'heute', titel: 'Heute', icon: 'heute' },
  { screen: 'statistik', titel: 'Verlauf', icon: 'woche' },
  { screen: 'ziele', titel: 'Ziele', icon: 'ziele' },
  { screen: 'einstellungen', titel: 'Mehr', icon: 'mehr' },
]

export default function App() {
  const [ansicht, setAnsicht] = useState<Ansicht>({ screen: 'heute' })
  const [tag, setTag] = useState(datumKey())
  const [meldung, setMeldung] = useState<string>()
  const design = useLiveQuery(async () => (await ladeEinstellungen()).design)

  // Hell / Dunkel / System
  useEffect(() => {
    const el = document.documentElement
    if (design === 'hell' || design === 'dunkel') el.dataset.theme = design
    else delete el.dataset.theme
    const dunkel = design === 'dunkel' || (design !== 'hell' && matchMedia('(prefers-color-scheme: dark)').matches)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dunkel ? '#0a0d0c' : '#f2f4f3')
  }, [design])

  // Kurze Meldungen
  useEffect(() => {
    let t: number | undefined
    const zeigen = (e: Event) => {
      setMeldung((e as CustomEvent<string>).detail)
      clearTimeout(t)
      t = window.setTimeout(() => setMeldung(undefined), 2600)
    }
    window.addEventListener('snapkcal-toast', zeigen)
    return () => window.removeEventListener('snapkcal-toast', zeigen)
  }, [])

  // Profil-Link (#profil=…) übernehmen
  useEffect(() => {
    profilAusLink().then((ok) => ok && toast('Profil übernommen – Ziele sind berechnet'))
  }, [])

  // Neuer Tag, während die App offen war (z. B. über Nacht): stand „heute“ offen → auf den neuen Tag springen
  useEffect(() => {
    let zuletzt = datumKey()
    const sichtbar = () => {
      if (document.visibilityState !== 'visible') return
      const jetzt = datumKey()
      if (jetzt !== zuletzt) setTag((t) => (t === zuletzt ? jetzt : t))
      zuletzt = jetzt
    }
    document.addEventListener('visibilitychange', sichtbar)
    return () => document.removeEventListener('visibilitychange', sichtbar)
  }, [])
  const geh = (a: Ansicht) => {
    setAnsicht(a)
    window.scrollTo(0, 0)
  }
  const tab = (t: (typeof TABS)[number]) => (
    <button
      key={t.screen}
      className={ansicht.screen === t.screen ? 'aktiv' : ''}
      onClick={() => {
        if (t.screen === 'heute') setTag(datumKey())
        geh({ screen: t.screen })
      }}
    >
      <Icon name={t.icon} />
      {t.titel}
    </button>
  )

  return (
    <div className="app">
      <main key={ansicht.screen} className="einblenden">
        {ansicht.screen === 'heute' && <Heute tag={tag} setTag={setTag} geh={geh} />}
        {ansicht.screen === 'erfassen' && <Erfassen typStart={ansicht.typ} tag={tag} fertig={() => geh({ screen: 'heute' })} />}
        {ansicht.screen === 'trinken' && <Trinken tag={tag} geh={geh} />}
        {ansicht.screen === 'statistik' && (
          <Statistik
            oeffneTag={(d) => {
              setTag(d)
              geh({ screen: 'heute' })
            }}
          />
        )}
        {ansicht.screen === 'ziele' && <Ziele />}
        {ansicht.screen === 'einstellungen' && <EinstellungenScreen />}
        {ansicht.screen === 'bearbeiten' && <Pruefen eintragId={ansicht.id} fertig={() => geh({ screen: 'heute' })} />}
      </main>
      <nav className="leiste" aria-label="Navigation">
        {tab(TABS[0])}
        {tab(TABS[1])}
        <div className="mitte">
          <button className="kamera" aria-label="Essen erfassen" onClick={() => geh({ screen: 'erfassen' })}>
            <Icon name="kamera" size={28} />
          </button>
          <button className={ansicht.screen === 'trinken' ? 'trinken aktiv' : 'trinken'} aria-label="Getränk eintragen" onClick={() => geh({ screen: 'trinken' })}>
            <Icon name="glas" size={24} />
          </button>
        </div>
        {tab(TABS[2])}
        {tab(TABS[3])}
      </nav>
      {meldung && <div className="toast" role="status">{meldung}</div>}
    </div>
  )
}
