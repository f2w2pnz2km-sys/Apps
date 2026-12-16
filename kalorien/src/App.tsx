import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import Heute from './screens/Heute'
import Erfassen from './screens/erfassen/Erfassen'
import Statistik from './screens/Statistik'
import Ziele from './screens/Ziele'
import EinstellungenScreen from './screens/einstellungen/Einstellungen'
import Pruefen from './screens/Pruefen'
import Trinken from './screens/Trinken'
import Einfuehrung from './screens/Einfuehrung'
import Icon from './ui/Icon'
import { DialogHost } from './ui/Dialog'
import { useEbene } from './ui/ebenen'
import { useSeitenWischen } from './ui/wischen'
import { db, datumKey, ladeEinstellungen, type MahlzeitTyp } from './db'
import { profilAusLink } from './profilLink'
import { toast, type ToastDaten } from './ui/toast'
import { claudeWartet } from './claudeApp'
import { entwurfFrisch } from './entwurf'
import { useOnline } from './ui/online'
import { updateAbo, updateStand, updateLaden } from './update'
import { useSyncExternalStore } from 'react'

export type Tab = 'heute' | 'statistik' | 'ziele' | 'einstellungen'
export type Ansicht =
  | { screen: Tab }
  | { screen: 'erfassen'; typ?: MahlzeitTyp; tag?: string }
  | { screen: 'trinken' }
  | { screen: 'bearbeiten'; id: number }

type Oben = Exclude<Ansicht, { screen: Tab }>

const TABS: { screen: Tab; titel: string; icon: string }[] = [
  { screen: 'heute', titel: 'Heute', icon: 'heute' },
  { screen: 'statistik', titel: 'Verlauf', icon: 'woche' },
  { screen: 'ziele', titel: 'Ziele', icon: 'ziele' },
  { screen: 'einstellungen', titel: 'Mehr', icon: 'mehr' },
]
const TAB_REIHE: Tab[] = ['heute', 'statistik', 'ziele', 'einstellungen']
const istTab = (a: Ansicht): a is { screen: Tab } => (TAB_REIHE as string[]).includes(a.screen)

