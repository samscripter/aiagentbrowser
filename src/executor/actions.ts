import type { Action, ActionResult, ActionStatus } from '@/types'
import { findElement, getUniqueSelector, buildSimplifiedDOM } from '@/utils/dom'

function delay(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

async function clickAction(action: Action): Promise<ActionResult> {
  const el = findElement(action.selector || '')
  if (!el) {
    return { action, status: 'failed', error: `Element not found: ${action.selector}` }
  }
  if (!(el instanceof HTMLElement)) {
    return { action, status: 'failed', error: 'Element is not clickable' }
  }
  el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  await delay(300)
  el.click()
  return { action, status: 'success', data: { clicked: action.selector } }
}

async function typeAction(action: Action): Promise<ActionResult> {
  const el = findElement(action.selector || '')
  if (!el) {
    return { action, status: 'failed', error: `Element not found: ${action.selector}` }
  }
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) {
    return { action, status: 'failed', error: 'Element is not a text input' }
  }
  el.focus()
  el.value = ''
  el.value = action.text || ''
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new Event('change', { bubbles: true }))
  return { action, status: 'success', data: { typed: action.text, into: action.selector } }
}

async function selectAction(action: Action): Promise<ActionResult> {
  const el = findElement(action.selector || '')
  if (!el) {
    return { action, status: 'failed', error: `Element not found: ${action.selector}` }
  }
  if (!(el instanceof HTMLSelectElement)) {
    return { action, status: 'failed', error: 'Element is not a select dropdown' }
  }
  el.value = action.value || ''
  el.dispatchEvent(new Event('change', { bubbles: true }))
  return { action, status: 'success', data: { selected: action.value } }
}

async function hoverAction(action: Action): Promise<ActionResult> {
  const el = findElement(action.selector || '')
  if (!el) {
    return { action, status: 'failed', error: `Element not found: ${action.selector}` }
  }
  if (!(el instanceof HTMLElement)) return { action, status: 'failed', error: 'Cannot hover on element' }
  el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
  return { action, status: 'success' }
}

async function scrollAction(action: Action): Promise<ActionResult> {
  if (action.selector) {
    const el = findElement(action.selector)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return { action, status: 'success' }
    }
    return { action, status: 'failed', error: `Element not found: ${action.selector}` }
  }
  window.scrollBy({ top: parseInt(action.value || '300'), behavior: 'smooth' })
  return { action, status: 'success' }
}

async function waitAction(action: Action): Promise<ActionResult> {
  const timeout = action.timeout || 5000
  if (action.selector) {
    const start = Date.now()
    while (Date.now() - start < timeout) {
      if (findElement(action.selector)) {
        return { action, status: 'success', data: { found: action.selector } }
      }
      await delay(200)
    }
    return { action, status: 'failed', error: `Timeout waiting for: ${action.selector}` }
  }
  await delay(timeout)
  return { action, status: 'success' }
}

async function readAction(action: Action): Promise<ActionResult> {
  if (action.selector) {
    const el = findElement(action.selector)
    if (!el) return { action, status: 'failed', error: `Element not found: ${action.selector}` }
    const text = (el.textContent || '').trim()
    return { action, status: 'success', data: { text } }
  }
  const dom = buildSimplifiedDOM()
  return { action, status: 'success', data: { text: dom.text.slice(0, 5000), elements: dom.elements } }
}

async function extractAction(action: Action): Promise<ActionResult> {
  const tables: string[][] = []
  document.querySelectorAll('table').forEach((table) => {
    const rows: string[] = []
    table.querySelectorAll('tr').forEach((row) => {
      const cells = Array.from(row.querySelectorAll('td, th')).map((c) => (c.textContent || '').trim())
      rows.push(cells.join(' | '))
    })
    if (rows.length) tables.push(rows)
  })

  const links = Array.from(document.querySelectorAll('a[href]'))
    .slice(0, 50)
    .map((a) => ({ text: (a.textContent || '').trim(), href: (a as HTMLAnchorElement).href }))

  const images = Array.from(document.querySelectorAll('img[src]'))
    .slice(0, 30)
    .map((img) => ({ alt: (img as HTMLImageElement).alt, src: (img as HTMLImageElement).src }))

  return {
    action,
    status: 'success',
    data: { tables, links, images },
  }
}

async function pressKeyAction(action: Action): Promise<ActionResult> {
  const key = action.key || ''
  const el = action.selector ? findElement(action.selector) : document.activeElement
  if (el instanceof HTMLElement) {
    el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
    el.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true }))
    return { action, status: 'success', data: { key } }
  }
  return { action, status: 'failed', error: 'No active element to press key' }
}

const actionHandlers: Record<string, (action: Action) => Promise<ActionResult>> = {
  click: clickAction,
  type: typeAction,
  select: selectAction,
  hover: hoverAction,
  scroll: scrollAction,
  wait: waitAction,
  read: readAction,
  extract: extractAction,
  press_key: pressKeyAction,
  upload: async (action) => ({ action, status: 'failed', error: 'File upload requires user interaction' }),
  screenshot: async (action) => ({ action, status: 'failed', error: 'Screenshot not available in content script' }),
  open_tab: async (action) => ({ action, status: 'failed', error: 'Tab operations must be done from background' }),
  close_tab: async (action) => ({ action, status: 'failed', error: 'Tab operations must be done from background' }),
  navigate: async (action) => {
    if (action.url) {
      window.location.href = action.url
      return { action, status: 'success', data: { navigating: action.url } }
    }
    return { action, status: 'failed', error: 'No URL provided' }
  },
}

export async function executeAction(action: Action): Promise<ActionResult> {
  const handler = actionHandlers[action.type]
  if (!handler) {
    return { action, status: 'failed', error: `Unknown action type: ${action.type}` }
  }
  try {
    return await handler(action)
  } catch (err) {
    return {
      action,
      status: 'failed',
      error: err instanceof Error ? err.message : 'Unknown error executing action',
    }
  }
}

export async function executePlan(actions: Action[]): Promise<ActionResult[]> {
  const results: ActionResult[] = []
  for (const action of actions) {
    results.push(await executeAction(action))
  }
  return results
}
