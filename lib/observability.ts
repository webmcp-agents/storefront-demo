import type { ObservabilityConfig } from '@webmcp-agents/server'
import { LangWatchExporter } from 'langwatch/observability'

/**
 * The agent server's telemetry: one LangWatch trace per chat turn, with the page's tool calls in it. Off without
 * LANGWATCH_API_KEY, which the exporter reads itself, so the demo runs the same with no LangWatch account.
 */
export const telemetry: ObservabilityConfig | undefined = process.env.LANGWATCH_API_KEY
  ? {
      serviceName: 'storefront-demo',
      exporters: [new LangWatchExporter()],
      // The AI SDK's own ai.* spans, which LangWatch's AI SDK integration reads.
      conventions: 'legacy',
      // LangWatch groups the turns of one conversation into a thread by this key.
      metadataMapping: { 'webmcp.conversation.id': 'langwatch.thread.id' },
      // The person's messages and the model's answers, in development only: a deployed demo never sends visitors' text.
      recordInputs: process.env.NODE_ENV === 'development',
      recordOutputs: process.env.NODE_ENV === 'development',
    }
  : undefined
