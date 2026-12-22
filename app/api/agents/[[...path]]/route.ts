import { realtimeFromSettings, serverModelsFromSettings, transcriptionFromSettings } from '@/lib/ai/model'
import { type AiSettingsJar, isEmptyJar, readAiSettingsJar } from '@/lib/ai/settings-cookie'
import { perVisitorLimit } from '@/lib/ai/voice-guard'
import { telemetry } from '@/lib/observability'
import { agents } from '@/webmcp-agents/agents/shopper'
import { skills } from '@/webmcp-agents/skills'
import { createWebMCPAgentServer, type AgentServerOptions, type BeforeFeature } from '@webmcp-agents/server'

/**
 * The store's agent server, at /api/agents. `GET /api/agents` is the manifest and starts the visitor's session (a
 * signed, httpOnly cookie every POST carries); `POST /api/agents/chat`, `/transcribe`, `/speech` and `/realtime` are
 * the features. Keys stay on the server: the page sends the agent's id, never a provider, a model id or a key.
 */

// Sessions are signed with WEB_AGENTS_SESSION_SECRET. A visitor's own model builds a server per request (below), so in
// development, without a secret, every server shares one random key for this process instead of making its own.
const sessionSecret =
  process.env.WEB_AGENTS_SESSION_SECRET ??
  (process.env.NODE_ENV === 'production' ? undefined : crypto.randomUUID() + crypto.randomUUID())

// A crude per-visitor cap on each paid voice call (in memory, per instance): every phrase, sentence and realtime
// session is a provider call on the server's key.
const voiceCaps: Partial<Record<BeforeFeature, (req: Request) => Response | undefined>> = {
  transcribe: perVisitorLimit(400),
  speech: perVisitorLimit(500),
  realtime: perVisitorLimit(20),
}

const shared = {
  agents,
  skills,
  session: sessionSecret ? { secret: sessionSecret } : undefined,
  voice: {
    // Dictation: one spoken phrase (WAV) at a time. WEB_AGENTS_TRANSCRIPTION_MODEL, default openai/gpt-4o-mini-transcribe.
    transcription: { maxDurationMs: 30_000 },
    // Read-aloud: one sentence of a reply at a time. WEB_AGENTS_SPEECH_MODEL, default openai/gpt-4o-mini-tts.
    speech: { voice: 'alloy', instructions: 'Speak warmly and briskly, like a helpful shop assistant.' },
    // Voice mode: a short-lived credential for one hosted realtime session (WEB_AGENTS_REALTIME_MODEL, default
    // openai/gpt-realtime) with the requesting agent's instructions and tools.
    realtime: {
      voice: 'marin',
      idleMs: 45_000,
      maxDurationMs: 5 * 60_000,
      // The default server VAD ends a turn at every short pause: "Actually, wait. Show me…" became three turns, the
      // short ones transcribed as nothing and each one started a reply the next cancelled. Semantic VAD waits until
      // the person has finished the thought. No transcription language: the provider detects it (the page's locale
      // would spell Arabic speech out in Latin letters).
      sessionConfig: {
        turnDetection: { type: 'semantic-vad' },
        inputAudioTranscription: { model: 'gpt-4o-transcribe' },
      },
    },
  },
  // Traces to LangWatch, off without LANGWATCH_API_KEY; also serves the page's spans at /api/agents/telemetry.
  telemetry,
  before: (req, { feature }) => voiceCaps[feature]?.(req),
} satisfies AgentServerOptions

// No visitor key: the server's own model (WEB_AGENTS_MODEL) and keys (OPENAI_API_KEY etc.) from process.env.
const server = createWebMCPAgentServer(shared)

/**
 * The voice options with the visitor's own voice mode and dictation models in place of the server's: a feature the
 * visitor set up runs on their key (and so shows in the chat, through the manifest), the others stay the server's.
 */
function voiceFromSettings(jar: AiSettingsJar): AgentServerOptions['voice'] {
  return {
    ...shared.voice,
    ...(jar.voice && { realtime: { ...shared.voice.realtime, model: realtimeFromSettings(jar.voice) } }),
    ...(jar.dictation && { transcription: { ...shared.voice.transcription, model: transcriptionFromSettings(jar.dictation) } }),
  }
}

/**
 * The visitor's own settings (the httpOnly `ai-settings` cookie, set from the header's AI settings sheet) win over
 * the server's: a server is built per request with their chat model (under the same name, "default", so the page's
 * chat needs no change when the setting does), their voice mode and their dictation, each only when they set it up.
 */
async function handler(req: Request): Promise<Response> {
  const jar = await readAiSettingsJar()
  if (isEmptyJar(jar)) return server.fetch(req)
  const chat = jar.active ? jar.providers[jar.active] : undefined
  return createWebMCPAgentServer({
    ...shared,
    ...(jar.active && chat && serverModelsFromSettings({ provider: jar.active, ...chat })),
    voice: voiceFromSettings(jar),
  }).fetch(req)
}

export const GET = handler
export const POST = handler
export const OPTIONS = handler
