import { useEffect, useRef } from 'react'

/**
 * Calls `fn` every `intervalMs` while the tab is visible, and once immediately
 * when the tab becomes visible again after being hidden.
 */
export function usePolling(fn: () => void, intervalMs = 60_000) {
  const fnRef = useRef(fn)
  useEffect(() => {
    fnRef.current = fn
  }, [fn])

  useEffect(() => {
    let id: ReturnType<typeof setInterval> | undefined
    const start = () => {
      stop()
      id = setInterval(() => fnRef.current(), intervalMs)
    }
    const stop = () => {
      if (id) clearInterval(id)
      id = undefined
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        fnRef.current()
        start()
      } else {
        stop()
      }
    }
    if (document.visibilityState === 'visible') start()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      stop()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [intervalMs])
}
