import { useState, useRef, useEffect } from 'react'
import type { ChatMessage, ActionResult, AppSettings } from '@/types'
import Message from './Message'
import ModelSelector from './ModelSelector'
import Sidebar from './Sidebar'

interface ChatProps {
  messages: ChatMessage[]
  isStreaming: boolean
  isExecuting: boolean
  settings: AppSettings
  pageUrl?: string
  pageTitle?: string
  onSend: (content: string) => void
  onStop: () => void
  onClear: () => void
  onOpenSettings: () => void
  onNavigate?: (url: string) => void
  onSwitchSession: (id: string) => void
  onNewSession: () => void
  onDeleteSession: (id: string) => void
  onUpdateSettings: (partial: Partial<AppSettings>) => void
}

export default function Chat({
  messages,
  isStreaming,
  isExecuting,
  settings,
  pageUrl,
  pageTitle,
  onSend,
  onStop,
  onClear,
  onOpenSettings,
  onNavigate,
  onSwitchSession,
  onNewSession,
  onDeleteSession,
  onUpdateSettings,
}: ChatProps) {
  const [input, setInput] = useState('')
  const [navUrl, setNavUrl] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSubmit = () => {
    const trimmed = input.trim()
    if (!trimmed || isStreaming || isExecuting) return
    setInput('')
    onSend(trimmed)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit()
    }
  }

  const lastAssistantMsg = [...messages].reverse().find((m) => m.role === 'assistant')
  const isExecutingActions = isExecuting || (lastAssistantMsg?.results?.some((r) => r.status === 'running'))
  const lastResults = lastAssistantMsg?.results?.filter((r) => r.status !== 'pending') || []

  return (
    <div className="flex h-full">
      {sidebarOpen && (
        <Sidebar
          currentSessionId={undefined}
          onSwitch={(id) => { onSwitchSession(id); setSidebarOpen(false) }}
          onNew={() => { onNewSession(); setSidebarOpen(false) }}
          onDelete={onDeleteSession}
          onClose={() => setSidebarOpen(false)}
        />
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="flex-shrink-0 border-b border-border-color bg-bg-primary">
          <div className="flex items-center justify-between px-4 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="p-1.5 rounded-lg hover:bg-bg-tertiary text-text-tertiary hover:text-text-primary transition-colors flex-shrink-0"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
              <div className="min-w-0 flex-1">
                <h1 className="text-sm font-semibold text-text-primary truncate flex items-center gap-1.5">
                  AI Browser Agent
                  {isExecutingActions && <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />}
                </h1>
                <p className="text-[10px] text-text-tertiary truncate">{settings.model}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <ModelSelector currentModel={settings.model} onSelect={(m) => onUpdateSettings({ model: m })} />
              <button
                onClick={onOpenSettings}
                className="p-1.5 rounded-lg hover:bg-bg-tertiary text-text-tertiary hover:text-text-primary transition-colors"
                title="Settings"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </button>
            </div>
          </div>
          <div className="px-4 pb-2">
            <div className="flex items-center gap-2 bg-bg-secondary rounded-lg border border-border-color px-2.5 py-1.5">
              <svg className="w-3 h-3 flex-shrink-0 text-text-tertiary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m0 0c1.657 0 3 4.03 3 9s-1.343 9-3 9" />
              </svg>
              <input
                type="text"
                value={navUrl}
                onChange={(e) => setNavUrl(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && navUrl.trim() && onNavigate) { onNavigate(navUrl.trim()); setNavUrl('') } }}
                placeholder={pageUrl || 'Enter URL to navigate...'}
                className="flex-1 bg-transparent text-xs text-text-primary placeholder:text-text-tertiary outline-none truncate"
              />
              {onNavigate && navUrl.trim() && (
                <button
                  onClick={() => { onNavigate(navUrl.trim()); setNavUrl('') }}
                  className="text-xs text-accent hover:text-accent-hover font-medium flex-shrink-0"
                >
                  Go
                </button>
              )}
            </div>
          </div>
        </header>

        {isExecutingActions && lastResults.length > 0 && (
          <div className="px-4 py-2 border-b border-border-color bg-bg-secondary">
            <p className="text-xs font-medium text-text-secondary mb-1">Actions:</p>
            <div className="space-y-0.5">
              {lastResults.map((r, i) => (
                <div key={i} className="flex items-center gap-1.5 text-xs">
                  <span className={
                    r.status === 'success' ? 'text-success' :
                    r.status === 'failed' ? 'text-danger' : 'text-warning'
                  }>
                    {r.status === 'success' ? '✓' : r.status === 'failed' ? '✗' : '○'}
                  </span>
                  <span className="font-mono text-text-secondary">{r.action.type}</span>
                  {r.action.selector && <span className="text-text-tertiary">{r.action.selector}</span>}
                  {r.error && <span className="text-danger ml-auto text-[10px]">{r.error}</span>}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-4 py-4">
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <div className="w-12 h-12 rounded-xl bg-accent/10 flex items-center justify-center mb-3">
                <svg className="w-6 h-6 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
              <h2 className="text-sm font-medium text-text-primary mb-1">AI Browser Agent</h2>
              <p className="text-xs text-text-tertiary max-w-[250px]">
                Describe what you want to do on the current page.
              </p>
              <div className="mt-4 flex flex-wrap gap-2 justify-center">
                {['Fill this form', 'Click Login', 'Find all emails', 'Apply filters', 'Complete checkout'].map((suggestion) => (
                  <button
                    key={suggestion}
                    onClick={() => onSend(suggestion)}
                    className="px-2.5 py-1.5 text-xs rounded-lg bg-bg-secondary border border-border-color text-text-secondary hover:text-text-primary hover:border-accent transition-colors"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.map((msg) => (
            <Message key={msg.id} message={msg} />
          ))}
          <div ref={messagesEndRef} />
        </div>

        <div className="px-4 py-3 border-t border-border-color bg-bg-primary">
          <div className="flex items-end gap-2 bg-bg-secondary rounded-xl border border-border-color p-2">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={isExecutingActions ? 'Executing actions...' : 'Describe what to do on this page...'}
              rows={1}
              disabled={isExecutingActions}
              className="flex-1 bg-transparent text-sm text-text-primary placeholder:text-text-tertiary resize-none outline-none max-h-32 px-2 py-1 disabled:opacity-50"
            />
            <div className="flex items-center gap-1">
              {(isStreaming || isExecutingActions) && (
                <button
                  onClick={onStop}
                  className="p-2 rounded-lg bg-danger/20 text-danger hover:bg-danger/30 transition-colors"
                  title="Stop"
                >
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <rect x="6" y="6" width="12" height="12" rx="2" />
                  </svg>
                </button>
              )}
              <button
                onClick={isStreaming || isExecutingActions ? onStop : handleSubmit}
                disabled={(!input.trim() || isExecutingActions) && !isStreaming}
                className="p-2 rounded-lg bg-accent text-white hover:bg-accent-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                title={isStreaming ? 'Stop' : 'Send'}
              >
                {isStreaming ? (
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <rect x="6" y="6" width="12" height="12" rx="2" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19V5m0 0l-7 7m7-7l7 7" />
                  </svg>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
