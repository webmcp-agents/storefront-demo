'use client'

import { AiSettingsFooter } from '@/components/ai-settings/ai-settings-footer'
import { AiSettingsTrigger } from '@/components/ai-settings/ai-settings-trigger'
import { ApiKeyField } from '@/components/ai-settings/api-key-field'
import { KeyStorageNote } from '@/components/ai-settings/key-storage-note'
import { ModelField } from '@/components/ai-settings/model-field'
import { ProviderField } from '@/components/ai-settings/provider-field'
import { VoiceSettingsForm } from '@/components/ai-settings/voice-settings-form'
import { Alert, AlertTitle } from '@/components/ui/alert'
import { FieldError, FieldGroup } from '@/components/ui/field'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAiSettings } from '@/hooks/use-ai-settings'
import { useRefreshAgentServer } from '@/hooks/use-refresh-agent-server'
import { VOICE_FEATURE_IDS, VOICE_FEATURES } from '@/lib/ai/voice-providers'
import { CircleCheck } from 'lucide-react'

/**
 * The header's key button and the sheet behind it, one tab per feature: Chat (the provider, model and API key the
 * assistant answers with), Voice (voice mode) and Dictation (the microphone in the message box), each with its own
 * key. Keys go to the server, which keeps them in an encrypted, httpOnly session cookie; the page never sees them again.
 */
export function AiSettings() {
  const ai = useAiSettings()
  useRefreshAgentServer()

  return (
    <Sheet open={ai.open} onOpenChange={ai.setOpen}>
      <AiSettingsTrigger configured={ai.configured} activeLabel={ai.activeLabel} />

      <SheetContent layer="top" closeLabel="Close AI settings">
        <SheetHeader>
          <SheetTitle>AI settings</SheetTitle>
          <SheetDescription>Use your own API keys for the shopping assistant.</SheetDescription>
        </SheetHeader>

        <Tabs defaultValue="chat" className="min-h-0 flex-1 gap-0">
          <div className="px-5 pt-4">
            <TabsList aria-label="AI features">
              <TabsTrigger value="chat">Chat</TabsTrigger>
              {VOICE_FEATURE_IDS.map((f) => (
                <TabsTrigger key={f} value={f}>
                  {VOICE_FEATURES[f].label}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          <TabsContent value="chat">
            <form onSubmit={ai.save} noValidate className="flex min-h-0 flex-1 flex-col">
              <FieldGroup className="flex-1 gap-6 overflow-y-auto overscroll-contain px-5 py-5">
                {ai.activeLabel && (
                  <Alert role="status" className="border-0 bg-muted">
                    <CircleCheck className="text-success" />
                    <AlertTitle>Connected to {ai.activeLabel}</AlertTitle>
                  </Alert>
                )}
                <ProviderField ai={ai} />
                <ModelField ai={ai} />
                <ApiKeyField ai={ai} />
                <FieldError id={ai.ids.rootError} errors={[ai.form.formState.errors.root]} />
                <KeyStorageNote />
              </FieldGroup>
              <AiSettingsFooter ai={ai} />
            </form>
          </TabsContent>

          {VOICE_FEATURE_IDS.map((f) => (
            <TabsContent key={f} value={f}>
              <VoiceSettingsForm feature={f}>
                <KeyStorageNote />
              </VoiceSettingsForm>
            </TabsContent>
          ))}
        </Tabs>
      </SheetContent>
    </Sheet>
  )
}
