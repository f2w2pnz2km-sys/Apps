import type { Akzent } from '../../db'

export const AKZENTE: { id: Akzent; name: string; farbe: string }[] = [
  { id: 'aurora', name: 'Aurora', farbe: 'linear-gradient(135deg, #8b5cf6, #0ea5e9)' },
  { id: 'lila', name: 'Lila', farbe: 'linear-gradient(135deg, #8b5cf6, #6d28d9)' },
  { id: 'tuerkis', name: 'Türkis', farbe: 'linear-gradient(135deg, #06b6d4, #0e7490)' },
  { id: 'pink', name: 'Pink', farbe: 'linear-gradient(135deg, #ec4899, #be185d)' },
  { id: 'gruen', name: 'Grün', farbe: 'linear-gradient(135deg, #10b981, #047857)' },
  { id: 'orange', name: 'Orange', farbe: 'linear-gradient(135deg, #f97316, #c2410c)' },
]
export const akzentName = (a: Akzent) => AKZENTE.find((x) => x.id === a)?.name ?? a
