import type { ChatMessage } from '@/types'
import MarkdownRenderer from './MarkdownRenderer'

interface MessageProps {
  message: ChatMessage
}

export default function Message({ message }: MessageProps) {
  const isUser = message.role === 'user'

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-3`}>
      <div
        className={`max-w-[85%] rounded-xl px-4 py-2.5 ${
          isUser
            ? 'bg-accent text-white rounded-br-md'
            : 'bg-bg-secondary text-text-primary rounded-bl-md border border-border-color'
        }`}
      >
        {isUser ? (
          <p className="text-sm whitespace-pre-wrap">{message.content}</p>
        ) : (
          <>
            <MarkdownRenderer content={message.content} />
            {message.actions && message.actions.actions.length > 0 && (
              <div className="mt-3 pt-3 border-t border-border-color">
                <p className="text-xs text-text-tertiary mb-1 font-medium">PLANNED ACTIONS</p>
                {message.actions.reasoning && (
                  <p className="text-xs text-text-secondary mb-2 italic">{message.actions.reasoning}</p>
                )}
                <div className="space-y-1">
                  {message.actions.actions.map((action, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs text-text-secondary">
                      <span className="w-5 h-5 rounded-full bg-bg-tertiary flex items-center justify-center text-[10px] font-bold">
                        {i + 1}
                      </span>
                      <span className="font-mono text-accent">{action.type}</span>
                      {action.selector && <span className="text-text-tertiary">{action.selector}</span>}
                      {action.text && <span className="text-text-tertiary truncate max-w-[150px]">"{action.text}"</span>}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {message.results && message.results.length > 0 && (
              <div className="mt-3 pt-3 border-t border-border-color">
                <p className="text-xs text-text-tertiary mb-1 font-medium">RESULTS</p>
                <div className="space-y-1">
                  {message.results.map((result, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs">
                      <span className={
                        result.status === 'success' ? 'text-success' :
                        result.status === 'failed' ? 'text-danger' : 'text-warning'
                      }>
                        {result.status === 'success' ? '✓' : result.status === 'failed' ? '✗' : '○'}
                      </span>
                      <span className="font-mono text-text-secondary">{result.action.type}</span>
                      {result.action.selector && (
                        <span className="text-text-tertiary truncate max-w-[120px]">{result.action.selector}</span>
                      )}
                      {result.error && <span className="text-danger">{result.error}</span>}
                      {(() => {
                        if (result.data && typeof result.data === 'object' && 'text' in result.data) {
                          const txt = String((result.data as Record<string, unknown>).text).slice(0, 80)
                          return <span className="text-text-tertiary truncate max-w-[150px]">"{txt}"</span>
                        }
                        return null
                      })()}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
