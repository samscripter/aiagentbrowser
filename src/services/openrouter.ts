import { CacheService } from './cache'
import { StorageService } from './storage'
import type { ActionPlan, ChatMessage, StreamChunk } from '@/types'

const BASE_URL = 'https://openrouter.ai/api/v1'

function buildSystemPrompt(context: string): string {
  return `You are an AI browser agent that controls the user's current browser tab. You see the page content below.

CURRENT PAGE:
${context}

You have these actions available: click, type, select, hover, scroll, wait, read, extract, navigate, press_key.

The user is ALREADY on this page. Never ask for a URL. Use the page info above.

Respond with ONLY JSON in this format:
{
  "reasoning": "I plan to...",
  "actions": [
    { "type": "click", "selector": "CSS_SELECTOR", "description": "what this does" },
    { "type": "type", "selector": "CSS_SELECTOR", "text": "value to type", "description": "type into field" }
  ]
}

If the request is just a question or chat, respond with:
{
  "text": "your answer here"
}

Use precise CSS selectors. For inputs, use id (#id), name ([name="x"]), or placeholder ([placeholder="x"]).
For buttons/links, use text content combined with tag/class selectors.
Break complex tasks into individual small actions.
Do NOT explain what you're doing outside of the JSON.`
}

export async function fetchModels(): Promise<{ id: string; name: string }[]> {
  const cached = CacheService.get<{ id: string; name: string }[]>('models')
  if (cached) return cached

  try {
    const response = await fetch(`${BASE_URL}/models`, { signal: AbortSignal.timeout(10000) })
    if (!response.ok) return []
    const data = await response.json()
    const models = (data.data || []).map((m: { id: string; name?: string }) => ({
      id: m.id,
      name: m.name || m.id,
    }))
    CacheService.set('models', models)
    return models
  } catch {
    return []
  }
}

function buildError(status: number, body: string): string {
  try {
    const parsed = JSON.parse(body)
    if (parsed.error?.message) return parsed.error.message
  } catch {}
  const messages: Record<number, string> = {
    401: 'Invalid OpenRouter API key. Please check your API key in Settings.',
    402: 'OpenRouter account has insufficient credits. Please add credits to your account.',
    403: 'The selected model is not available or not allowed by your OpenRouter account.',
    429: 'Rate limit exceeded. Please wait a moment and try again.',
  }
  return messages[status] || `API error (${status}). Please try again.`
}

async function fetchWithRetry(url: string, options: RequestInit, retries = 3): Promise<Response> {
  for (let attempt = 0; attempt < retries; attempt++) {
    const response = await fetch(url, options)
    if (response.status !== 429 || attempt === retries - 1) return response
    const delay = Math.min(1000 * Math.pow(2, attempt) + Math.random() * 1000, 30000)
    await new Promise((r) => setTimeout(r, delay))
  }
  throw new Error('Max retries exceeded')
}

export async function* streamChat(
  messages: ChatMessage[],
  context: string,
  signal?: AbortSignal
): AsyncGenerator<StreamChunk> {
  const settings = await StorageService.getSettings()

  if (!settings.apiKey) {
    yield { content: '', done: true, error: 'API key not configured. Please add your OpenRouter API key in Settings.' }
    return
  }

  const allMessages: { role: string; content: string }[] = [
    { role: 'system', content: buildSystemPrompt(context) },
    ...messages.map((m) => ({ role: m.role, content: m.content })),
  ]

  const body = {
    model: settings.model,
    messages: allMessages,
    temperature: settings.temperature,
    max_tokens: settings.maxTokens,
    stream: settings.streamingEnabled,
  }

  try {
    const response = await fetchWithRetry(`${BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${settings.apiKey}`,
        'HTTP-Referer': 'https://github.com/anomalyco/opencode',
        'X-Title': 'AI Browser Agent',
      },
      body: JSON.stringify(body),
      signal,
    })

    if (!response.ok) {
      const text = await response.text()
      yield { content: '', done: true, error: buildError(response.status, text) }
      return
    }

    if (settings.streamingEnabled && response.body) {
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          const trimmed = line.trim()
          if (!trimmed || !trimmed.startsWith('data: ')) continue
          const jsonStr = trimmed.slice(6)
          if (jsonStr === '[DONE]') {
            yield { content: '', done: true }
            return
          }
          try {
            const parsed = JSON.parse(jsonStr)
            const content = parsed.choices?.[0]?.delta?.content || ''
            if (content) yield { content, done: false }
          } catch {}
        }
      }
      yield { content: '', done: true }
    } else {
      const data = await response.json()
      const content = data.choices?.[0]?.message?.content || ''
      yield { content, done: true }
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      yield { content: '', done: true }
      return
    }
    yield { content: '', done: true, error: err instanceof Error ? err.message : 'Unknown error' }
  }
}

export async function chatComplete(
  messages: ChatMessage[],
  context: string,
  signal?: AbortSignal
): Promise<string> {
  const settings = await StorageService.getSettings()

  if (!settings.apiKey) {
    throw new Error('API key not configured')
  }

  const allMessages = [
    { role: 'system', content: buildSystemPrompt(context) },
    ...messages.map((m) => ({ role: m.role, content: m.content })),
  ]

  const response = await fetchWithRetry(`${BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${settings.apiKey}`,
      'HTTP-Referer': 'https://github.com/anomalyco/opencode',
      'X-Title': 'AI Browser Agent',
    },
    body: JSON.stringify({
      model: settings.model,
      messages: allMessages,
      temperature: settings.temperature,
      max_tokens: settings.maxTokens,
      stream: false,
    }),
    signal,
  })

  if (!response.ok) {
    const text = await response.text()
    throw new Error(buildError(response.status, text))
  }

  const data = await response.json()
  return data.choices?.[0]?.message?.content || ''
}
