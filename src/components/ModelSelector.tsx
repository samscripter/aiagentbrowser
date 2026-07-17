import { useState, useEffect, useRef } from 'react'
import { fetchModels } from '@/services/openrouter'

interface ModelSelectorProps {
  currentModel: string
  onSelect: (modelId: string) => void
}

export default function ModelSelector({ currentModel, onSelect }: ModelSelectorProps) {
  const [models, setModels] = useState<{ id: string; name: string }[]>([])
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (open && models.length === 0) {
      fetchModels().then(setModels)
    }
  }, [open, models.length])

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const shortName = currentModel.split('/').pop() || currentModel

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-lg bg-bg-secondary border border-border-color text-text-secondary hover:text-text-primary transition-colors"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-accent" />
        {shortName}
        <svg className={`w-3 h-3 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {open && (
        <div className="absolute top-full right-0 mt-1 w-56 bg-bg-secondary border border-border-color rounded-lg shadow-xl z-50 max-h-60 overflow-y-auto">
          {models.slice(0, 50).map((m) => (
            <button
              key={m.id}
              onClick={() => { onSelect(m.id); setOpen(false) }}
              className={`w-full text-left px-3 py-2 text-xs hover:bg-bg-tertiary transition-colors ${
                m.id === currentModel ? 'text-accent bg-accent/10' : 'text-text-secondary'
              }`}
            >
              <span className="block font-medium">{m.name}</span>
              <span className="block text-text-tertiary mt-0.5">{m.id}</span>
            </button>
          ))}
          {models.length === 0 && (
            <p className="px-3 py-2 text-xs text-text-tertiary">Loading models...</p>
          )}
        </div>
      )}
    </div>
  )
}
