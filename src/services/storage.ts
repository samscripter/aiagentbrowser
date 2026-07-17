import type { AppSettings, ChatSession, PageContext } from '@/types'
import { DEFAULT_SETTINGS } from '@/types/settings'

const STORAGE_KEYS = {
  SETTINGS: 'ai-agent-settings',
  SESSIONS: 'ai-agent-sessions',
  ACTIVE_SESSION: 'ai-agent-active-session',
  PAGE_CONTEXT: 'ai-agent-page-context',
} as const

export class StorageService {
  static async getSettings(): Promise<AppSettings> {
    const result = await chrome.storage.local.get(STORAGE_KEYS.SETTINGS)
    return { ...DEFAULT_SETTINGS, ...result[STORAGE_KEYS.SETTINGS] }
  }

  static async saveSettings(settings: Partial<AppSettings>): Promise<void> {
    const current = await this.getSettings()
    const updated = { ...current, ...settings }
    await chrome.storage.local.set({ [STORAGE_KEYS.SETTINGS]: updated })
  }

  static async getSessions(): Promise<ChatSession[]> {
    const result = await chrome.storage.local.get(STORAGE_KEYS.SESSIONS)
    return result[STORAGE_KEYS.SESSIONS] || []
  }

  static async saveSession(session: ChatSession): Promise<void> {
    const sessions = await this.getSessions()
    const index = sessions.findIndex((s) => s.id === session.id)
    if (index >= 0) {
      sessions[index] = session
    } else {
      sessions.unshift(session)
    }
    await chrome.storage.local.set({ [STORAGE_KEYS.SESSIONS]: sessions })
  }

  static async deleteSession(id: string): Promise<void> {
    const sessions = await this.getSessions()
    const filtered = sessions.filter((s) => s.id !== id)
    await chrome.storage.local.set({ [STORAGE_KEYS.SESSIONS]: filtered })
  }

  static async getActiveSessionId(): Promise<string | null> {
    const result = await chrome.storage.local.get(STORAGE_KEYS.ACTIVE_SESSION)
    return result[STORAGE_KEYS.ACTIVE_SESSION] || null
  }

  static async setActiveSessionId(id: string | null): Promise<void> {
    await chrome.storage.local.set({ [STORAGE_KEYS.ACTIVE_SESSION]: id })
  }

  static async getPageContext(): Promise<PageContext | null> {
    const result = await chrome.storage.session.get(STORAGE_KEYS.PAGE_CONTEXT)
    return result[STORAGE_KEYS.PAGE_CONTEXT] || null
  }

  static async setPageContext(context: PageContext): Promise<void> {
    await chrome.storage.session.set({ [STORAGE_KEYS.PAGE_CONTEXT]: context })
  }
}
