import { useEffect, useState } from 'react'
import { ImageOff } from 'lucide-react'
import { fileUrl, isInline } from '@/lib/api/files'
import { cx } from './primitives'

/** Protected files need the session cookie, so real-API images are fetched with credentials and shown via a blob URL. */
export function AuthImage({ path, alt, className }: { path: string | null | undefined; alt: string; className?: string }) {
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    if (!path || isInline(path)) return
    let url: string | null = null, live = true
    fetch(fileUrl(path), { credentials: 'include' })
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
      .then((b) => { if (live) { url = URL.createObjectURL(b); setSrc(url) } })
      .catch(() => { if (live) setSrc(null) })
    return () => { live = false; if (url) URL.revokeObjectURL(url) }
  }, [path])
  const shown = path && isInline(path) ? path : src
  if (!shown) return <div className={cx('grid place-items-center bg-surface-2 text-muted', className)} aria-hidden><ImageOff className="size-1/2" /></div>
  return <img src={shown} alt={alt} className={cx('object-cover', className)} />
}
