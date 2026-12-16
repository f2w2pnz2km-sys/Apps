import type { FotoTreffer } from '../../erkennung/fotoKern'

/** Sicherheit in Worten (Liste „Erkannt“) */
export function sicherheitWort(t: Pick<FotoTreffer, 'p' | 'sicher'>): 'sicher' | 'wahrscheinlich' | 'unsicher' {
  if (t.sicher && t.p >= 0.6) return 'sicher'
  if (t.sicher) return 'wahrscheinlich'
  return 'unsicher'
}
