export interface PageContext {
  url: string
  title: string
  domSnapshot: SimplifiedDOM
}

export interface SimplifiedDOM {
  elements: ElementInfo[]
  text: string
}

export interface ElementInfo {
  tag: string
  id?: string
  className?: string
  text?: string
  attributes: Record<string, string>
  rect: { x: number; y: number; width: number; height: number }
  isVisible: boolean
  isInteractive: boolean
  children: ElementInfo[]
}

export type ActionType =
  | 'click'
  | 'type'
  | 'select'
  | 'hover'
  | 'scroll'
  | 'wait'
  | 'upload'
  | 'read'
  | 'screenshot'
  | 'extract'
  | 'open_tab'
  | 'close_tab'
  | 'navigate'
  | 'press_key'

export interface Action {
  type: ActionType
  selector?: string
  text?: string
  value?: string
  url?: string
  key?: string
  timeout?: number
  description?: string
}

export interface ActionPlan {
  actions: Action[]
  reasoning?: string
}

export type ActionStatus = 'pending' | 'running' | 'success' | 'failed'

export interface ActionResult {
  action: Action
  status: ActionStatus
  data?: unknown
  error?: string
  screenshot?: string
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: number
  actions?: ActionPlan
  results?: ActionResult[]
}

export interface ChatSession {
  id: string
  title: string
  messages: ChatMessage[]
  createdAt: number
  updatedAt: number
}

export interface StreamChunk {
  content: string
  done: boolean
  error?: string
}

export interface AgentState {
  isRunning: boolean
  currentPlan: ActionPlan | null
  currentActionIndex: number
  results: ActionResult[]
  error: string | null
}

export type ThemeMode = 'light' | 'dark' | 'system'

export interface AppSettings {
  apiKey: string
  model: string
  temperature: number
  maxTokens: number
  streamingEnabled: boolean
  theme: ThemeMode
  autoConfirm: boolean
}
