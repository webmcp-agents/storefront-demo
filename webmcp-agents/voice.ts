/**
 * The chat's voice pieces, made once per page. None holds a key: the routes read the server's.
 *   - dictation posts each phrase to /api/transcribe;
 *   - read-aloud posts each sentence of a reply to /api/speech;
 *   - voice mode is a hosted realtime session that /api/realtime mints a credential for.
 * Nothing here touches the microphone: the chat asks for it when the shopper presses a voice button.
 */
import { openai } from '@ai-sdk/openai'
import { createServerSpeaker, createServerTranscriber } from '@webmcp-agents/client/voice'
import { createRealtimeVoice } from '@webmcp-agents/voice/realtime'

/** Dictation into the chat's message box. */
export const transcriber = createServerTranscriber({ endpoint: '/api/transcribe' })

/** Read-aloud: a speaker button on each finished reply. */
export const speaker = createServerSpeaker({ endpoint: '/api/speech' })

/** Hands-free voice mode: the model object holds no key; /api/realtime mints a credential per session. */
export const voice = createRealtimeVoice({
  model: openai.experimental_realtime('gpt-realtime'),
  endpoint: '/api/realtime',
})
