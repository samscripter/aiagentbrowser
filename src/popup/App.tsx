import { useEffect, useState } from 'react'
import { useSettings } from '@/hooks/useSettings'
import { useTheme } from '@/hooks/useTheme'

export default function Popup() {
  const { settings, loading } = useSettings()
  const [pageInfo, setPageInfo] = useState<{ url: string; title: string } | null>(null)
  useTheme(settings.theme)

  useEffect(() => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        setPageInfo({ url: tabs[0].url || '', title: tabs[0].title || '' })
      }
    })
  }, [])

  const openSidePanel = () => {
    chrome.sidePanel.open({} as chrome.sidePanel.OpenOptions).catch(() => {
      window.close()
    })
  }

  if (loading) {
    return (
      <div className="w-[360px] p-4 bg-bg-primary text-text-primary">
        <p className="text-xs text-text-tertiary">Loading...</p>
      </div>
    )
  }

  return (
    <div className="w-[360px] bg-bg-primary text-text-primary">
      <div className="p-4 border-b border-border-color">
        <div className="flex items-center gap-2 mb-1">
          <span className="w-2 h-2 rounded-full bg-accent" />
          <h1 className="text-sm font-semibold">AI Browser Agent</h1>
        </div>
        {pageInfo && (
          <div className="mt-2 space-y-0.5">
            <p className="text-[10px] text-text-tertiary truncate">{pageInfo.title}</p>
            <p className="text-[10px] text-text-tertiary truncate">{pageInfo.url}</p>
          </div>
        )}
      </div>

      <div className="p-4 space-y-3">
        {!settings.apiKey && (
          <div className="flex items-start gap-2 p-2.5 rounded-lg bg-warning/10 border border-warning/20">
            <span className="text-warning text-sm flex-shrink-0">⚠</span>
            <div>
              <p className="text-xs text-text-primary font-medium">API Key Required</p>
              <p className="text-[10px] text-text-tertiary mt-0.5">Add your OpenRouter API key to use the agent</p>
            </div>
          </div>
        )}

        {settings.apiKey && (
          <div className="flex items-center gap-2 p-2.5 rounded-lg bg-success/10 border border-success/20">
            <span className="text-success text-sm">✓</span>
            <span className="text-xs text-text-secondary">{settings.model}</span>
          </div>
        )}

        <button
          onClick={openSidePanel}
          className="w-full py-2.5 px-4 rounded-lg bg-accent text-white text-sm font-medium hover:bg-accent-hover transition-colors"
        >
          Open Side Panel
        </button>

        <button
          onClick={() => chrome.runtime.openOptionsPage?.()}
          className="w-full py-2 px-4 rounded-lg bg-bg-secondary border border-border-color text-text-secondary text-xs hover:text-text-primary transition-colors"
        >
          Settings
        </button>
      </div>

      <div className="px-4 py-2.5 border-t border-border-color">
        <p className="text-[10px] text-text-tertiary text-center">
          Chat with the AI agent to control this page
        </p>
      </div>
    </div>
  )
}
