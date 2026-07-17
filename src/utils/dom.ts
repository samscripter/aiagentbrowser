import type { SimplifiedDOM, ElementInfo } from '@/types'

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
  if (el.getAttribute('tabindex') !== null) return true
  if (el.hasAttribute('onclick')) return true
  const style = window.getComputedStyle(el)
  if (style.cursor === 'pointer') return true
  return false
}

function buildSelector(el: Element): string {
  if (el.id) return `#${el.id}`
  const tag = el.tagName.toLowerCase()
  const classes = Array.from(el.classList).filter((c) => !c.startsWith('_')).join('.')
  if (classes) return `${tag}.${classes}`
  return tag
}

function buildElementInfo(el: Element, depth = 0, maxDepth = 5): ElementInfo | null {
  if (depth > maxDepth) return null
  if (el.nodeType !== Node.ELEMENT_NODE) return null

  const tag = el.tagName.toLowerCase()
  if (['script', 'style', 'noscript', 'meta', 'link'].includes(tag)) return null

  const rect = el.getBoundingClientRect()
  const visible = isVisible(el)
  const interactive = isInteractive(el)

  const info: ElementInfo = {
    tag,
    id: el.id || undefined,
    className: Array.from(el.classList).join(' ') || undefined,
    text: (el.textContent || '').trim().slice(0, 200) || undefined,
    attributes: {},
    rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
    isVisible: visible,
    isInteractive: interactive,
    children: [],
  }

  for (const attr of ['type', 'name', 'placeholder', 'href', 'src', 'alt', 'value', 'role', 'aria-label']) {
    const val = el.getAttribute(attr)
    if (val) info.attributes[attr] = val
  }

  if (depth < maxDepth) {
    for (const child of el.children) {
      const childInfo = buildElementInfo(child, depth + 1, maxDepth)
      if (childInfo) info.children.push(childInfo)
    }
  }

  return info
}

function extractTextContent(el: Element, maxLen = 8000): string {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  const parts: string[] = []
  let node: Text | null
  while ((node = walker.nextNode() as Text | null)) {
    const text = node.textContent?.trim()
    if (text) parts.push(text)
  }
  const full = parts.join(' ')
  return full.length > maxLen ? full.slice(0, maxLen) + '...' : full
}

export function buildSimplifiedDOM(): SimplifiedDOM {
  const root = document.body || document.documentElement
  const elements: ElementInfo[] = []
  for (const child of root.children) {
    const info = buildElementInfo(child)
    if (info) elements.push(info)
  }
  const interactiveElements = collectInteractive(elements)
  const text = extractTextContent(root)

  return {
    elements: interactiveElements.slice(0, 100),
    text,
  }
}

function collectInteractive(elements: ElementInfo[], max = 100): ElementInfo[] {
  const result: ElementInfo[] = []
  function walk(list: ElementInfo[]) {
    for (const el of list) {
      if (result.length >= max) return
      if (el.isInteractive || (el.tag === 'input') || (el.tag === 'label')) {
        result.push(el)
      }
      walk(el.children)
    }
  }
  walk(elements)
  return result
}

export function findElement(selector: string): Element | null {
  try {
    return document.querySelector(selector)
  } catch {
    return null
  }
}

export function getUniqueSelector(el: Element): string {
  if (el.id) return `#${el.id}`
  const path: string[] = []
  let currentEl: Element = el
  while (currentEl && currentEl !== document.body) {
    const tag = currentEl.tagName.toLowerCase()
    const parentEl: Element | null = currentEl.parentElement
    if (!parentEl) { path.unshift(tag); break }
    const childrenArr: Element[] = Array.from(parentEl.children)
    const siblings = childrenArr.filter((s: Element) => s.tagName === tag)
    const index = siblings.indexOf(currentEl)
    const selector = siblings.length > 1 ? `${tag}:nth-child(${index + 1})` : tag
    path.unshift(selector)
    currentEl = parentEl
  }
  return path.join(' > ')
}

export function formatPageForPrompt(dom: SimplifiedDOM): string {
  const lines: string[] = ['Page content:']
  lines.push(`URL: ${window.location.href}`)
  lines.push(`Title: ${document.title}`)
  lines.push('')
  lines.push('Interactive elements:')
  for (const el of dom.elements) {
    const attrs = Object.entries(el.attributes).map(([k, v]) => `${k}="${v}"`).join(' ')
    lines.push(`  <${el.tag}${el.id ? ` id="${el.id}"` : ''}${el.className ? ` class="${el.className}"` : ''}${attrs ? ' ' + attrs : ''}>${el.text || ''}</${el.tag}>`)
  }
  lines.push('')
  lines.push('Text content:')
  lines.push(dom.text.slice(0, 3000))
  return lines.join('\n')
}
