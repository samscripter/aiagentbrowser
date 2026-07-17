import { useState, useEffect } from 'react'
import Chat from '@/components/Chat'
import SettingsModal from '@/components/Settings'
import { useChat } from '@/hooks/useChat'
import { useSettings } from '@/hooks/useSettings'
import { useTheme } from '@/hooks/useTheme'
import { usePageContext } from '@/hooks/usePageContext'

export default function SidePanel() {
  const { settings, updateSettings } = useSettings()
  const { pageUrl, pageTitle } = usePageContext()
  const {
    messages,
    isStreaming,
    isExecuting,
    initialize,
    sendMessage,
    stop: stopStreaming,
    clearChat,
    getSessions,
    switchSession,
    deleteSession,
  } = useChat()

  const [settingsOpen, setSettingsOpen] = useState(false)
  useTheme(settings.theme)

  useEffect(() => {
    initialize()
  }, [initialize])

  const handleNavigate = (url: string) => {
    let finalUrl = url
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      finalUrl = 'https://' + url
    }
    chrome.tabs.update({ url: finalUrl })
  }

  return (
    <div className="h-screen flex flex-col bg-bg-primary text-text-primary">
      <Chat
        messages={messages}
        isStreaming={isStreaming}
        isExecuting={isExecuting}
        settings={settings}
        pageUrl={pageUrl}
        pageTitle={pageTitle}
        onSend={sendMessage}
        onStop={stopStreaming}
        onClear={clearChat}
        onOpenSettings={() => setSettingsOpen(true)}
        onNavigate={handleNavigate}
        onSwitchSession={switchSession}
        onNewSession={() => { clearChat() }}
        onDeleteSession={deleteSession}
        onUpdateSettings={updateSettings}
      />
      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onUpdate={updateSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  )
}
