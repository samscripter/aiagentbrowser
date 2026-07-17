import { useState, useCallback, useRef } from 'react'
import type { ChatMessage, Action, ActionPlan, ActionResult } from '@/types'
import { Memory } from '@/memory'
import { StorageService } from '@/services/storage'
import { generateId, parseJSON } from '@/utils/format'

const memory = new Memory()
const BASE_URL = 'https://openrouter.ai/api/v1'

const SYSTEM_PROMPT = `You are an AI browser agent. You see the user's current page below. Your job is to perform actions on that page.

Available actions: click, type, select, hover, scroll, wait, read, extract, navigate, press_key.

RULES:
- The user is ALREADY on the page. NEVER ask for a URL.
- Use EXACT CSS selectors from the page elements shown below.
- For form fields, use the most specific selector available: #id > [name="x"] > [placeholder="y"] > [aria-label="z"]
- NEVER use contains(), nth-child, or text-based pseudo-selectors
- If you see a LABEL next to an input, use [name="x"] or [placeholder="y"] or [aria-label="z"]
- Break complex tasks into individual small steps.
- Always respond with valid JSON only, no markdown, no text outside JSON.

For action plans use:
{
  "reasoning": "what I plan to do",
  "actions": [
    { "type": "click", "selector": "#email", "description": "click email" },
    { "type": "type", "selector": "[name='email']", "text": "user@test.com", "description": "type email" },
    { "type": "click", "selector": "[type='submit']", "description": "submit form" }
  ]
}

If just chatting, use:
{
  "text": "your answer"
}`

async function getPageContext(): Promise<string> {
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true })
    const tabId = tabs[0]?.id
    if (!tabId) return 'No active tab found. User needs to open a webpage.'

    try {
      const resp = await chrome.tabs.sendMessage(tabId, { type: 'FORMATTED_CONTEXT' })
      if (resp && typeof resp === 'string' && resp.length > 20) return resp
    } catch {}

    const result = await chrome.scripting.executeScript({
      target: { tabId },
      world: 'MAIN',
      func: () => {
        const lines: string[] = []
        lines.push(`URL: ${location.href}`)
        lines.push(`TITLE: ${document.title}`)
        lines.push('')

        const forms = document.querySelectorAll('form')
        if (forms.length > 0) {
          lines.push('=== FORMS ===')
          forms.forEach((form, fi) => {
            lines.push(`Form #${fi + 1}:`)
            form.querySelectorAll('input, select, textarea, button').forEach((el) => {
              const tag = el.tagName.toLowerCase()
              const parts = [tag]
              if (el.id) parts.push('#' + el.id)
              const a = el as HTMLElement
              for (const attr of ['name', 'type', 'placeholder', 'aria-label']) {
                const v = a.getAttribute(attr)
                if (v) parts.push(`[${attr}="${v.replace(/"/g, "'")}"]`)
              }
              let labelText = ''
              const id = el.id
              if (id) {
                const label = document.querySelector(`label[for="${id}"]`)
                if (label) labelText = (label.textContent || '').trim()
              }
              if (!labelText) {
                const pl = el.closest('label')
                if (pl) labelText = (pl.textContent || '').replace(el.textContent || '', '').trim()
              }
              if (!labelText) {
                const parent = el.parentElement
                if (parent) {
                  const prev = parent.previousElementSibling
                  if (prev && ['LABEL', 'SPAN', 'DIV', 'P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6'].includes(prev.tagName)) {
                    labelText = (prev.textContent || '').trim()
                  }
                }
              }
              const labelPart = labelText ? ` LABEL: "${labelText.slice(0, 80)}"` : ''
              const txt = (el.textContent || '').trim().slice(0, 60)
              const txtPart = txt ? ` TEXT: "${txt}"` : ''
              lines.push(`  <${parts.join('')}>${labelPart}${txtPart}`)
            })
          })
          lines.push('')
        }

        lines.push('=== ALL INTERACTIVE ELEMENTS ===')
        document.querySelectorAll('button, a, input, select, textarea, [role="button"], [role="link"], [role="textbox"], [role="combobox"]').forEach((el) => {
          const tag = el.tagName.toLowerCase()
          const parts = [tag]
          if (el.id) parts.push('#' + el.id)
          const a = el as HTMLElement
          for (const attr of ['name', 'type', 'placeholder', 'aria-label', 'href', 'role']) {
            const v = a.getAttribute(attr)
            if (v) parts.push(`[${attr}="${v.replace(/"/g, "'")}"]`)
          }
          const cls = Array.from(el.classList).filter(c => !c.startsWith('_')).join('.')
          if (cls) parts.push('.' + cls)
          const txt = (el.textContent || '').trim().slice(0, 80)
          const href = (a as HTMLAnchorElement).href || ''
          lines.push(`  <${parts.join('')}>${txt ? ` "${txt}"` : ''}${href ? ` -> ${href.slice(0, 100)}` : ''}`)
        })
        lines.push('')

        lines.push('=== VISIBLE TEXT ===')
        lines.push((document.body?.textContent || '').trim().slice(0, 2000))

        return lines.join('\n')
      },
    })
    return result[0]?.result || 'No page content available'
  } catch (err) {
    return `Error accessing page: ${err instanceof Error ? err.message : 'Unknown'}`
  }
}

