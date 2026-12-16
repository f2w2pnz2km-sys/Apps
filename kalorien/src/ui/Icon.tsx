// Schlichte Linien-Icons (24×24, Strich 2), selbst gezeichnet
const PFADE: Record<string, string> = {
  heute: 'M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5',
  woche: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  ziele: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-4a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0-4a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z',
  mehr: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.5 7.5 0 0 0-2-1.2L14.5 3h-5l-.4 2.6a7.5 7.5 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.5 7.5 0 0 0 2 1.2l.4 2.6h5l.4-2.6a7.5 7.5 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z',
  kamera: 'M4 8h3l2-3h6l2 3h3v11H4V8Zm8 9a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  plus: 'M12 5v14M5 12h14',
  links: 'M15 5l-7 7 7 7',
  rechts: 'M9 5l7 7-7 7',
  essen: 'M6 3v6a2 2 0 0 0 4 0V3M8 3v18M17 21V3c-2 0-3.5 2.5-3.5 7v3H17',
  glas: 'M6 3h12l-1.6 16.2a2 2 0 0 1-2 1.8H9.6a2 2 0 0 1-2-1.8L6 3Zm.6 6h10.8',
  wasser: 'M12 3.5s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11Z',
  barcode: 'M4 5v14M7 5v14M11 5v14M14 5v14M17 5v14M20 5v14',
  bild: 'M4 5h16v14H4V5Zm0 11 5-5 4 4 2-2 5 5M15.5 9.5a1 1 0 1 0 0-.01',
  stift: 'M4 20h4L19 9l-4-4L4 16v4Z',
  funken: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6',
  waage: 'M5 20h14l-1.5-12h-11L5 20Zm7-12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  flamme: 'M12 21c4 0 6.5-2.6 6.5-6.2 0-3.9-3.2-6.3-4.3-10.3-2.4 1.6-3.6 4-3.4 6.4-1-.6-1.8-1.7-2-3C7 9.6 5.5 12 5.5 14.8 5.5 18.4 8 21 12 21Z',
  check: 'M5 12.5 10 17.5 19 7',
  x: 'M6 6l12 12M18 6 6 18',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-10v6m0-9.5v.5',
  download: 'M12 4v11m-5-5 5 5 5-5M5 20h14',
  upload: 'M12 20V9m-5 5 5-5 5 5M5 4h14',
  wolke: 'M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 9.1 4.5 4.5 0 0 0 7 18ZM4 4l16 16',
  suche: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 4.5 4.5',
  kalender: 'M4 6h16v14H4V6Zm0 4h16M8 3v4M16 3v4',
  kopieren: 'M9 9h11v11H9V9ZM5 15H4V4h11v1',
  pfeil_hoch: 'M12 19V5m-6 6 6-6 6 6',
  uhr: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13v4l3 2',
  herz: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z',
  sonne: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0-15v2m0 16v2M4.2 4.2l1.4 1.4m12.8 12.8 1.4 1.4M2 12h2m16 0h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  palette: 'M12 21a9 9 0 1 1 9-9c0 2.5-2 3-3.5 3H16a2 2 0 0 0-1.4 3.4c.6.7.2 2.6-2.6 2.6ZM7.5 11.5h.01M10 7.5h.01M15 7.5h.01',
  text: 'M5 6V4h14v2M12 4v16m-3 0h6',
  glocke: 'M6 16V11a6 6 0 1 1 12 0v5l2 2H4l2-2Zm4 4h4',
  buch: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4Zm0 13a3 3 0 0 1 3-3h11',
  stern: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5Z',
  hilfe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-2.5-11.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6m0 3v.01',
  daten: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3Zm0 0v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
  schild: 'M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6l-8-3Z',
  teilen: 'M12 3v12m-4-8 4-4 4 4M5 13v7h14v-7',
  einfuegen: 'M9 4h6v3H9V4ZM7 5H5v16h14V5h-2m-9 9 3 3 5-6',
  zurueckdrehen: 'M4 10a8 8 0 1 1 2.3 7.6M4 4v6h6',
  menue: 'M5 12h.01M12 12h.01M19 12h.01',
  griff: 'M8 6h.01M16 6h.01M8 12h.01M16 12h.01M8 18h.01M16 18h.01',
  muell: 'M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
}

export default function Icon({ name, size = 22, className }: { name: keyof typeof PFADE | string; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d={PFADE[name] ?? ''} />
    </svg>
  )
}
