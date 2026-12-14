import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import Icon from '../ui/Icon'

export function useBlobUrl(blob?: Blob) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!blob) return setUrl(undefined)
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  return url
}

export default function FotoBild({ fotoId, className }: { fotoId?: number; className?: string }) {
  const foto = useLiveQuery(() => (fotoId ? db.fotos.get(fotoId) : undefined), [fotoId])
  const url = useBlobUrl(foto?.blob)
  if (!url) return <div className={`foto-leer ${className ?? ''}`}><Icon name="flamme" size={20} /></div>
  return <img className={className} src={url} alt="" />
}
