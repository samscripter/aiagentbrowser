import { create } from 'zustand'
import type { ChatMessage, ActionPlan, ActionResult, AppSettings } from '@/types'

interface AppStore {
  messages: ChatMessage[]
  isStreaming: boolean
  isExecuting: boolean
  currentPlan: ActionPlan | null
  actionResults: ActionResult[]
  settings: AppSettings | null
  settingsOpen: boolean
  sidebarOpen: boolean

  setMessages: (messages: ChatMessage[]) => void
  addMessage: (message: ChatMessage) => void
  updateLastMessage: (updater: (msg: ChatMessage) => ChatMessage) => void
  setIsStreaming: (v: boolean) => void
  setIsExecuting: (v: boolean) => void
  setCurrentPlan: (plan: ActionPlan | null) => void
  addActionResult: (result: ActionResult) => void
  setSettings: (settings: AppSettings) => void
  setSettingsOpen: (open: boolean) => void
  setSidebarOpen: (open: boolean) => void
  reset: () => void
}

export const useAppStore = create<AppStore>((set) => ({
  messages: [],
  isStreaming: false,
  isExecuting: false,
  currentPlan: null,
  actionResults: [],
  settings: null,
  settingsOpen: false,
  sidebarOpen: false,

  setMessages: (messages) => set({ messages }),
  addMessage: (message) => set((s) => ({ messages: [...s.messages, message] })),
  updateLastMessage: (updater) =>
    set((s) => {
      const msgs = [...s.messages]
      const idx = msgs.length - 1
      if (idx >= 0) msgs[idx] = updater(msgs[idx])
      return { messages: msgs }
    }),
  setIsStreaming: (isStreaming) => set({ isStreaming }),
  setIsExecuting: (isExecuting) => set({ isExecuting }),
  setCurrentPlan: (currentPlan) => set({ currentPlan }),
  addActionResult: (result) => set((s) => ({ actionResults: [...s.actionResults, result] })),
  setSettings: (settings) => set({ settings }),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  reset: () =>
    set({
      messages: [],
      isStreaming: false,
      isExecuting: false,
      currentPlan: null,
      actionResults: [],
    }),
}))
