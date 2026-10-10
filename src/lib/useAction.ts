import { useCallback, useState } from 'react'
import { ApiError } from '@/lib/types'
import { useToast } from '@/components/ui/Toast'

/** Runs a mutation: tracks busy state, toasts errors, exposes per-field validation issues from 400 responses. */
export function useAction() {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const run = useCallback(async <T,>(fn: () => Promise<T>, success?: string): Promise<{ ok: true; data: T } | { ok: false }> => {
    setBusy(true); setErrors({})
    try {
      const data = await fn()
      if (success) toast.ok(success)
      return { ok: true, data }
    } catch (e) {
      if (e instanceof ApiError && e.issues?.length) {
        setErrors(Object.fromEntries(e.issues.map((i) => [String(i.path[0] ?? ''), i.message])))
        toast.error(e.message)
      } else toast.error(e instanceof Error ? e.message : String(e))
      return { ok: false }
    } finally { setBusy(false) }
  }, [toast])
  return { busy, errors, run, clearErrors: () => setErrors({}) }
}
