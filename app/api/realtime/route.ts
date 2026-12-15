import { perVisitorLimit } from '@/lib/ai/voice-guard'
import { agents } from '@/webmcp-agents/agents/shopper'
import { createRealtimeHandler } from '@webmcp-agents/chat/server'

/**
 * Voice mode: mints a short-lived credential for one hosted realtime session (`WEB_AGENTS_REALTIME_MODEL`, default
 * `openai/gpt-realtime`) with the shopper agent's instructions and tool selection, set here on the server. The browser
 * talks to the provider with the credential alone; the key never leaves the server.
 */
const handler = createRealtimeHandler({
  agents,
  voice: 'marin',
  idleMs: 45_000,
  maxDurationMs: 5 * 60_000,
  // The default server VAD ends a turn at every short pause: "Actually, wait. Show me…" became three turns, the short
  // ones transcribed as nothing (missing from the chat) and each one started a reply the next cancelled. Semantic VAD
  // waits until the person has finished the thought.
  // No transcription language: the provider detects it. The page would send the chat's locale (English here), which
  // spells Arabic speech out in Latin letters in the chat ("Heyarod Lee الجواكت…").
  sessionConfig: { turnDetection: { type: 'semantic-vad' }, inputAudioTranscription: { model: 'gpt-4o-mini-transcribe' } },
  guard: perVisitorLimit(20),
})

export const GET = handler
export const POST = handler
export const OPTIONS = handler
