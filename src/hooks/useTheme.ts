import { useEffect } from 'react'
import type { ThemeMode } from '@/types'

export function useTheme(theme: ThemeMode) {
  useEffect(() => {
    const root = document.documentElement

    if (theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)')
      const apply = () => root.classList.toggle('dark', mq.matches)
      apply()
      mq.addEventListener('change', apply)
      return () => mq.removeEventListener('change', apply)
    }

    root.classList.toggle('dark', theme === 'dark')
  }, [theme])
}
