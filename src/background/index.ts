import type { Action, ActionResult, PageContext } from '@/types'

let currentTabId: number | null = null

chrome.tabs.onActivated.addListener(async (activeInfo) => {
  currentTabId = activeInfo.tabId
  try {
    await chrome.sidePanel.setOptions({
      tabId: activeInfo.tabId,
      path: 'src/sidepanel/index.html',
      enabled: true,
    })
  } catch {}
})

chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {})
})

chrome.runtime.onConnect.addListener((port) => {
  if (port.name === 'sidepanel') {
    port.onMessage.addListener(async (msg) => {
      if (msg.type === 'EXECUTE_ACTIONS' && msg.tabId) {
        try {
          const results = await chrome.scripting.executeScript({
            target: { tabId: msg.tabId },
            func: executeActionsInPage,
            args: [msg.actions],
          })
          port.postMessage({ type: 'ACTION_RESULTS', results: results[0]?.result })
        } catch (err) {
          port.postMessage({
            type: 'ACTION_RESULTS',
            error: err instanceof Error ? err.message : 'Failed to execute actions',
          })
        }
      }
    })
  }
})

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'GET_PAGE_CONTEXT' && sender.tab?.id) {
    currentTabId = sender.tab.id
    chrome.scripting.executeScript(
      {
        target: { tabId: sender.tab.id },
        func: getPageContextFromPage,
      },
      (results) => {
        if (results && results[0]?.result) {
          sendResponse(results[0].result)
        } else {
          sendResponse(null)
        }
      }
    )
    return true
  }

  if (msg.type === 'NAVIGATE' && msg.url) {
    chrome.tabs.update({ url: msg.url })
    sendResponse({ status: 'navigating' })
    return true
  }

  if (msg.type === 'OPEN_TAB' && msg.url) {
    chrome.tabs.create({ url: msg.url })
    sendResponse({ status: 'opened' })
    return true
  }

  if (msg.type === 'CLOSE_TAB' && msg.tabId) {
    chrome.tabs.remove(msg.tabId)
    sendResponse({ status: 'closed' })
    return true
  }

  if (msg.type === 'GET_PAGE_CONTEXT_FOR_TAB' && msg.tabId) {
    chrome.scripting.executeScript(
      {
        target: { tabId: msg.tabId },
        func: getPageContextFromPage,
      },
      (results) => {
        if (results && results[0]?.result) {
          sendResponse(results[0].result)
        } else {
          sendResponse(null)
        }
      }
    )
    return true
  }
})

function getPageContextFromPage(): PageContext {
  function isVisible(el: Element): boolean {
    const rect = el.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return false
    const style = window.getComputedStyle(el)
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false
    return true
  }
  function isInteractive(el: Element): boolean {
    const tag = el.tagName.toLowerCase()
    if (['a', 'button', 'input', 'select', 'textarea', 'label'].includes(tag)) return true
    if (el.getAttribute('role') === 'button') return true
    const style = window.getComputedStyle(el)
    if (style.cursor === 'pointer') return true
    return false
  }
  function buildElementInfo(el: Element, depth = 0, maxDepth = 5): unknown {
    if (depth > maxDepth || el.nodeType !== Node.ELEMENT_NODE) return null
    const tag = el.tagName.toLowerCase()
    if (['script', 'style', 'noscript', 'meta', 'link'].includes(tag)) return null
    const rect = el.getBoundingClientRect()
    const info: Record<string, unknown> = {
      tag,
      id: el.id || undefined,
      className: Array.from(el.classList).join(' ') || undefined,
      text: (el.textContent || '').trim().slice(0, 200) || undefined,
      attributes: {},
      rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
      isVisible: isVisible(el),
      isInteractive: isInteractive(el),
      children: [],
    }
    for (const attr of ['type', 'name', 'placeholder', 'href', 'src', 'alt', 'value', 'role', 'aria-label']) {
      const val = el.getAttribute(attr)
      if (val) (info.attributes as Record<string, string>)[attr] = val
    }
    if (depth < maxDepth) {
      for (const child of el.children) {
        const childInfo = buildElementInfo(child, depth + 1, maxDepth)
        if (childInfo) (info.children as unknown[]).push(childInfo)
      }
    }
    return info
  }
  function extractTextContent(el: Element, maxLen = 8000): string {
    const parts: string[] = []
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    let node: Text | null
    while ((node = walker.nextNode() as Text | null)) {
      const text = node.textContent?.trim()
      if (text) parts.push(text)
    }
    const full = parts.join(' ')
    return full.length > maxLen ? full.slice(0, maxLen) + '...' : full
  }
  function collectInteractive(elements: unknown[], max = 100): unknown[] {
    const result: unknown[] = []
    function walk(list: unknown[]) {
      for (const el of list) {
        if (result.length >= max) return
        const e = el as Record<string, unknown>
        if (e.isInteractive || e.tag === 'input' || e.tag === 'label') result.push(el)
        walk(e.children as unknown[])
      }
    }
    walk(elements)
    return result
  }
  const root = document.body || document.documentElement
  const elements: unknown[] = []
  for (const child of root.children) {
    const info = buildElementInfo(child)
    if (info) elements.push(info)
  }
  return {
    url: window.location.href,
    title: document.title,
    domSnapshot: {
      elements: collectInteractive(elements).slice(0, 100) as [],
      text: extractTextContent(root),
    },
  }
}

