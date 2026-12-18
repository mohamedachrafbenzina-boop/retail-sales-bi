import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from './api'

// Loads `path` from the API. Pass null to skip. Returns { data, loading, error, reload }.
// A new request cancels the previous one, so fast filter changes never show stale data.
export function useApiData(path) {
  const [state, setState] = useState({ data: null, loading: path !== null, error: null })
  const [version, setVersion] = useState(0)
  const [lastKey, setLastKey] = useState(null)

  const key = `${path}#${version}`
  if (key !== lastKey) {
    setLastKey(key)
    if (path !== null) setState((previous) => ({ ...previous, loading: true, error: null }))
  }

  useEffect(() => {
    if (path === null) return undefined
    const controller = new AbortController()
    apiFetch(path, { signal: controller.signal })
      .then((data) => setState({ data, loading: false, error: null }))
      .catch((error) => {
        if (error.name !== 'AbortError') setState({ data: null, loading: false, error })
      })
    return () => controller.abort()
  }, [path, version])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  return { ...state, reload }
}
