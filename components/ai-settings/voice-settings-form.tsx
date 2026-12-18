'use client'

import { Alert, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { SheetFooter } from '@/components/ui/sheet'
import { useVoiceSettings, type VoiceSettingsModel } from '@/hooks/use-voice-settings'
import type { VoiceFeatureId } from '@/lib/ai/voice-providers'
import { CUSTOM_MODEL } from '@/lib/schemas/ai-settings'
import { CircleCheck, Eye, EyeOff } from 'lucide-react'
import Link from 'next/link'
import { Controller } from 'react-hook-form'

/**
 * One voice feature's tab in the AI settings sheet (voice mode or dictation): its provider, model and API key, saved
 * apart from the chat's. Saved, the chat shows the feature's button; Turn off removes the key and the button.
 */
export function VoiceSettingsForm({ feature, children }: { feature: VoiceFeatureId; children?: React.ReactNode }) {
  const v = useVoiceSettings(feature)
  return (
    <form onSubmit={v.save} noValidate className="flex min-h-0 flex-1 flex-col">
      <FieldGroup className="flex-1 gap-6 overflow-y-auto overscroll-contain px-5 py-5">
        <p className="text-sm text-muted-foreground">{v.info.description}</p>
        {v.activeLabel && (
          <Alert role="status" className="border-0 bg-muted">
            <CircleCheck className="text-success" />
            <AlertTitle>
              {v.info.title} is on: {v.activeLabel}
            </AlertTitle>
          </Alert>
        )}
        {v.providers.length > 1 && <VoiceProviderField v={v} />}
        <VoiceModelField v={v} />
        <VoiceKeyField v={v} />
        <FieldError id={v.ids.rootError} errors={[v.form.formState.errors.root]} />
        {children}
      </FieldGroup>
      <SheetFooter>
        {v.activeLabel && (
          <Button variant="destructive" onClick={v.remove} disabled={v.busy}>
            {v.pending === 'remove' ? 'Turning off…' : `Turn off ${v.info.title.toLowerCase()}`}
          </Button>
        )}
        <Button type="submit" className="ms-auto" disabled={v.busy}>
          {v.pending === 'save' ? 'Saving…' : `Save ${v.info.title.toLowerCase()}`}
        </Button>
      </SheetFooter>
    </form>
  )
}

/** One card per provider the feature takes; "Key saved" on the saved one. */
function VoiceProviderField({ v }: { v: VoiceSettingsModel }) {
  return (
    <Controller
      name="provider"
      control={v.form.control}
      render={({ field }) => (
        <FieldSet>
          <FieldLegend variant="label">Provider</FieldLegend>
          <RadioGroup name={field.name} value={field.value} onValueChange={v.setProvider} className="grid-cols-2 gap-2">
            {v.providers.map((p) => (
              <FieldLabel key={p.id} htmlFor={v.ids.provider(p.id)}>
                <Field orientation="horizontal">
                  <FieldContent>
                    <FieldTitle>
                      {p.label}
                      {v.savedProvider === p.id && <Badge variant="secondary">Key saved</Badge>}
                    </FieldTitle>
                  </FieldContent>
                  <RadioGroupItem value={p.id} id={v.ids.provider(p.id)} />
                </Field>
              </FieldLabel>
            ))}
          </RadioGroup>
        </FieldSet>
      )}
    />
  )
}

/** The provider's models, plus "Custom model ID…" for any other. */
function VoiceModelField({ v }: { v: VoiceSettingsModel }) {
  return (
    <>
      <Controller
        name="model"
        control={v.form.control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid || undefined}>
            <FieldLabel htmlFor={v.ids.model}>Model</FieldLabel>
            <NativeSelect {...field} id={v.ids.model} aria-invalid={fieldState.invalid || undefined}>
              {v.spec.models.map((m) => (
                <NativeSelectOption key={m.id} value={m.id}>
                  {m.label}
                </NativeSelectOption>
              ))}
              <NativeSelectOption value={CUSTOM_MODEL}>Custom model ID…</NativeSelectOption>
            </NativeSelect>
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />
      {v.model === CUSTOM_MODEL && (
        <Controller
          name="customModel"
          control={v.form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid || undefined}>
              <FieldLabel htmlFor={v.ids.custom}>Model ID</FieldLabel>
              <Input
                {...field}
                id={v.ids.custom}
                placeholder={v.spec.models[0]?.id}
                autoComplete="off"
                spellCheck={false}
                aria-invalid={fieldState.invalid || undefined}
                aria-describedby={fieldState.invalid ? v.ids.customError : undefined}
                className="font-mono"
              />
              <FieldError id={v.ids.customError} errors={[fieldState.error]} />
            </Field>
          )}
        />
      )}
    </>
  )
}

/** The key with a show/hide toggle; its help is the saved key's last digits, or where to get one. */
function VoiceKeyField({ v }: { v: VoiceSettingsModel }) {
  const { ids } = v
  return (
    <Controller
      name="apiKey"
      control={v.form.control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid || undefined}>
          <FieldLabel htmlFor={ids.key}>API key</FieldLabel>
          <InputGroup>
            <InputGroupInput
              {...field}
              id={ids.key}
              type={v.showKey ? 'text' : 'password'}
              placeholder={v.savedKeyHint ? `•••• ${v.savedKeyHint}` : v.spec.keyPlaceholder}
              autoComplete="off"
              spellCheck={false}
              aria-describedby={`${ids.keyHelp}${fieldState.invalid ? ` ${ids.keyError}` : ''}`}
              aria-invalid={fieldState.invalid || undefined}
              className="font-mono"
            />
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                size="icon-sm"
                onClick={v.toggleShowKey}
                aria-label={v.showKey ? 'Hide API key' : 'Show API key'}
                aria-pressed={v.showKey}
              >
                {v.showKey ? <EyeOff /> : <Eye />}
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
          <FieldDescription id={ids.keyHelp}>
            {v.savedKeyHint ? (
              <>Saved key ending in {v.savedKeyHint}. Leave this empty to keep it.</>
            ) : v.spec.keysUrl ? (
              <Button asChild variant="link" size="xs" className="h-auto px-0 text-caption text-muted-foreground underline">
                <Link href={v.spec.keysUrl} target="_blank" rel="noreferrer">
                  Get your API key from {v.spec.label}
                </Link>
              </Button>
            ) : (
              <>Paste your {v.spec.label} API key.</>
            )}
          </FieldDescription>
          <FieldError id={ids.keyError} errors={[fieldState.error]} />
        </Field>
      )}
    />
  )
}
