import type { Action, ActionResult } from '@/types'

let pageContext: {
  url: string
  title: string
  domSnapshot: { elements: unknown[]; text: string }
  formatted?: string
} | null = null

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
    attributes: {} as Record<string, string>,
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

function formatPageForPrompt(dom: { elements: unknown[]; text: string }): string {
  const lines: string[] = []
  lines.push(`URL: ${window.location.href}`)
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
        if (el.id) parts.push(`#${el.id}`)
        const a = el as HTMLElement

        const name = a.getAttribute('name') || ''
        const type = a.getAttribute('type') || ''
        const placeholder = a.getAttribute('placeholder') || ''
        const ariaLabel = a.getAttribute('aria-label') || ''
        const value = a.getAttribute('value') || ''

        if (name) parts.push(`[name="${name}"]`)
        if (type) parts.push(`[type="${type}"]`)
        if (placeholder) parts.push(`[placeholder="${placeholder}"]`)
        if (ariaLabel) parts.push(`[aria-label="${ariaLabel}"]`)
        if (value && tag !== 'button') parts.push(`[value="${value.slice(0, 30)}"]`)

        let labelText = ''
        const id = el.id
        if (id) {
          const label = document.querySelector(`label[for="${id}"]`)
          if (label) labelText = (label.textContent || '').trim()
        }
        if (!labelText) {
          const parentLabel = el.closest('label')
          if (parentLabel) labelText = (parentLabel.textContent || '').replace(el.textContent || '', '').trim()
        }
        if (!labelText) {
          const parent = el.parentElement
          if (parent) {
            const prev = parent.previousElementSibling
            if (prev && ['label', 'span', 'div', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(prev.tagName.toLowerCase())) {
              labelText = (prev.textContent || '').trim()
            }
          }
        }

        const txt = (el.textContent || '').trim().slice(0, 60)
        const labelPart = labelText ? ` LABEL: "${labelText.slice(0, 80)}"` : ''
        const textPart = txt ? ` TEXT: "${txt}"` : ''

        lines.push(`  <${parts.join('')}>${labelPart}${textPart}`)
      })
    })
    lines.push('')
  }

  lines.push('=== ALL INTERACTIVE ELEMENTS ===')
  const allInteractive = document.querySelectorAll('button, a, input, select, textarea, [role="button"], [role="link"], [role="textbox"], [role="combobox"]')
  allInteractive.forEach((el) => {
    const tag = el.tagName.toLowerCase()
    const parts = [tag]
    if (el.id) parts.push(`#${el.id}`)
    const a = el as HTMLElement
    for (const attr of ['name', 'type', 'placeholder', 'aria-label', 'href', 'role', 'value']) {
      const v = a.getAttribute(attr)
      if (v) parts.push(`[${attr}="${v.replace(/"/g, "'")}"]`)
    }
    const cls = Array.from(el.classList).filter(c => !c.startsWith('_')).join('.')
    if (cls) parts.push(`.${cls}`)
    const txt = (el.textContent || '').trim().slice(0, 80)
    const href = (el as HTMLAnchorElement).href || ''
    lines.push(`  <${parts.join('')}>${txt ? ` "${txt}"` : ''}${href ? ` -> ${href.slice(0, 100)}` : ''}`)
  })
  lines.push('')

  lines.push('=== VISIBLE TEXT ===')
  lines.push(dom.text.slice(0, 2000))

  return lines.join('\n')
}

function updatePageContext(): void {
  const root = document.body || document.documentElement
  const elements: unknown[] = []
  for (const child of root.children) {
    const info = buildElementInfo(child)
    if (info) elements.push(info)
  }
  const domSnapshot = {
    elements: collectInteractive(elements).slice(0, 100),
    text: extractTextContent(root),
  }
  pageContext = {
    url: window.location.href,
    title: document.title,
    domSnapshot,
    formatted: formatPageForPrompt(domSnapshot),
  }
  try {
    chrome.storage.session.set({ 'ai-agent-page-context': { url: pageContext.url, title: pageContext.title } })
  } catch {}
}