export default function App() {
  const [tab, setTab] = useState<Tab>('heute')
  const [oben, setOben] = useState<Oben>()
  const [tag, setTag] = useState(datumKey())
  const [meldung, setMeldung] = useState<ToastDaten & { n: number }>()
  const einst = useLiveQuery(ladeEinstellungen)
  const anzahlEintraege = useLiveQuery(() => db.eintraege.count(), [])
  const online = useOnline()
  const update = useSyncExternalStore(updateAbo, updateStand)
  const scrollPos = useRef<Record<string, number>>({})
  const gestartet = useRef(false)

  // Zurück: erst Unterseite/Erfassen schließen, dann zurück zu „Heute“
  useEbene(tab !== 'heute', () => setTab('heute'))
  useEbene(!!oben, () => setOben(undefined))

  // Startseite und Rückkehr aus der Claude-App
  useEffect(() => {
    if (!einst || gestartet.current) return
    gestartet.current = true
    Promise.all([claudeWartet(), entwurfFrisch()]).then(([wartet, frisch]) => {
      if (wartet || frisch) setOben({ screen: 'erfassen' })
      else if (einst.startseite === 'erfassen') setOben({ screen: 'erfassen' })
      else if (einst.startseite === 'statistik') setTab('statistik')
    })
  }, [einst])

  // Darstellung: Hell/Dunkel, Akzent, Schrift, Animationen
  useEffect(() => {
    if (!einst) return
    const el = document.documentElement
    if (einst.design === 'hell' || einst.design === 'dunkel') el.dataset.theme = einst.design
    else delete el.dataset.theme
    el.dataset.akzent = einst.akzent
    el.dataset.schrift = einst.schrift
    el.dataset.animationen = einst.animationen ? 'an' : 'aus'
    const dunkel = einst.design === 'dunkel' || (einst.design !== 'hell' && matchMedia('(prefers-color-scheme: dark)').matches)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dunkel ? '#0b0720' : '#f3f0fb')
  }, [einst])

  // Kurze Meldungen (mit optionalem „Rückgängig“)
  useEffect(() => {
    let t: number | undefined
    let n = 0
    const zeigen = (e: Event) => {
      const d = (e as CustomEvent<ToastDaten>).detail
      setMeldung({ ...d, n: ++n })
      clearTimeout(t)
      t = window.setTimeout(() => setMeldung(undefined), d.dauer ?? 2600)
    }
    window.addEventListener('snapkcal-toast', zeigen)
    return () => window.removeEventListener('snapkcal-toast', zeigen)
  }, [])

  // Profil-Link (#profil=…) übernehmen
  useEffect(() => {
    profilAusLink().then((ok) => ok && toast('Profil übernommen – Ziele sind berechnet'))
  }, [])

  // Neuer Tag, während die App offen war: stand „heute“ offen → auf den neuen Tag springen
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

  // Scrollposition pro Tab merken
  const aktuell = oben ? oben.screen : tab
  const vorher = useRef(aktuell)
  useLayoutEffect(() => {
    if (vorher.current === aktuell) return
    vorher.current = aktuell
    window.scrollTo(0, oben ? 0 : scrollPos.current[aktuell] ?? 0)
  }, [aktuell, oben])
  useEffect(() => {
    const merken = () => { scrollPos.current[vorher.current] = window.scrollY }
    window.addEventListener('scroll', merken, { passive: true })
    return () => window.removeEventListener('scroll', merken)
  }, [])

  const geh = (a: Ansicht) => {
    if (istTab(a)) {
      setOben(undefined)
      setTab(a.screen)
    } else setOben(a)
  }

  const tabTippen = (t: Tab) => {
    if (!oben && tab === t) {
      // aktiver Tab: nach oben scrollen bzw. zur Übersicht (auf „Heute“ zusätzlich zum heutigen Tag)
      window.scrollTo({ top: 0, behavior: 'smooth' })
      window.dispatchEvent(new CustomEvent('snapkcal-tab-erneut', { detail: t }))
      if (t === 'heute') setTag(datumKey())
      return
    }
    scrollPos.current[aktuell] = window.scrollY
    setOben(undefined)
    setTab(t)
  }

  // Verlauf, Ziele, Mehr: wischen wechselt zum Nachbar-Tab (auf „Heute“ gehört das Wischen den Tagen)
  const i = TAB_REIHE.indexOf(tab)
  const tabWisch = useSeitenWischen<HTMLDivElement>({
    aus: !!oben || tab === 'heute',
    kann: (r) => i + r >= 1 && i + r < TAB_REIHE.length,
    wechsel: (r) => setTab(TAB_REIHE[i + r]),
  })

  const zeigeEinfuehrung = einst && !einst.einfuehrung_fertig && anzahlEintraege === 0

  const tabKnopf = (t: (typeof TABS)[number]) => (
    <button key={t.screen} className={!oben && tab === t.screen ? 'aktiv' : ''} aria-current={!oben && tab === t.screen ? 'page' : undefined}
      onClick={() => tabTippen(t.screen)}>
      <Icon name={t.icon} />
      {t.titel}
    </button>
  )

  return (
    <div className="app">
      {!online && <div className="offline-pille" role="status"><Icon name="wolke" size={14} /> Offline</div>}
      {update && (
        <div className="update-leiste" role="status">
          <span>Neue Version verfügbar</span>
          <button onClick={updateLaden}>Jetzt laden</button>
        </div>
      )}
      <div ref={tabWisch}>
        <main key={aktuell} className="einblenden">
          {!oben && tab === 'heute' && <Heute tag={tag} setTag={setTag} geh={geh} />}
          {!oben && tab === 'statistik' && (
            <Statistik oeffneTag={(d) => { setTag(d); setTab('heute') }} />
          )}
          {!oben && tab === 'ziele' && <Ziele />}
          {!oben && tab === 'einstellungen' && <EinstellungenScreen />}
          {oben?.screen === 'erfassen' && (
            <Erfassen typStart={oben.typ} tag={oben.tag ?? tag} fertig={() => { setOben(undefined); setTab('heute') }} />
          )}
          {oben?.screen === 'trinken' && <Trinken tag={tag} geh={geh} />}
          {oben?.screen === 'bearbeiten' && <Pruefen eintragId={oben.id} fertig={() => setOben(undefined)} />}
        </main>
      </div>
      <nav className="leiste" aria-label="Navigation">
        {tabKnopf(TABS[0])}
        {tabKnopf(TABS[1])}
        <div className="mitte">
          <button className={oben?.screen === 'erfassen' ? 'kamera aktiv' : 'kamera'} aria-label="Essen erfassen" onClick={() => setOben({ screen: 'erfassen' })}>
            <Icon name="essen" size={26} />
          </button>
          <button className={oben?.screen === 'trinken' ? 'trinken aktiv' : 'trinken'} aria-label="Getränk eintragen" onClick={() => setOben({ screen: 'trinken' })}>
            <Icon name="glas" size={26} />
          </button>
        </div>
        {tabKnopf(TABS[2])}
        {tabKnopf(TABS[3])}
      </nav>
      {meldung && (
        <div className="toast" role="status" key={meldung.n}>
          <span>{meldung.text}</span>
          {meldung.aktion && (
            <button className="toast-aktion" onClick={async () => { const a = meldung.aktion!; setMeldung(undefined); await a.los() }}>
              {meldung.aktion.label}
            </button>
          )}
        </div>
      )}
      {zeigeEinfuehrung && <Einfuehrung geh={geh} />}
      <DialogHost />
    </div>
  )
}
