import { useState, useEffect } from 'react'

export function usePageContext() {
  const [pageUrl, setPageUrl] = useState('')
  const [pageTitle, setPageTitle] = useState('')

  useEffect(() => {
    async function load() {
      try {
        const result = await chrome.storage.session.get('ai-agent-page-context')
        const ctx = result['ai-agent-page-context']
        if (ctx) {
          setPageUrl(ctx.url || '')
          setPageTitle(ctx.title || '')
        }
      } catch {}
    }
    load()

    const listener = (changes: { [key: string]: chrome.storage.StorageChange }) => {
      if (changes['ai-agent-page-context']) {
        const ctx = changes['ai-agent-page-context'].newValue
        if (ctx) {
          setPageUrl(ctx.url || '')
          setPageTitle(ctx.title || '')
        }
      }
    }
    chrome.storage.session.onChanged.addListener(listener)
    return () => chrome.storage.session.onChanged.removeListener(listener)
  }, [])

  return { pageUrl, pageTitle }
}
