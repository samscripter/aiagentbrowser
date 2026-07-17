import { useState, useEffect } from 'react'
import type { ChatSession } from '@/types'
import { StorageService } from '@/services/storage'

interface SidebarProps {
  currentSessionId?: string
  onSwitch: (id: string) => void
  onNew: () => void
  onDelete: (id: string) => void
  onClose: () => void
}

export default function Sidebar({ currentSessionId, onSwitch, onNew, onDelete, onClose }: SidebarProps) {
  const [sessions, setSessions] = useState<ChatSession[]>([])

  useEffect(() => {
    StorageService.getSessions().then(setSessions)
  }, [])

  const formatDate = (ts: number) => {
    const d = new Date(ts)
    const now = new Date()
    const diff = now.getTime() - d.getTime()
    if (diff < 3600000) return 'Just now'
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`
    return d.toLocaleDateString()
  }

  return (
    <div className="w-64 bg-bg-secondary border-r border-border-color flex flex-col h-full">
      <div className="flex items-center justify-between p-3 border-b border-border-color">
        <h2 className="text-xs font-semibold text-text-primary uppercase tracking-wider">Sessions</h2>
        <div className="flex gap-1">
          <button
            onClick={onNew}
            className="p-1.5 rounded-lg hover:bg-bg-tertiary text-text-tertiary hover:text-text-primary transition-colors"
            title="New session"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
          </button>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-bg-tertiary text-text-tertiary hover:text-text-primary transition-colors"
            title="Close sidebar"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
            </svg>
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {sessions.map((session) => (
          <div
            key={session.id}
            className={`group flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer text-xs transition-colors ${
              session.id === currentSessionId
                ? 'bg-accent/10 text-accent'
                : 'text-text-secondary hover:bg-bg-tertiary hover:text-text-primary'
            }`}
            onClick={() => onSwitch(session.id)}
          >
            <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
            </svg>
            <div className="flex-1 min-w-0">
              <p className="truncate">{session.title}</p>
              <p className="text-text-tertiary text-[10px]">{session.messages.length} messages · {formatDate(session.updatedAt)}</p>
            </div>
            <button
              onClick={(e) => { e.stopPropagation(); onDelete(session.id) }}
              className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-danger/20 text-text-tertiary hover:text-danger transition-all"
              title="Delete session"
            >
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          </div>
        ))}
        {sessions.length === 0 && (
          <p className="text-xs text-text-tertiary text-center py-8">No sessions yet</p>
        )}
      </div>
    </div>
  )
}
