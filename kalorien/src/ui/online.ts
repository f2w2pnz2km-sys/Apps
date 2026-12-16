import { useSyncExternalStore } from 'react'

const abo = (f: () => void) => {
  window.addEventListener('online', f)
  window.addEventListener('offline', f)
  return () => {
    window.removeEventListener('online', f)
    window.removeEventListener('offline', f)
  }
}

/** Ist das Gerät online? (Online-Suche, Barcode, Modell-Download und Claude brauchen Internet) */
export const useOnline = () => useSyncExternalStore(abo, () => navigator.onLine, () => true)
