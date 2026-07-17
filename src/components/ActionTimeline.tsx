import type { ActionResult } from '@/types'

interface ActionTimelineProps {
  results: ActionResult[]
}

export default function ActionTimeline({ results }: ActionTimelineProps) {
  if (results.length === 0) return null

  return (
    <div className="px-4 py-3 border-b border-border-color bg-bg-secondary">
      <div className="flex items-center gap-2 mb-2">
        <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
        <span className="text-xs font-medium text-text-secondary">Executing Actions</span>
      </div>
      <div className="space-y-1">
        {results.map((result, i) => {
          const isRunning = result.status === 'running'
          const isSuccess = result.status === 'success'
          const isFailed = result.status === 'failed'

          return (
            <div key={i} className="flex items-center gap-2 text-xs">
              <span className={`w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 ${
                isRunning ? 'bg-accent/20' : isSuccess ? 'bg-success/20' : 'bg-danger/20'
              }`}>
                {isRunning ? (
                  <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
                ) : isSuccess ? (
                  <span className="text-success text-[10px]">✓</span>
                ) : (
                  <span className="text-danger text-[10px]">✗</span>
                )}
              </span>
              <span className="font-mono text-text-secondary">{result.action.type}</span>
              {result.action.selector && (
                <span className="text-text-tertiary truncate max-w-[120px]">{result.action.selector}</span>
              )}
              {result.error && <span className="text-danger ml-auto">{result.error}</span>}
            </div>
          )
        })}
      </div>
    </div>
  )
}
