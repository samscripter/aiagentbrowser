import { useState, useEffect } from 'react'
import type { AppSettings, ThemeMode } from '@/types'
import { fetchModels } from '@/services/openrouter'

interface SettingsProps {
  settings: AppSettings
  onUpdate: (partial: Partial<AppSettings>) => void
  onClose: () => void
}

export default function Settings({ settings, onUpdate, onClose }: SettingsProps) {
  const [models, setModels] = useState<{ id: string; name: string }[]>([])
  const [modelSearch, setModelSearch] = useState('')
  const [apiKey, setApiKey] = useState(settings.apiKey)
  const [showKey, setShowKey] = useState(false)

  useEffect(() => {
    fetchModels().then(setModels)
  }, [])

  const filteredModels = models.filter(
    (m) => m.id.toLowerCase().includes(modelSearch.toLowerCase()) || m.name.toLowerCase().includes(modelSearch.toLowerCase())
  )

  const handleSave = () => {
    onUpdate({
      apiKey,
      model: settings.model,
      temperature: settings.temperature,
      maxTokens: settings.maxTokens,
      streamingEnabled: settings.streamingEnabled,
      theme: settings.theme,
    })
    onClose()
  }

  const themes: { value: ThemeMode; label: string }[] = [
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
    { value: 'system', label: 'System' },
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-bg-primary border border-border-color rounded-xl shadow-2xl w-[400px] max-h-[80vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b border-border-color">
          <h2 className="text-sm font-semibold text-text-primary">Settings</h2>
          <button onClick={onClose} className="text-text-tertiary hover:text-text-primary transition-colors">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1.5">API Key</label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="sk-or-..."
                  className="w-full bg-bg-secondary border border-border-color rounded-lg px-3 py-2 text-sm text-text-primary placeholder:text-text-tertiary focus:outline-none focus:ring-1 focus:ring-accent font-mono"
                />
                <button
                  onClick={() => setShowKey(!showKey)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-text-tertiary hover:text-text-secondary"
                >
                  {showKey ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1.5">Model</label>
            <input
              type="text"
              value={modelSearch}
              onChange={(e) => setModelSearch(e.target.value)}
              placeholder="Search models..."
              className="w-full bg-bg-secondary border border-border-color rounded-lg px-3 py-2 text-sm text-text-primary placeholder:text-text-tertiary focus:outline-none focus:ring-1 focus:ring-accent mb-2"
            />
            <div className="max-h-40 overflow-y-auto border border-border-color rounded-lg">
              {filteredModels.slice(0, 50).map((m) => (
                <button
                  key={m.id}
                  onClick={() => onUpdate({ model: m.id })}
                  className={`w-full text-left px-3 py-2 text-xs hover:bg-bg-tertiary transition-colors ${
                    m.id === settings.model ? 'bg-accent/10 text-accent' : 'text-text-secondary'
                  }`}
                >
                  <span className="block">{m.name}</span>
                  <span className="block text-text-tertiary text-[10px]">{m.id}</span>
                </button>
              ))}
              {filteredModels.length === 0 && (
                <p className="px-3 py-2 text-xs text-text-tertiary">No models found</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1.5">Temperature</label>
              <input
                type="range"
                min="0"
                max="2"
                step="0.1"
                value={settings.temperature}
                onChange={(e) => onUpdate({ temperature: parseFloat(e.target.value) })}
                className="w-full accent-accent"
              />
              <span className="text-xs text-text-tertiary">{settings.temperature.toFixed(1)}</span>
            </div>
            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1.5">Max Tokens</label>
              <input
                type="number"
                min="256"
                max="32000"
                step="256"
                value={settings.maxTokens}
                onChange={(e) => onUpdate({ maxTokens: parseInt(e.target.value) || 4096 })}
                className="w-full bg-bg-secondary border border-border-color rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1.5">Theme</label>
            <div className="flex gap-2">
              {themes.map((t) => (
                <button
                  key={t.value}
                  onClick={() => onUpdate({ theme: t.value })}
                  className={`flex-1 px-3 py-1.5 text-xs rounded-lg border transition-colors ${
                    settings.theme === t.value
                      ? 'bg-accent text-white border-accent'
                      : 'bg-bg-secondary text-text-secondary border-border-color hover:border-accent'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between py-2">
            <label className="text-xs font-medium text-text-secondary">Auto-confirm actions</label>
            <button
              onClick={() => onUpdate({ autoConfirm: !settings.autoConfirm })}
              className={`w-10 h-5 rounded-full transition-colors ${
                settings.autoConfirm ? 'bg-accent' : 'bg-bg-tertiary'
              }`}
            >
              <div className={`w-4 h-4 rounded-full bg-white shadow transform transition-transform ${
                settings.autoConfirm ? 'translate-x-5' : 'translate-x-0.5'
              }`} />
            </button>
          </div>
        </div>

        <div className="flex gap-2 p-4 border-t border-border-color">
          <button
            onClick={onClose}
            className="flex-1 px-3 py-2 text-xs rounded-lg bg-bg-secondary border border-border-color text-text-secondary hover:text-text-primary transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="flex-1 px-3 py-2 text-xs rounded-lg bg-accent text-white hover:bg-accent-hover transition-colors"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  )
}
