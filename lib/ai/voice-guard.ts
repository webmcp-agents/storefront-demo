/**
 * A crude per-visitor cap for the paid voice endpoints (/api/transcribe, /api/speech, /api/realtime). Every phrase,
 * sentence and realtime session is a provider call on the server's key, so each route refuses a visitor past its cap.
 * In memory: it resets when the server (or the Worker isolate) restarts. Use a real store before relying on it.
 *
 * @param limit - Requests one visitor may make before getting 429.
 * @returns A `guard` for the chat package's voice handlers: GETs (status checks) always pass.
 */
export function perVisitorLimit(limit: number) {
  const counts = new Map<string, number>()
  return (req: Request): Response | undefined => {
    if (req.method !== 'POST') return undefined
    const who = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for') ?? 'local'
    const count = (counts.get(who) ?? 0) + 1
    counts.set(who, count)
    return count > limit ? Response.json({ error: 'rate_limited' }, { status: 429 }) : undefined
  }
}
