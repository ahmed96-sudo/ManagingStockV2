import { useCallback, useEffect, useEffectEvent, useState } from 'react'
import { ApiError } from '@/lib/types'

export interface AsyncState<T> { data: T | undefined; error: ApiError | Error | null; loading: boolean; reload: () => void }

/** Loads on mount and whenever `deps` change; keeps the previous data while refetching. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []): AsyncState<T> {
  const [s, setS] = useState<{ data: T | undefined; error: Error | null; loading: boolean }>({ data: undefined, error: null, loading: true })
  const [tick, setTick] = useState(0)
  const run = useEffectEvent(fn)
  useEffect(() => {
    let live = true
    run().then(
      (data) => { if (live) setS({ data, error: null, loading: false }) },
      (error: Error) => { if (live) setS((p) => ({ data: p.data, error, loading: false })) },
    )
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, ...deps])
  const reload = useCallback(() => setTick((n) => n + 1), [])
  return { ...s, reload }
}

export function useDebounced<T>(value: T, ms = 250): T {
  const [v, setV] = useState(value)
  useEffect(() => { const id = setTimeout(() => setV(value), ms); return () => clearTimeout(id) }, [value, ms])
  return v
}
