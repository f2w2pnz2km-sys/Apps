import { useBlobUrl } from '../ui/blobUrl'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import Icon from '../ui/Icon'


export default function FotoBild({ fotoId, className }: { fotoId?: number; className?: string }) {
  const foto = useLiveQuery(() => (fotoId ? db.fotos.get(fotoId) : undefined), [fotoId])
  const url = useBlobUrl(foto?.blob)
  if (!url) return <div className={`foto-leer ${className ?? ''}`}><Icon name="flamme" size={20} /></div>
  return <img className={className} src={url} alt="" />
}
