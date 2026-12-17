'use client'

import { useAiSettingsStore } from '@/lib/stores/ai-settings'
import { useWebAgents } from '@webmcp-agents/client/react'
import { useEffect, useRef } from 'react'

/**
 * Read the agent server's manifest again after every save or removal in AI settings: what it offers (the chat model,
 * voice mode, dictation) follows the visitor's keys, and the chat shows a feature's button only while the manifest
 * says it is on. The first load reads it already.
 */
export function useRefreshAgentServer() {
  const { server } = useWebAgents()
  const revision = useAiSettingsStore((s) => s.revision)
  const seen = useRef(revision)
  useEffect(() => {
    if (revision === seen.current) return
    seen.current = revision
    void server?.refresh()
  }, [revision, server])
}
