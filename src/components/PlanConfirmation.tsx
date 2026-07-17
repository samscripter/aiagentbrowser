import type { ActionPlan } from '@/types'

interface PlanConfirmationProps {
  plan: ActionPlan
  onConfirm: () => void
  onCancel: () => void
  isExecuting: boolean
}

export default function PlanConfirmation({ plan, onConfirm, onCancel, isExecuting }: PlanConfirmationProps) {
  if (!plan.actions.length) return null

  return (
    <div className="px-4 py-3 border-b border-border-color bg-bg-secondary">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-medium text-text-primary">Action Plan</span>
        <div className="flex gap-2">
          <button
            onClick={onCancel}
            disabled={isExecuting}
            className="px-2.5 py-1 text-xs rounded-lg bg-bg-tertiary text-text-secondary hover:text-text-primary transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={isExecuting}
            className="px-2.5 py-1 text-xs rounded-lg bg-accent text-white hover:bg-accent-hover transition-colors disabled:opacity-50 flex items-center gap-1"
          >
            {isExecuting ? (
              <>
                <span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Running...
              </>
            ) : (
              <>
                <span>▶</span>
                Execute ({plan.actions.length})
              </>
            )}
          </button>
        </div>
      </div>

      {plan.reasoning && (
        <p className="text-xs text-text-secondary mb-2 italic">{plan.reasoning}</p>
      )}

      <div className="space-y-1">
        {plan.actions.map((action, i) => (
          <div key={i} className="flex items-center gap-2 text-xs text-text-secondary py-0.5">
            <span className="w-4 h-4 rounded-full bg-bg-tertiary flex items-center justify-center text-[10px] font-bold flex-shrink-0">
              {i + 1}
            </span>
            <span className="font-mono text-accent flex-shrink-0">{action.type}</span>
            {action.selector && (
              <span className="text-text-tertiary truncate">{action.selector}</span>
            )}
            {action.text && (
              <span className="text-text-tertiary truncate max-w-[120px]">"{action.text}"</span>
            )}
            {action.url && (
              <span className="text-text-tertiary truncate max-w-[120px]">{action.url}</span>
            )}
            {action.value && (
              <span className="text-text-tertiary">= {action.value}</span>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
