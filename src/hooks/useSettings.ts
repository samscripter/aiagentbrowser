import { useState, useEffect, useCallback } from 'react'
import type { AppSettings } from '@/types'
import { StorageService } from '@/services/storage'
import { DEFAULT_SETTINGS } from '@/types/settings'

export function useSettings() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    StorageService.getSettings().then((s) => {
      setSettings(s)
      setLoading(false)
    })
  }, [])

  const updateSettings = useCallback(async (partial: Partial<AppSettings>) => {
    await StorageService.saveSettings(partial)
    setSettings((prev) => ({ ...prev, ...partial }))
  }, [])

  return { settings, updateSettings, loading }
}