async function callAI(messages: ChatMessage[], context: string, signal?: AbortSignal): Promise<string> {
  const settings = await StorageService.getSettings()
  if (!settings.apiKey) throw new Error('API key not configured. Add your OpenRouter API key in Settings.')

  const body = {
    model: settings.model,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT + '\n\nPAGE CONTEXT:\n' + context },
      ...messages.map((m) => ({ role: m.role, content: m.content })),
    ],
    temperature: settings.temperature,
    max_tokens: settings.maxTokens,
    stream: false,
  }

  const maxRetries = 3
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const res = await fetch(`${BASE_URL}/chat/completions`, {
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

    if (res.ok) {
      const data = await res.json()
      return data.choices?.[0]?.message?.content || ''
    }

    if (res.status === 429 && attempt < maxRetries - 1) {
      const delay = Math.min(1000 * Math.pow(2, attempt) + Math.random() * 1000, 15000)
      await new Promise((r) => setTimeout(r, delay))
      continue
    }

    const text = await res.text()
    const msg = res.status === 401 ? 'Invalid API key. Check your OpenRouter API key in Settings.' :
      res.status === 402 ? 'OpenRouter account has insufficient credits. Add credits at openrouter.ai.' :
      res.status === 403 ? 'Model not available or not allowed by your OpenRouter account.' :
      res.status === 429 ? `Rate limited by OpenRouter. Too many requests. Wait a moment and try again.` :
      `API error (${res.status})`
    throw new Error(msg)
  }

  throw new Error('Rate limited by OpenRouter after retries. Please wait a moment.')
}

async function executeActionOnPage(action: Action): Promise<ActionResult> {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true })
  const tabId = tabs[0]?.id
  if (!tabId) return { action, status: 'failed', error: 'No active tab' }

  if (action.type === 'navigate') {
    if (!action.url) return { action, status: 'failed', error: 'No URL provided' }
    await chrome.tabs.update(tabId, { url: action.url })
    return { action, status: 'success', data: { navigating: action.url } }
  }

  if (action.type === 'open_tab') {
    if (!action.url) return { action, status: 'failed', error: 'No URL provided' }
    await chrome.tabs.create({ url: action.url })
    return { action, status: 'success' }
  }

  if (action.type === 'close_tab') {
    await chrome.tabs.remove(tabId)
    return { action, status: 'success' }
  }

  try {
    const result = await chrome.scripting.executeScript({
      target: { tabId },
      world: 'MAIN',
      func: (a: Action) => {
        const qs = (s: string) => { try { return document.querySelector(s) } catch { return null } }
        const el = a.selector ? qs(a.selector) : null

        switch (a.type) {
          case 'click': {
            if (!el) return { action: a, status: 'failed' as const, error: `Element not found: ${a.selector}` }
            if (!(el instanceof HTMLElement)) return { action: a, status: 'failed' as const, error: 'Not clickable' }
            el.scrollIntoView({ behavior: 'smooth', block: 'center' })
            setTimeout(() => (el as HTMLElement).click(), 200)
            return { action: a, status: 'success' as const }
          }
          case 'type': {
            if (!el) return { action: a, status: 'failed' as const, error: `Element not found: ${a.selector}` }
            const input = el as HTMLInputElement
            if (!('value' in input)) return { action: a, status: 'failed' as const, error: 'Not an input' }
            input.focus()
            input.value = ''
            input.value = a.text || ''
            input.dispatchEvent(new Event('input', { bubbles: true }))
            input.dispatchEvent(new Event('change', { bubbles: true }))
            return { action: a, status: 'success' as const }
          }
          case 'select': {
            if (!el) return { action: a, status: 'failed' as const, error: `Element not found: ${a.selector}` }
            const sel = el as HTMLSelectElement
            if (!('value' in sel)) return { action: a, status: 'failed' as const, error: 'Not a select' }
            sel.value = a.value || ''
            sel.dispatchEvent(new Event('change', { bubbles: true }))
            return { action: a, status: 'success' as const }
          }
          case 'scroll': {
            if (a.selector && el) {
              el.scrollIntoView({ behavior: 'smooth', block: 'center' })
            } else {
              window.scrollBy({ top: parseInt(a.value || '300'), behavior: 'smooth' })
            }
            return { action: a, status: 'success' as const }
          }
          case 'wait': {
            return { action: a, status: 'success' as const }
          }
          case 'read': {
            if (a.selector && el) return { action: a, status: 'success' as const, data: { text: (el.textContent || '').trim().slice(0, 5000) } }
            return { action: a, status: 'success' as const, data: { text: (document.body?.textContent || '').trim().slice(0, 5000) } }
          }
          default:
            return { action: a, status: 'failed' as const, error: `Unknown action: ${a.type}` }
        }
      },
      args: [action],
    })
    return result[0]?.result || { action, status: 'failed', error: 'No result' }
  } catch (err) {
    return { action, status: 'failed', error: err instanceof Error ? err.message : 'Execution failed' }
  }
}

