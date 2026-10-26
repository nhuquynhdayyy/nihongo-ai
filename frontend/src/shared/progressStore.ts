import { useCallback, useSyncExternalStore } from 'react'

type ProgressValue = unknown
const listeners = new Map<string, Set<() => void>>()
const snapshotCache = new Map<string, unknown>()

function storageKey(key: string) {
  let userId = 'anonymous'
  try {
    const profile = JSON.parse(localStorage.getItem('user_profile') || 'null')
    userId = String(profile?.id ?? profile?.user_id ?? 'anonymous')
  } catch { /* use anonymous scope for malformed profile data */ }
  return `nihongo:progress:${userId}:${key}`
}

export function getProgress<T = ProgressValue>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(storageKey(key))
    return value === null ? fallback : JSON.parse(value) as T
  } catch { return fallback }
}

export function setProgress<T>(key: string, value: T): void {
  try { localStorage.setItem(storageKey(key), JSON.stringify(value)) } catch { /* storage may be unavailable */ }
  snapshotCache.set(storageKey(key), value)
  listeners.get(key)?.forEach((listener) => listener())
}

export function updateProgress<T>(key: string, updater: (current: T) => T, fallback: T): T {
  const next = updater(getProgress<T>(key, fallback))
  setProgress(key, next)
  return next
}

const emptyIds: string[] = []

export function useLearnedWords(level: string, groupId: string, total = 0, kind = 'vocab') {
  const key = `${level.toLowerCase()}:${kind}:${groupId}:learned`
  const subscribe = useCallback((listener: () => void) => {
    const current = listeners.get(key) ?? new Set<() => void>()
    current.add(listener)
    listeners.set(key, current)
    return () => { current.delete(listener); if (!current.size) listeners.delete(key) }
  }, [key])
  const getLearnedSnapshot = useCallback(() => {
    const cacheKey = storageKey(key)
    if (!snapshotCache.has(cacheKey)) snapshotCache.set(cacheKey, getProgress<string[]>(key, emptyIds))
    return snapshotCache.get(cacheKey) as string[]
  }, [key])
  const learnedIds = useSyncExternalStore(
    subscribe,
    getLearnedSnapshot,
    () => emptyIds,
  )
  const isLearned = useCallback((id: string) => learnedIds.includes(id), [learnedIds])
  const setMany = useCallback((ids: string[], value: boolean) => {
    const current = new Set(getProgress<string[]>(key, emptyIds))
    ids.forEach((id) => value ? current.add(id) : current.delete(id))
    setProgress(key, [...current])
  }, [key])
  const toggle = useCallback((id: string) => setMany([id], !getProgress<string[]>(key, emptyIds).includes(id)), [key, setMany])
  return { learnedIds, isLearned, toggle, setMany, count: learnedIds.length, total }
}
