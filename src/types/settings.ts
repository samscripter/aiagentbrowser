import type { AppSettings, ThemeMode } from './index'

export const DEFAULT_SETTINGS: AppSettings = {
  apiKey: '',
  model: 'openai/gpt-4o-mini',
  temperature: 0.3,
  maxTokens: 4096,
  streamingEnabled: true,
  theme: 'system',
  autoConfirm: false,
}

export type { AppSettings, ThemeMode }
