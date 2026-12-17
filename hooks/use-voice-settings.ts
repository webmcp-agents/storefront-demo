'use client'

import { requestAiSettings } from '@/hooks/use-ai-settings'
import { getVoiceProvider, VOICE_FEATURES, type VoiceFeatureId, type VoiceProvider } from '@/lib/ai/voice-providers'
import { CUSTOM_MODEL } from '@/lib/schemas/ai-settings'
import { voiceSettingsFormSchema, type VoiceSettingsValues, voiceSettingsValuesFor } from '@/lib/schemas/voice-settings'
import { useAiSettingsStore } from '@/lib/stores/ai-settings'
import { zodResolver } from '@hookform/resolvers/zod'
import { type BaseSyntheticEvent, useId, useState } from 'react'
import { type Resolver, useForm, useWatch } from 'react-hook-form'

/**
 * One voice feature's settings (voice mode or dictation): its own provider, model and key, saved apart from the chat's.
 * Saving turns the feature on in the chat (the agent server's manifest then offers it); removing turns it off.
 *
 * @param feature - `voice` or `dictation`.
 * @returns The form, the chosen provider, the saved state, save and remove.
 */
export function useVoiceSettings(feature: VoiceFeatureId) {
  const status = useAiSettingsStore((s) => s.status)
  const commitStatus = useAiSettingsStore((s) => s.commitStatus)
  const [showKey, setShowKey] = useState(false)
  const [removing, setRemoving] = useState(false)
  const id = useId()

  // the schema reads which provider has a saved key, which changes after a save or removal: build it per call
  const resolver: Resolver<VoiceSettingsValues> = (values, context, options) =>
    zodResolver(voiceSettingsFormSchema(feature, useAiSettingsStore.getState().status))(values, context, options)
  const form = useForm<VoiceSettingsValues>({ resolver, defaultValues: voiceSettingsValuesFor(feature, status) })
  const [provider, model] = useWatch({ control: form.control, name: ['provider', 'model'] })

  const info = VOICE_FEATURES[feature]
  const spec: VoiceProvider = getVoiceProvider(feature, provider) ?? info.providers[0]
  const saved = status?.[feature]
  const savedKeyHint = saved?.provider === spec.id ? saved.keyHint : undefined

  /**
   * Switch to another provider: its saved model when it is the saved one, an empty key.
   *
   * @param next - The provider picked.
   */
  function setProvider(next: string) {
    if (next !== form.getValues('provider')) form.reset(voiceSettingsValuesFor(feature, status, next))
  }

  /**
   * Save valid settings; the chat remounts and shows the feature. A server error shows on the form.
   *
   * @param values - The validated values. An empty key keeps the saved one.
   */
  async function saveValid(values: VoiceSettingsValues) {
    try {
      const next = await requestAiSettings(
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            feature,
            provider: values.provider,
            model: (values.model === CUSTOM_MODEL ? values.customModel : values.model).trim(),
            apiKey: values.apiKey || undefined,
          }),
        },
        '',
        'Unable to save settings. Try again.',
      )
      commitStatus(next)
      form.reset(voiceSettingsValuesFor(feature, next))
    } catch (err) {
      form.setError('root', { message: err instanceof Error ? err.message : 'Unable to save settings. Try again.' })
    }
  }

  /** Turn the feature off: its key is removed; the chat stops offering it. */
  async function remove() {
    setRemoving(true)
    form.clearErrors('root')
    try {
      const next = await requestAiSettings({ method: 'DELETE' }, `?feature=${feature}`, '')
      commitStatus(next)
      form.reset(voiceSettingsValuesFor(feature, next))
    } catch {
      form.setError('root', { message: `Unable to turn off ${info.title.toLowerCase()}. Try again.` })
    } finally {
      setRemoving(false)
    }
  }

  const saving = form.formState.isSubmitting
  const savedSpec = saved ? getVoiceProvider(feature, saved.provider) : undefined
  const savedModel = savedSpec?.models.find((m) => m.id === saved?.model)?.label ?? saved?.model

  return {
    feature,
    info,
    form,
    providers: info.providers as readonly VoiceProvider[],
    setProvider,
    spec,
    /** The model select's value, to show the custom model field. */
    model,
    showKey,
    toggleShowKey: () => setShowKey((v) => !v),
    savedKeyHint,
    /** The provider the feature is saved with, for the "Key saved" mark. */
    savedProvider: saved?.provider,
    /** "OpenAI · GPT Realtime" when the feature is on. */
    activeLabel: savedSpec ? `${savedSpec.label} · ${savedModel}` : undefined,
    pending: saving ? ('save' as const) : removing ? ('remove' as const) : null,
    busy: saving || removing,
    ids: {
      provider: (p: string) => `${id}-provider-${p}`,
      model: `${id}-model`,
      custom: `${id}-custom`,
      customError: `${id}-custom-error`,
      key: `${id}-key`,
      keyHelp: `${id}-key-help`,
      keyError: `${id}-key-error`,
      rootError: `${id}-error`,
    },
    save: (e?: BaseSyntheticEvent) => form.handleSubmit(saveValid)(e),
    remove,
  }
}

/** What {@link useVoiceSettings} returns. */
export type VoiceSettingsModel = ReturnType<typeof useVoiceSettings>
