import { type AiSettingsStatus, isAiProviderId, MODEL_ID_PATTERN } from '@/lib/ai/providers'
import { getVoiceProvider, isVoiceFeatureId, VOICE_FEATURE_IDS, type VoiceFeatureId } from '@/lib/ai/voice-providers'
import {
  type AiSettingsJar,
  MAX_API_KEY_LENGTH,
  MissingAiSettingsSecretError,
  readAiSettingsJar,
  writeAiSettingsJar,
} from '@/lib/ai/settings-cookie'

const noStore = { 'cache-control': 'no-store' }

const fail = (error: string) => Response.json({ error }, { status: 400, headers: noStore })

/** What's saved, without the keys: the page can't read the httpOnly cookie, so it asks here. */
function statusOf(jar: AiSettingsJar): AiSettingsStatus {
  const saved: AiSettingsStatus['saved'] = {}
  for (const [id, entry] of Object.entries(jar.providers)) {
    if (isAiProviderId(id) && entry) saved[id] = { model: entry.model, keyHint: entry.apiKey.slice(-4) }
  }
  const voice: Pick<AiSettingsStatus, VoiceFeatureId> = {}
  for (const feature of VOICE_FEATURE_IDS) {
    const entry = jar[feature]
    if (entry) voice[feature] = { provider: entry.provider, model: entry.model, keyHint: entry.apiKey.slice(-4) }
  }
  const active = jar.active ? saved[jar.active] : undefined
  return jar.active && active
    ? { configured: true, provider: jar.active, model: active.model, keyHint: active.keyHint, saved, ...voice }
    : { configured: false, saved, ...voice }
}

/** Write the jar, or say the site can't (no encryption secret in production). */
async function save(next: AiSettingsJar): Promise<Response> {
  try {
    await writeAiSettingsJar(next)
  } catch (err) {
    if (!(err instanceof MissingAiSettingsSecretError)) throw err
    console.error(`[ai-settings] ${err.message}`)
    return Response.json(
      { error: "This site can't save API keys right now: it's missing its encryption secret." },
      { status: 503, headers: noStore },
    )
  }
  return respond(next)
}

/** A typed key, or the one already saved; an error message when neither is usable. */
function keyFrom(typed: unknown, saved: string | undefined): { apiKey: string } | { error: string } {
  const apiKey = (typeof typed === 'string' ? typed.trim() : '') || saved || ''
  if (!apiKey || /\s/.test(apiKey)) return { error: 'Enter your API key.' }
  if (apiKey.length > MAX_API_KEY_LENGTH) return { error: `API keys can be up to ${MAX_API_KEY_LENGTH} characters.` }
  return { apiKey }
}

const respond = (jar: AiSettingsJar) => Response.json(statusOf(jar), { headers: noStore })

export async function GET() {
  return respond(await readAiSettingsJar())
}

/**
 * Save a provider's model and key. Without `feature`, a chat provider, made the active one; with `feature` (`voice` or
 * `dictation`), that feature's provider, which turns it on in the chat. An omitted key keeps the one saved for that
 * provider (for a feature: only while the provider stays the same), so changing the model never means pasting it again.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as
    | { feature?: unknown; provider?: unknown; model?: unknown; apiKey?: unknown }
    | null
  if (!body) return fail('Choose a provider.')
  const model = typeof body.model === 'string' ? body.model.trim() : ''
  const jar = await readAiSettingsJar()

  if (body.feature !== undefined) {
    if (!isVoiceFeatureId(body.feature)) return fail('Unknown feature.')
    const feature = body.feature
    const spec = getVoiceProvider(feature, body.provider)
    if (!spec) return fail('Choose a provider.')
    if (!MODEL_ID_PATTERN.test(model)) return fail(`Enter a model ID, such as ${spec.models[0]!.id}.`)
    const saved = jar[feature]?.provider === spec.id ? jar[feature]?.apiKey : undefined
    const key = keyFrom(body.apiKey, saved)
    if ('error' in key) return fail(key.error)
    return save({ ...jar, [feature]: { provider: spec.id, model, apiKey: key.apiKey } })
  }

  if (!isAiProviderId(body.provider)) return fail('Choose a provider.')
  if (!MODEL_ID_PATTERN.test(model)) return fail('Enter a model ID, such as gpt-6.1-sol.')
  const key = keyFrom(body.apiKey, jar.providers[body.provider]?.apiKey)
  if ('error' in key) return fail(key.error)
  return save({
    ...jar,
    active: body.provider,
    providers: { ...jar.providers, [body.provider]: { model, apiKey: key.apiKey } },
  })
}

/**
 * `?feature=voice|dictation` turns that feature off (its key removed); `?provider=<id>` removes that chat provider's
 * key; with neither, every key. Removing the active provider hands the chat to another saved one, if there is one.
 */
export async function DELETE(req: Request) {
  const params = new URL(req.url).searchParams
  const feature = params.get('feature')
  if (feature !== null) {
    if (!isVoiceFeatureId(feature)) return fail('Unknown feature.')
    const jar = await readAiSettingsJar()
    const next: AiSettingsJar = { ...jar }
    delete next[feature]
    await writeAiSettingsJar(next)
    return respond(next)
  }
  const provider = params.get('provider')
  if (provider !== null && !isAiProviderId(provider)) return fail('Unknown provider.')

  const jar = await readAiSettingsJar()
  const providers = { ...jar.providers }
  if (provider) delete providers[provider]
  else for (const id of Object.keys(providers)) delete providers[id as keyof typeof providers]

  const remaining = Object.keys(providers).filter(isAiProviderId)
  const active = jar.active && providers[jar.active] ? jar.active : (remaining[0] ?? null)
  const next: AiSettingsJar = provider ? { ...jar, active, providers } : { active, providers }
  await writeAiSettingsJar(next)
  return respond(next)
}
