interface CacheEntry<T> {
  data: T
  expiresAt: number
}

export class CacheService {
  private static store = new Map<string, CacheEntry<unknown>>()

  static get<T>(key: string): T | null {
    const entry = this.store.get(key)
    if (!entry) return null
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key)
      return null
    }
    return entry.data as T
  }

  static set<T>(key: string, data: T, ttlMs: number = 24 * 60 * 60 * 1000): void {
    this.store.set(key, { data, expiresAt: Date.now() + ttlMs })
  }

  static clear(): void {
    this.store.clear()
  }
}
