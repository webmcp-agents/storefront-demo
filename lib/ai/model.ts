import { createDeepSeek } from '@ai-sdk/deepseek'
import { createElevenLabs } from '@ai-sdk/elevenlabs'
import { createOpenAI } from '@ai-sdk/openai'
import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import type {
  AgentServerOptions,
  LanguageModelInstance,
  RealtimeModelSource,
  TranscriptionModelInstance,
} from '@webmcp-agents/server'
import { getAiProvider, type AiProviderId } from './providers'
import type { AiSettings, VoiceSettings } from './settings-cookie'

/**
 * The model for a visitor's own settings. Z.ai and Moonshot speak the OpenAI chat API at their own base URL. HUMAIN
 * is not built here: see {@link serverModelsFromSettings}.
 *
 * @param settings - The active provider's {@link AiSettings}.
 * @param settings.provider - Which provider to build.
 * @param settings.model - The model id to ask it for.
 * @param settings.apiKey - The visitor's key for that provider.
 * @returns An AI SDK model; nothing is sent until it is used.
 * @remarks Server only: the key must never reach the browser.
 */
export function modelFromSettings({
  provider,
  model,
  apiKey,
}: AiSettings & { provider: Exclude<AiProviderId, 'humain'> }): LanguageModelInstance {
  switch (provider) {
    case 'openai':
      return createOpenAI({ apiKey })(model)
    case 'deepseek':
      return createDeepSeek({ apiKey })(model)
    case 'zai':
    case 'moonshot': {
      const spec = getAiProvider(provider)
      return createOpenAICompatible({ name: provider, apiKey, baseURL: spec.baseURL! })(model)
    }
  }
}

/**
 * What the agent server needs to run on a visitor's own settings: its `models` (one, named "default"), and for HUMAIN
 * the key as `env`.
 *
 * HUMAIN Node goes through the server's own `humain` provider instead of a model built here: the package knows which
 * Node models cannot stream and answers those whole, and words Node's errors.
 *
 * @param settings - The active provider's {@link AiSettings}.
 * @returns Options to spread into `createWebMCPAgentServer`.
 * @remarks Server only: the key must never reach the browser.
 */
export function serverModelsFromSettings(settings: AiSettings): Pick<AgentServerOptions, 'models' | 'env'> {
  if (settings.provider === 'humain') {
    return {
      models: { default: { provider: 'humain', model: settings.model } },
      env: { ...process.env, HUMAIN_NODE_API_KEY: settings.apiKey },
    }
  }
  return { models: { default: modelFromSettings({ ...settings, provider: settings.provider }) } }
}

/**
 * Voice mode on the visitor's own key: the realtime factory the server mints a session credential with.
 *
 * @param settings - The `voice` settings from the cookie.
 * @returns A `RealtimeModelSource` for `voice.realtime.model`.
 * @remarks Server only: the key must never reach the browser (the browser gets a short-lived session credential).
 */
export function realtimeFromSettings({ model, apiKey }: VoiceSettings): RealtimeModelSource {
  return { realtime: createOpenAI({ apiKey }).experimental_realtime, model, provider: 'openai' }
}

/**
 * Dictation on the visitor's own key: the transcription model each spoken phrase goes to.
 *
 * @param settings - The `dictation` settings from the cookie.
 * @returns A transcription model for `voice.transcription.model`.
 * @remarks Server only: the key must never reach the browser.
 */
export function transcriptionFromSettings({ provider, model, apiKey }: VoiceSettings): TranscriptionModelInstance {
  return provider === 'elevenlabs'
    ? createElevenLabs({ apiKey }).transcription(model)
    : createOpenAI({ apiKey }).transcription(model)
}
