import type { ChatMessage, ChatSession, ActionResult } from '@/types'
import { StorageService } from '@/services/storage'
import { generateId } from '@/utils/format'

export class Memory {
  private activeSession: ChatSession | null = null

  async initialize(): Promise<void> {
    const sessionId = await StorageService.getActiveSessionId()
    if (sessionId) {
      const sessions = await StorageService.getSessions()
      this.activeSession = sessions.find((s) => s.id === sessionId) || null
    }
    if (!this.activeSession) {
      this.activeSession = this.createSession()
    }
  }

  createSession(): ChatSession {
    const session: ChatSession = {
      id: generateId(),
      title: 'New Session',
      messages: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }
    return session
  }

  async switchSession(sessionId: string): Promise<void> {
    const sessions = await StorageService.getSessions()
    this.activeSession = sessions.find((s) => s.id === sessionId) || null
    if (this.activeSession) {
      await StorageService.setActiveSessionId(sessionId)
    }
  }

  async newSession(): Promise<ChatSession> {
    if (this.activeSession && this.activeSession.messages.length > 0) {
      await StorageService.saveSession(this.activeSession)
    }
    this.activeSession = this.createSession()
    await StorageService.setActiveSessionId(this.activeSession.id)
    return this.activeSession
  }

  getActiveSession(): ChatSession | null {
    return this.activeSession
  }

  async addMessage(message: Omit<ChatMessage, 'id' | 'timestamp'>): Promise<ChatMessage> {
    const msg: ChatMessage = {
      ...message,
      id: generateId(),
      timestamp: Date.now(),
    }

    if (this.activeSession) {
      this.activeSession.messages.push(msg)
      this.activeSession.updatedAt = Date.now()

      if (this.activeSession.messages.length === 1) {
        this.activeSession.title = message.content.slice(0, 80) + (message.content.length > 80 ? '...' : '')
      }

      await StorageService.saveSession(this.activeSession)
    }

    return msg
  }

  async addActionResult(actionResult: ActionResult, messageId: string): Promise<void> {
    if (this.activeSession) {
      const msg = this.activeSession.messages.find((m) => m.id === messageId)
      if (msg) {
        if (!msg.results) msg.results = []
        msg.results.push(actionResult)
        this.activeSession.updatedAt = Date.now()
        await StorageService.saveSession(this.activeSession)
      }
    }
  }

  getHistory(limit = 50): ChatMessage[] {
    if (!this.activeSession) return []
    return this.activeSession.messages.slice(-limit)
  }

  async getAllSessions(): Promise<ChatSession[]> {
    return StorageService.getSessions()
  }

  async deleteSession(sessionId: string): Promise<void> {
    await StorageService.deleteSession(sessionId)
    if (this.activeSession?.id === sessionId) {
      this.activeSession = this.createSession()
      await StorageService.setActiveSessionId(this.activeSession.id)
    }
  }

  async clear(): Promise<void> {
    if (this.activeSession) {
      this.activeSession.messages = []
      this.activeSession.updatedAt = Date.now()
      await StorageService.saveSession(this.activeSession)
    }
  }
}