export function useChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [isStreaming, setIsStreaming] = useState(false)
  const [isExecuting, setIsExecuting] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  const initialize = useCallback(async () => {
    await memory.initialize()
    const session = memory.getActiveSession()
    if (session) setMessages(session.messages)
  }, [])

  const sendMessage = useCallback(async (content: string) => {
    const userMsg: ChatMessage = {
      id: generateId(), role: 'user', content, timestamp: Date.now(),
    }
    setMessages((prev) => [...prev, userMsg])
    await memory.addMessage(userMsg)

    setIsStreaming(true)
    abortRef.current = new AbortController()

    try {
      const context = await getPageContext()
      const currentMessages = [...messages, userMsg]

      const aiResponse = await callAI(currentMessages, context, abortRef.current.signal)

      const assistantMsg: ChatMessage = {
        id: generateId(), role: 'assistant', content: aiResponse, timestamp: Date.now(),
      }
      setMessages((prev) => [...prev, assistantMsg])

      const parsed = parseJSON(aiResponse)
      if (!parsed || typeof parsed !== 'object') {
        await memory.addMessage(assistantMsg)
        setIsStreaming(false)
        return
      }

      const obj = parsed as Record<string, unknown>

      if (obj.text && typeof obj.text === 'string') {
        assistantMsg.content = obj.text
        setMessages((prev) => {
          const updated = [...prev]
          const idx = updated.findIndex((m) => m.id === assistantMsg.id)
          if (idx >= 0) updated[idx] = { ...updated[idx], content: obj.text as string }
          return updated
        })
      }

      if (obj.actions && Array.isArray(obj.actions) && obj.actions.length > 0) {
        const plan: ActionPlan = { actions: obj.actions as Action[], reasoning: obj.reasoning as string || '' }
        assistantMsg.actions = plan
        setMessages((prev) => {
          const updated = [...prev]
          const idx = updated.findIndex((m) => m.id === assistantMsg.id)
          if (idx >= 0) updated[idx] = { ...updated[idx], actions: plan }
          return updated
        })

        setIsStreaming(false)
        setIsExecuting(true)

        const results: ActionResult[] = []
        for (let ai = 0; ai < plan.actions.length; ai++) {
          const action = plan.actions[ai]
          if (ai > 0) await new Promise((r) => setTimeout(r, 600))
          const result = await executeActionOnPage(action)
          results.push(result)
        }

        assistantMsg.results = results
        setMessages((prev) => {
          const updated = [...prev]
          const idx = updated.findIndex((m) => m.id === assistantMsg.id)
          if (idx >= 0) updated[idx] = { ...updated[idx], results }
          return updated
        })

        setIsExecuting(false)

        const failed = results.filter((r) => r.status === 'failed')
        if (failed.length > 0) {
          const errorDetail = failed.map((f) => `- ${f.action.type}(${f.action.selector}): ${f.error}`).join('\n')
          const failMsg = `Some actions failed:\n${errorDetail}\n\nTell me what went wrong and I'll try a different approach.`
          const failAssistant: ChatMessage = {
            id: generateId(), role: 'assistant', content: failMsg, timestamp: Date.now(),
          }
          setMessages((prev) => [...prev, failAssistant])
          await memory.addMessage(failAssistant)
        }
      }

      await memory.addMessage(assistantMsg)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setIsStreaming(false)
        return
      }
      const errMsg = err instanceof Error ? err.message : 'Unknown error'
      const errAssistant: ChatMessage = {
        id: generateId(), role: 'assistant', content: `Error: ${errMsg}`, timestamp: Date.now(),
      }
      setMessages((prev) => [...prev, errAssistant])
      await memory.addMessage(errAssistant)
    } finally {
      setIsStreaming(false)
      setIsExecuting(false)
      abortRef.current = null
    }
  }, [messages])

  const stop = useCallback(() => {
    abortRef.current?.abort()
    setIsStreaming(false)
    setIsExecuting(false)
  }, [])

  const clearChat = useCallback(async () => {
    await memory.newSession()
    setMessages([])
  }, [])

  const getSessions = useCallback(async () => memory.getAllSessions(), [])
  const switchSession = useCallback(async (id: string) => {
    await memory.switchSession(id)
    const session = memory.getActiveSession()
    if (session) setMessages(session.messages)
  }, [])
  const deleteSession = useCallback(async (id: string) => {
    await memory.deleteSession(id)
    const session = memory.getActiveSession()
    if (session) setMessages(session.messages)
  }, [])

  return {
    messages, isStreaming, isExecuting,
    initialize, sendMessage, stop, clearChat,
    getSessions, switchSession, deleteSession,
  }
}
