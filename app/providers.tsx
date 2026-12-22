'use client'

import { useRouterNavigate } from '@/webmcp-agents/hooks/use-router-navigate'
import { webMCPTools } from '@/webmcp-agents/tools'
import { ShopperChat } from '@/components/layout/shopper-chat'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useAiSettingsStore } from '@/lib/stores/ai-settings'
import { useRehydrateStores } from '@/lib/stores/hydration'
import { WebAgentsProvider } from '@webmcp-agents/client/react'
import { ObserveAgents } from '@webmcp-agents/client/telemetry'
import { useSyncExternalStore, type ReactNode } from 'react'

const noSubscribe = () => () => {}

/** False on the server and during hydration, true once the page is running in the browser. */
const useInBrowser = () =>
  useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  )

export function Providers({ children }: { children: ReactNode }) {
  // open_product navigates with the App Router when no link to the product is on screen: no page load
  useRouterNavigate()
  // The cart and placed orders live in localStorage: read them once, after the first render, so hydration matches.
  useRehydrateStores()
  // A saved or removed API key (AI settings in the header) remounts the chat; /api/agents reads the new provider from
  // the settings cookie on the next request. The conversation and open state survive in sessionStorage.
  const revision = useAiSettingsStore((s) => s.revision)
  // The chat is browser-only: it makes a random conversation id while it renders (crypto.randomUUID), which Cache
  // Components refuses in the server prerender. chatRestoreScript holds a reloaded open chat's place until it mounts.
  const inBrowser = useInBrowser()
  return (
    <WebAgentsProvider tools={webMCPTools}>
      {/* the page's runs and tool calls become spans, sent to the agent server's /telemetry (a no-op when it has none) */}
      <ObserveAgents
        recordInputs={process.env.NODE_ENV === 'development'}
        recordOutputs={process.env.NODE_ENV === 'development'}
      />
      {/* instant, like the title attributes the tooltips replaced */}
      <TooltipProvider delayDuration={0} skipDelayDuration={0}>
        {children}
      </TooltipProvider>
      {inBrowser && <ShopperChat key={revision} />}
    </WebAgentsProvider>
  )
}
