import { vi } from 'vitest'

/** Stands in for the browser's `localStorage`. Set `full` to make it refuse to save. */
export function fakeStorage() {
  const store = { saved: {} as Record<string, string>, full: false }
  vi.stubGlobal('localStorage', {
    get length() { return Object.keys(store.saved).length },
    key: (i: number) => Object.keys(store.saved)[i] ?? null,
    getItem: (k: string) => store.saved[k] ?? null,
    setItem: (k: string, v: string) => {
      if (store.full) throw new Error('QuotaExceededError')
      store.saved[k] = v
    },
    removeItem: (k: string) => { delete store.saved[k] },
  })
  return store
}
