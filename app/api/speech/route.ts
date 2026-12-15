import { perVisitorLimit } from '@/lib/ai/voice-guard'
import { createSpeechHandler } from '@webmcp-agents/chat/server'

/**
 * Read-aloud: the chat's cloud speaker posts one sentence of a reply at a time and plays the audio. The model is
 * `WEB_AGENTS_SPEECH_MODEL` (default `openai/gpt-4o-mini-tts`) on the server's own key.
 */
const handler = createSpeechHandler({
  voice: 'alloy',
  instructions: 'Speak warmly and briskly, like a helpful shop assistant.',
  guard: perVisitorLimit(500),
})

export const GET = handler
export const POST = handler
export const OPTIONS = handler
