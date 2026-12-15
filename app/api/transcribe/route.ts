import { perVisitorLimit } from '@/lib/ai/voice-guard'
import { createTranscriptionHandler } from '@webmcp-agents/chat/server'

/**
 * Dictation: the chat's cloud transcriber posts one spoken phrase (WAV) at a time and gets its text back. The model is
 * `WEB_AGENTS_TRANSCRIPTION_MODEL` (default `openai/gpt-4o-mini-transcribe`) on the server's own key; without one the
 * chat's microphone button says voice isn't set up. Audio is never stored or logged.
 */
const handler = createTranscriptionHandler({ maxDurationMs: 30_000, guard: perVisitorLimit(400) })

export const GET = handler
export const POST = handler
export const OPTIONS = handler
