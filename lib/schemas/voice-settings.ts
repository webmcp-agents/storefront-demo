import { MODEL_ID_PATTERN, type AiSettingsStatus } from '@/lib/ai/providers'
import { getVoiceProvider, VOICE_FEATURES, type VoiceFeatureId } from '@/lib/ai/voice-providers'
import { z } from 'zod'
import { CUSTOM_MODEL } from './ai-settings'

/** What a voice feature's form (voice mode or dictation) holds. */
export interface VoiceSettingsValues {
  provider: string
  /** A model id from the provider's list, or {@link CUSTOM_MODEL}. */
  model: string
  /** The typed model id, used when `model` is {@link CUSTOM_MODEL}. */
  customModel: string
  /** A newly typed key; empty keeps the saved one (same provider only). */
  apiKey: string
}

/**
 * A voice feature's form: a provider the feature takes, a model id matching {@link MODEL_ID_PATTERN}, and a key unless
 * one is saved for that same provider.
 *
 * @param feature - `voice` or `dictation`.
 * @param status - What is saved (from the settings status).
 * @returns A schema that puts each error on its field.
 */
export function voiceSettingsFormSchema(feature: VoiceFeatureId, status: AiSettingsStatus | null) {
  return z
    .object({ provider: z.string(), model: z.string(), customModel: z.string(), apiKey: z.string().trim() })
    .superRefine((v, ctx) => {
      const spec = getVoiceProvider(feature, v.provider)
      if (!spec) {
        ctx.addIssue({ code: 'custom', path: ['provider'], message: 'Choose a provider.' })
        return
      }
      const model = (v.model === CUSTOM_MODEL ? v.customModel : v.model).trim()
      if (!MODEL_ID_PATTERN.test(model))
        ctx.addIssue({
          code: 'custom',
          path: [v.model === CUSTOM_MODEL ? 'customModel' : 'model'],
          message: `Enter a model ID, such as ${spec.models[0]!.id}.`,
        })
      if (!v.apiKey && status?.[feature]?.provider !== v.provider)
        ctx.addIssue({ code: 'custom', path: ['apiKey'], message: `Enter your ${spec.label} API key.` })
    }) satisfies z.ZodType<VoiceSettingsValues>
}

/**
 * The form's starting values for one provider of a feature: the saved model when that provider is the saved one,
 * else its first model, and an empty key field.
 *
 * @param feature - `voice` or `dictation`.
 * @param provider - The provider to show; default the saved one, else the feature's first.
 * @param status - What is saved, or `null` before it has loaded.
 */
export function voiceSettingsValuesFor(
  feature: VoiceFeatureId,
  status: AiSettingsStatus | null,
  provider?: string,
): VoiceSettingsValues {
  const saved = status?.[feature]
  const spec = getVoiceProvider(feature, provider ?? saved?.provider) ?? VOICE_FEATURES[feature].providers[0]
  const savedModel = saved?.provider === spec.id ? saved.model : undefined
  const known = savedModel !== undefined && spec.models.some((m) => m.id === savedModel)
  return {
    provider: spec.id,
    model: savedModel ? (known ? savedModel : CUSTOM_MODEL) : spec.models[0]!.id,
    customModel: savedModel && !known ? savedModel : '',
    apiKey: '',
  }
}