updatePageContext()

const observer = new MutationObserver(() => {
  updatePageContext()
})

observer.observe(document.body || document.documentElement, {
  childList: true,
  subtree: true,
  attributes: true,
})

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  switch (msg.type) {
    case 'GET_CONTEXT':
      sendResponse(pageContext)
      break
    case 'FORMATTED_CONTEXT':
      sendResponse(pageContext?.formatted || 'No page context available')
      break
    case 'EXECUTE_ACTIONS': {
      const actions = msg.actions as Action[]
      const results = executeActions(actions)
      sendResponse(results)
      break
    }
    case 'REFRESH_CONTEXT':
      updatePageContext()
      sendResponse(pageContext)
      break
  }
  return true
})

function executeActions(actions: Action[]): ActionResult[] {
  return actions.map((action) => {
    try {
      return executeAction(action)
    } catch (err) {
      return {
        action,
        status: 'failed',
        error: err instanceof Error ? err.message : 'Unknown error',
      }
    }
  })
}

function executeAction(action: Action): ActionResult {
  const findEl = (sel: string): Element | null => {
    try { return document.querySelector(sel) } catch { return null }
  }

  switch (action.type) {
    case 'click': {
      const el = findEl(action.selector || '')
      if (!el) return { action, status: 'failed', error: `Element not found: ${action.selector}` }
      if (!(el instanceof HTMLElement)) return { action, status: 'failed', error: 'Not clickable' }
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      el.click()
      return { action, status: 'success' }
    }
    case 'type': {
      const el = findEl(action.selector || '')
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
      const el = findEl(action.selector || '')
      if (!el) return { action, status: 'failed', error: `Element not found: ${action.selector}` }
      if (!(el instanceof HTMLSelectElement)) return { action, status: 'failed', error: 'Not a select' }
      el.value = action.value || ''
      el.dispatchEvent(new Event('change', { bubbles: true }))
      return { action, status: 'success' }
    }
    case 'hover': {
      const el = findEl(action.selector || '')
      if (!el) return { action, status: 'failed', error: `Element not found: ${action.selector}` }
      if (!(el instanceof HTMLElement)) return { action, status: 'failed', error: 'Cannot hover' }
      el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
      return { action, status: 'success' }
    }
    case 'scroll': {
      if (action.selector) {
        const el = findEl(action.selector)
        if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); return { action, status: 'success' } }
        return { action, status: 'failed', error: `Element not found: ${action.selector}` }
      }
      window.scrollBy({ top: parseInt(action.value || '300'), behavior: 'smooth' })
      return { action, status: 'success' }
    }
    case 'wait': {
      const timeout = action.timeout || 5000
      const start = Date.now()
      while (Date.now() - start < timeout) {
        if (!action.selector || findEl(action.selector)) return { action, status: 'success' }
      }
      return { action, status: 'failed', error: `Timeout waiting for: ${action.selector}` }
    }
    case 'read': {
      if (action.selector) {
        const el = findEl(action.selector)
        if (!el) return { action, status: 'failed', error: `Element not found: ${action.selector}` }
        return { action, status: 'success', data: { text: (el.textContent || '').trim() } }
      }
      const text = (document.body?.textContent || '').trim().slice(0, 5000)
      return { action, status: 'success', data: { text } }
    }
    case 'extract': {
      const tables = Array.from(document.querySelectorAll('table')).map((t) =>
        Array.from(t.querySelectorAll('tr')).map((r) =>
          Array.from(r.querySelectorAll('td, th')).map((c) => (c.textContent || '').trim()).join(' | ')
        )
      )
      const links = Array.from(document.querySelectorAll('a[href]')).slice(0, 50).map((a) => ({
        text: (a.textContent || '').trim(),
        href: (a as HTMLAnchorElement).href,
      }))
      return { action, status: 'success', data: { tables, links } }
    }
    default:
      return { action, status: 'failed', error: `Unsupported action: ${action.type}` }
  }
}
