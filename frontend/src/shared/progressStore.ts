type ProgressValue = unknown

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
}

export function updateProgress<T>(key: string, updater: (current: T) => T, fallback: T): T {
  const next = updater(getProgress<T>(key, fallback))
  setProgress(key, next)
  return next
}
