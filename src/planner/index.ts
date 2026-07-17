import type { Action, ActionPlan, ActionResult, ChatMessage } from '@/types'
import { chatComplete } from '@/services/openrouter'
import { formatPageForPrompt, buildSimplifiedDOM } from '@/utils/dom'
import { generateId, parseJSON } from '@/utils/format'

function createSystemPrompt(): string {
  return `You are an AI browser agent planner. Given a user request and the current page context, create a JSON action plan.

Respond ONLY with a valid JSON object in this exact format:
{
  "reasoning": "Brief explanation of what you plan to do",
  "actions": [
    {
      "type": "click|type|select|hover|scroll|wait|read|extract|navigate|press_key",
      "selector": "CSS selector for the element (only for element-based actions)",
      "text": "text to type (only for type action)",
      "value": "value to select (only for select action) or scroll amount",
      "url": "URL to navigate to (only for navigate action)",
      "key": "key to press (only for press_key action)",
      "timeout": 5000,
      "description": "What this action does"
    }
  ]
}

Rules:
1. Always include a "reasoning" field explaining your plan
2. Use precise CSS selectors based on the page content provided
3. Break complex tasks into small, individual actions
4. Use "read" action to check page state before making decisions
5. Use "wait" action before interacting with dynamic elements
6. For form filling, type into each field individually
7. Never include markdown code blocks - only raw JSON
8. If you cannot create a plan, set actions to empty array and explain why`
}

function createUserPrompt(userMessage: string, pageText: string): string {
  return `User request: "${userMessage}"

Current page content:
${pageText}

Create a JSON action plan to accomplish this request.`
}

function getResultSummary(results: ActionResult[]): string {
  return results.map((r, i) => {
    const status = r.status === 'success' ? '✓' : '✗'
    const data = r.data ? ` Data: ${JSON.stringify(r.data).slice(0, 200)}` : ''
    const error = r.error ? ` Error: ${r.error}` : ''
    return `${i + 1}. ${status} ${r.action.type}${r.action.selector ? ` (${r.action.selector})` : ''}${data}${error}`
  }).join('\n')
}

export class Planner {
  async createPlan(
    userMessage: string,
    previousMessages: ChatMessage[],
    previousResults?: ActionResult[]
  ): Promise<ActionPlan> {
    try {
      const dom = buildSimplifiedDOM()
      const pageText = formatPageForPrompt(dom)

      let contextText = pageText
      if (previousResults && previousResults.length > 0) {
        contextText += `\n\nPrevious action results:\n${getResultSummary(previousResults)}`
      }

      const systemMsg: ChatMessage = {
        id: generateId(),
        role: 'system',
        content: createSystemPrompt(),
        timestamp: Date.now(),
      }

      const userMsg: ChatMessage = {
        id: generateId(),
        role: 'user',
        content: createUserPrompt(userMessage, contextText),
        timestamp: Date.now(),
      }

      const allMessages = [...previousMessages.slice(-10), systemMsg, userMsg]

      const response = await chatComplete(allMessages, '')
      const parsed = parseJSON(response)

      if (parsed && typeof parsed === 'object') {
        const plan = parsed as ActionPlan
        if (Array.isArray(plan.actions)) {
          return {
            actions: plan.actions.map((a) => ({
              ...a,
              timeout: a.timeout || 5000,
              description: a.description || `${a.type} ${a.selector || a.url || a.key || ''}`,
            })),
            reasoning: plan.reasoning || 'Created action plan based on page analysis',
          }
        }
      }

      return {
        actions: [],
        reasoning: 'Could not parse plan from AI response. The AI may be responding directly.',
      }
    } catch (err) {
      return {
        actions: [],
        reasoning: err instanceof Error ? err.message : 'Failed to create plan',
      }
    }
  }

  async decideNextStep(
    results: ActionResult[],
    userGoal: string,
    messages: ChatMessage[]
  ): Promise<{ plan: ActionPlan; isComplete: boolean }> {
    const hasFailures = results.some((r) => r.status === 'failed')
    const allSuccess = results.every((r) => r.status === 'success')

    if (!hasFailures && allSuccess && results.length > 0) {
      const resultSummary = getResultSummary(results)

      const checkMsg: ChatMessage = {
        id: generateId(),
        role: 'user',
        content: `I executed these actions to "${userGoal}":\n${resultSummary}\n\nIs the goal completed? If not, what next actions should I take?`,
        timestamp: Date.now(),
      }

      const dom = buildSimplifiedDOM()
      const pageText = formatPageForPrompt(dom)

      try {
        const response = await chatComplete(
          [
            {
              id: generateId(),
              role: 'system',
              content: 'Respond with a JSON action plan if more actions are needed, or {"complete": true} if done.',
              timestamp: Date.now(),
            },
            checkMsg,
          ],
          pageText
        )

        const parsed = parseJSON(response)
        if (parsed && typeof parsed === 'object') {
          const typed = parsed as { complete?: boolean; actions?: Action[]; reasoning?: string }
          if (typed.complete) {
            return { plan: { actions: [] }, isComplete: true }
          }
          if (Array.isArray(typed.actions) && typed.actions.length > 0) {
            return {
              plan: {
                actions: typed.actions.map((a) => ({ ...a, timeout: a.timeout || 5000 })),
                reasoning: typed.reasoning || 'Continuing with more actions',
              },
              isComplete: false,
            }
          }
        }
      } catch {}

      return { plan: { actions: [] }, isComplete: true }
    }

    if (hasFailures) {
      const failedActions = results.filter((r) => r.status === 'failed')
      const recoveryPlan = await this.createPlan(
        `I tried to ${userGoal} but some actions failed: ${failedActions.map((f) => `${f.action.type} on ${f.action.selector}: ${f.error}`).join('; ')}. Please try alternative selectors or approaches.`,
        messages
      )
      if (recoveryPlan.actions.length > 0) {
        return { plan: recoveryPlan, isComplete: false }
      }
    }

    return { plan: { actions: [] }, isComplete: true }
  }
}
