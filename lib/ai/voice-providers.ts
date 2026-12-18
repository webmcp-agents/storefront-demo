/**
 * The voice features a visitor can bring their own key for, and the providers each one takes. Shared by the settings
 * sheet (labels, model lists) and the agent route (which model to build). Nothing secret lives here.
 *
 *   - `voice`: voice mode, a hosted realtime session (the chat's voice button).
 *   - `dictation`: speech to text in the message box (the chat's microphone button).
 *
 * Model ids from each provider's AI SDK package (checked 2026-12-17); "Custom model ID" in the sheet takes any other.
 */
export const VOICE_FEATURES = {
  voice: {
    label: 'Voice',
    title: 'Voice mode',
    description: 'Talk with the assistant: it listens, answers out loud and uses the page as you speak.',
    providers: [
      {
        id: 'openai',
        label: 'OpenAI',
        keyPlaceholder: 'sk-…',
        keysUrl: 'https://platform.openai.com/api-keys',
        models: [
          { id: 'gpt-realtime', label: 'GPT Realtime' },
          { id: 'gpt-realtime-mini', label: 'GPT Realtime Mini' },
        ],
      },
    ],
  },
  dictation: {
    label: 'Dictation',
    title: 'Dictation',
    description: 'Speak instead of typing: your words are written into the message box.',
    providers: [
      {
        id: 'openai',
        label: 'OpenAI',
        keyPlaceholder: 'sk-…',
        keysUrl: 'https://platform.openai.com/api-keys',
        models: [
          { id: 'gpt-4o-transcribe', label: 'GPT-4o Transcribe' },
          { id: 'gpt-4o-mini-transcribe', label: 'GPT-4o Mini Transcribe' },
          { id: 'whisper-1', label: 'Whisper' },
        ],
      },
      {
        id: 'elevenlabs',
        label: 'ElevenLabs',
        keyPlaceholder: 'Your ElevenLabs API key',
        keysUrl: 'https://elevenlabs.io/app/settings/api-keys',
        models: [{ id: 'scribe_v2', label: 'Scribe v2' }],
      },
    ],
  },
} as const satisfies Record<string, VoiceFeature>

/** One entry in {@link VOICE_FEATURES}. */
export interface VoiceFeature {
  /** The sheet's tab. */
  label: string
  /** The section's heading. */
  title: string
  /** What turning it on gives the visitor. */
  description: string
  /** The providers it takes, the default first. */
  providers: readonly VoiceProvider[]
}

/** A provider of one voice feature. */
export interface VoiceProvider {
  /** Stored in the settings cookie. */
  id: string
  label: string
  keyPlaceholder: string
  keysUrl?: string
  /** Models the sheet offers, the default first. */
  models: readonly { id: string; label: string }[]
}

/** `voice` or `dictation`. */
export type VoiceFeatureId = keyof typeof VOICE_FEATURES

/** A provider id of a feature, e.g. `elevenlabs` for `dictation`. */
export type VoiceProviderId<F extends VoiceFeatureId = VoiceFeatureId> = (typeof VOICE_FEATURES)[F]['providers'][number]['id']

/** The voice features, in the sheet's order. */
export const VOICE_FEATURE_IDS = Object.keys(VOICE_FEATURES) as VoiceFeatureId[]

/**
 * Whether a value is a voice feature id: check ids that arrive in requests with it.
 *
 * @param value - Anything.
 */
export const isVoiceFeatureId = (value: unknown): value is VoiceFeatureId =>
  typeof value === 'string' && Object.hasOwn(VOICE_FEATURES, value)

/**
 * A feature's provider, or undefined when the feature does not take it.
 *
 * @param feature - The feature.
 * @param provider - An untrusted provider id.
 */
export const getVoiceProvider = (feature: VoiceFeatureId, provider: unknown): VoiceProvider | undefined =>
  (VOICE_FEATURES[feature].providers as readonly VoiceProvider[]).find((p) => p.id === provider)

/** What the settings endpoint reports for a saved voice feature: never the key, only its last four characters. */
export interface SavedVoiceFeature {
  provider: string
  model: string
  keyHint: string
}
