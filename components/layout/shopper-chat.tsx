'use client'

import { useThemeToggle } from '@/hooks/use-theme-toggle'
import { ASSISTANT_PROMPTS } from '@/lib/data/assistant'
import { shopperAgent } from '@/webmcp-agents/agents/shopper'
import { AgentChat } from '@webmcp-agents/client/chat'
// import { dga } from '@webmcp-agents/client/themes/dga'
import { catalog } from '@webmcp-agents/client/ui'

/**
 * The docked shopping assistant. It talks to the agent server at /api/agents (the provider reads its manifest):
 * the model, dictation, read-aloud and voice mode are whatever the server turns on, so no engine is passed here.
 */
export function ShopperChat() {
  const { isDark } = useThemeToggle()
  // Restoring to before a message brings back that turn's cart and page.
  // A reload with the chat open is docked before the first paint (chatRestoreScript); hand over to the real panel.
  // useEffect(endChatRestore, [])
  return (
    <AgentChat
      agent={shopperAgent}
      layout="docked"
      position={'bottom-left'}
      suggestions={ASSISTANT_PROMPTS}
      ui={catalog}
      colorScheme={isDark ? 'dark' : 'light'}
    />
  )
}