function executeActionsInPage(actions: Action[]): ActionResult[] {
  const results: ActionResult[] = []
  for (const action of actions) {
    try {
      const result = executeSingleAction(action)
      results.push(result)
    } catch (err) {
      results.push({
        action,
        status: 'failed',
        error: err instanceof Error ? err.message : 'Unknown error',
      })
    }
  }
  return results
}

function executeSingleAction(action: Action): ActionResult {
  const findElement = (selector: string): Element | null => {
    try { return document.querySelector(selector) } catch { return null }
  }

  switch (action.type) {
    case 'click': {
      const el = findElement(action.selector || '')
      if (!el) return { action, status: 'failed', error: `Element not found: ${action.selector}` }
      if (!(el instanceof HTMLElement)) return { action, status: 'failed', error: 'Not clickable' }
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      el.click()
      return { action, status: 'success' }
    }

    case 'type': {
      const el = findElement(action.selector || '')
      if (!el) return { action, status: 'failed', error: `Element not found: ${action.selector}` }
      if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement))
        return { action, status: 'failed', error: 'Not a text input' }
      el.focus()
      el.value = action.text || ''
      el.dispatchEvent(new Event('input', { bubbles: true }))
      el.dispatchEvent(new Event('change', { bubbles: true }))
      return { action, status: 'success' }
    }

    case 'select': {
      const el = findElement(action.selector || '')
      if (!el) return { action, status: 'failed', error: `Element not found: ${action.selector}` }
      if (!(el instanceof HTMLSelectElement)) return { action, status: 'failed', error: 'Not a select' }
      el.value = action.value || ''
      el.dispatchEvent(new Event('change', { bubbles: true }))
      return { action, status: 'success' }
    }

    case 'scroll': {
      if (action.selector) {
        const el = findElement(action.selector)
        if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); return { action, status: 'success' } }
      }
      window.scrollBy({ top: parseInt(action.value || '300'), behavior: 'smooth' })
      return { action, status: 'success' }
    }

    case 'wait': {
      const timeout = action.timeout || 5000
      const start = Date.now()
      while (Date.now() - start < timeout) {
        if (!action.selector || findElement(action.selector)) return { action, status: 'success' }
      }
      return { action, status: 'failed', error: `Timeout: ${action.selector}` }
    }

    case 'read': {
      if (action.selector) {
        const el = findElement(action.selector)
        if (!el) return { action, status: 'failed', error: `Element not found: ${action.selector}` }
        return { action, status: 'success', data: { text: (el.textContent || '').trim().slice(0, 5000) } }
      }
      return { action, status: 'success', data: { text: (document.body?.textContent || '').trim().slice(0, 5000) } }
    }

    case 'navigate': {
      if (action.url) { window.location.href = action.url; return { action, status: 'success' } }
      return { action, status: 'failed', error: 'No URL' }
    }

    default:
      return { action, status: 'failed', error: `Unsupported: ${action.type}` }
  }
}
