/** Zahl lesen, die deutsches Komma versteht (iPhone-Tastatur: „75,5“) */
export function zahlLesen(s: string): number {
  const n = Number(s.replace(/\s/g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : NaN
}
