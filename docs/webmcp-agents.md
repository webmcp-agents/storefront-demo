# How this app uses `@webmcp-agents/*`

The packages split along one line: the **browser owns the tools**, the **server owns the model and the keys**.

The model runs on the server (`/api/chat`). When it wants to call a tool, the call streams back to the page, the page
runs it against the live DOM and stores, and the result goes back to the server for the next step. No key ever reaches
the browser, and no DOM code ever runs on the server.

```
 Browser                                                Server (Next route handlers)
 ───────────────────────────────────────────            ─────────────────────────────────────
 <WebAgentsProvider tools={webMCPTools}>                /api/chat        createChatHandler({ agents, skills })
   useWebTool(...) on page components                   /api/transcribe  createTranscriptionHandler(...)
   <AgentChat agent={shopperAgent} ...> ── POST ──────▶ /api/speech      createSpeechHandler(...)
        ▲          tool calls stream back ◀──────────── /api/realtime    createRealtimeHandler({ agents, ... })
        └─ runs the tool in the page, posts the result
```

| Package | Where | Used for |
| --- | --- | --- |
| `@webmcp-agents/core` | browser | `defineWebTool`, `WebToolError`, `locate` |
| `@webmcp-agents/tools` | browser | ready-made tools: `getTime`, `getPage`, `goTo`, `goBack`, `scrollTo`, `setTheme`, `getLocation` |
| `@webmcp-agents/react` | browser | `WebAgentsProvider`, `useWebTool` |
| `@webmcp-agents/chat` | browser | `AgentChat`, `createCloudAdapter`, `ChatRestoreSnapshot` type |
| `@webmcp-agents/chat/ui` | browser | `catalog` (the `ask_*` / `show_*` UI tools) |
| `@webmcp-agents/chat/themes/dga` | browser | `dga()` theme |
| `@webmcp-agents/voice` (+ `/realtime`) | browser | `createCloudTranscriber`, `createCloudSpeaker`, `createRealtimeVoice` |
| `@webmcp-agents/chat/agent` | **both** | `defineWebAgent` (plain data, safe to import anywhere) |
| `@webmcp-agents/chat/server` | server | `createChatHandler`, `createSpeechHandler`, `createTranscriptionHandler`, `createRealtimeHandler`, `defineSkill`, `ChatHandlerOptions` |

---

## 1. Shared: the agents

`webmcp-agents/agents/*.ts` is plain data, no DOM and no secrets, so both `/api/chat` and the page import it. Tools are
named by id; the page decides what those ids actually do.

```ts
// webmcp-agents/agents/shopper.ts
import { defineWebAgent } from '@webmcp-agents/chat/agent'
import { ordersAgent } from './orders'

export const shopperAgent = defineWebAgent({
  id: 'shopper',
  instructions: ['You help people shop at Northline…', /* … */],
  tools: [
    'get_time', 'get_page', 'go_to', 'search_products', 'add_to_cart', 'place_order', /* … */
    // UI tools from <AgentChat ui={catalog}>: offered only when listed here
    'ask_choice', 'show_table', /* … */
  ],
  agents: [ordersAgent], // sub-agent; needs a `description` so the parent knows when to hand off
})

export const agents = [shopperAgent] // what /api/chat serves
```

Server imports `agents`; the client imports `shopperAgent` and passes it to `<AgentChat>`.

---

## 2. Server

### Chat: `app/api/chat/route.ts`

```ts
import { createChatHandler } from '@webmcp-agents/chat/server'
import { agents } from '@/webmcp-agents/agents/shopper'
import { skills } from '@/webmcp-agents/skills'

// Server key + model from env: OPENAI_API_KEY etc. and WEB_AGENTS_MODEL
const serverHandler = createChatHandler({ agents, skills })

async function handler(req: Request) {
  const settings = await readAiSettings() // visitor's own provider/key from an httpOnly cookie
  if (!settings) return serverHandler(req)
  return createChatHandler({ agents, skills, ...handlerModelFromSettings(settings) })(req)
}

export const GET = handler
export const POST = handler
```

The handler is cheap to build, so a per-request handler is fine when the visitor brings their own key.
`handlerModelFromSettings` (`lib/ai/model.ts`) returns `Pick<ChatHandlerOptions, 'model' | 'env'>`: either an AI SDK
`LanguageModel`, or a string id like `humain/<model>` plus `env` carrying the key, which lets the package handle that
provider itself.

The package lazy-loads whatever provider `WEB_AGENTS_MODEL` names, so `next.config.ts` aliases the uninstalled
`@ai-sdk/*` providers to `lib/stubs/ai-provider.ts`.

### Skills: `webmcp-agents/skills.ts`

Knowledge the model pulls in with `load_skill` only when needed. Knowledge only, never tools.

```ts
import { defineSkill } from '@webmcp-agents/chat/server'

export const shippingSkill = defineSkill({
  name: 'shipping',
  description: 'Northline shipping: what delivery costs and when it is free. Load it before answering…',
  content: `Orders with a subtotal of $${FREE_SHIPPING_OVER} or more ship free.\n…`,
})
export const skills = [shippingSkill]
```

### Voice routes

All three run on the server's own key and take a `guard` (here `perVisitorLimit` from `lib/ai/voice-guard.ts`, an
in-memory per-IP cap that returns 429 past the limit).

```ts
// app/api/transcribe/route.ts — dictation, one WAV phrase in, text out
createTranscriptionHandler({ maxDurationMs: 30_000, guard: perVisitorLimit(400) })

// app/api/speech/route.ts — read-aloud, one sentence in, audio out
createSpeechHandler({ voice: 'alloy', instructions: 'Speak warmly and briskly…', guard: perVisitorLimit(500) })

// app/api/realtime/route.ts — mints a short-lived credential for a hosted realtime session
createRealtimeHandler({
  agents,                                   // instructions + tool selection are set server-side
  voice: 'marin',
  idleMs: 45_000,
  maxDurationMs: 5 * 60_000,
  sessionConfig: { turnDetection: { type: 'semantic-vad' }, inputAudioTranscription: { model: 'gpt-4o-mini-transcribe' } },
  guard: perVisitorLimit(20),
})
```

Each route exports the same handler as `GET`, `POST` and `OPTIONS`. Models come from `WEB_AGENTS_TRANSCRIPTION_MODEL`,
`WEB_AGENTS_SPEECH_MODEL` and `WEB_AGENTS_REALTIME_MODEL`.

---

## 3. Client

### Provider: `app/providers.tsx`

Registers the app-wide tools for every page and mounts the chat (browser only, since it generates ids during render):

```tsx
import { WebAgentsProvider } from '@webmcp-agents/react'
import { webMCPTools } from '@/webmcp-agents/tools'

<WebAgentsProvider tools={webMCPTools}>
  {children}
  {inBrowser && <ShopperChat key={revision} />}  {/* new key → fresh adapter after AI settings change */}
</WebAgentsProvider>
```

### App-wide tools: `webmcp-agents/tools/`

Two kinds, collected in `webmcp-agents/tools/index.ts`:

Ready-made ones from `@webmcp-agents/tools`, configured for this app:

```ts
import { getTime, getPage, goTo, goBack, scrollTo, setTheme } from '@webmcp-agents/tools'

goTo({
  description: 'Open a page of the store by name: home, shop, cart, checkout or orders…',
  pages: { home: '/', shop: '/shop', cart: '/cart', checkout: '/checkout', orders: '/orders' },
  navigate: (to) => navigate(to), // App Router push, so the chat and cursor survive
}),
setTheme({ get: () => getTheme(), set: (t) => applyTheme(t) }),
```

Custom ones with `defineWebTool` from `@webmcp-agents/core`:

```ts
import { defineWebTool, WebToolError } from '@webmcp-agents/core'

export const openProduct = defineWebTool({
  id: 'open_product',
  title: 'Open product',
  description: "Open one product's page… Next: add_to_cart (it is on the product page).",
  inputSchema: z.object({ slug: z.string().describe('The product slug, e.g. "wool-overcoat"') }),
  target: ({ slug }) => ({ name: getProduct(slug)?.name ?? slug }), // what the on-screen cursor points at
  execute: async ({ slug }) => {
    const p = getProduct(slug)
    if (!p) throw new WebToolError('invalid_input', `No product "${slug}". Try search_products.`)
    await navigate(`/product/${p.slug}`)
    return `Opened ${p.name}. Next: add_to_cart…`
  },
})
```

The fields worth knowing:

- `match: '/shop'` limits a tool to a page (see `filter-products.ts`); no `match` means every page.
- `readOnly: true` marks tools that only read (`get_cart`).
- `target` lets the visible cursor point at the real control; `locate({ role, name, within })` finds an element.
- `WebToolError(code, message)` returns an error the model can act on ("call get_cart and use a lineId from it").
- End descriptions and results with "Next: …" to steer the model's next call.

### Page-scoped tools: `useWebTool`

Tools tied to one control live in that page's hook and exist only while it is mounted. Same shape as
`defineWebTool`, but they close over component state:

```ts
// hooks/use-cart-page.ts
import { useWebTool } from '@webmcp-agents/react'

useWebTool({
  id: 'remove_from_cart',
  title: 'Remove from cart',
  description: 'Remove one line from the cart. Use after get_cart… Next: get_cart.',
  inputSchema: z.object({ lineId: z.string() }),
  target: ({ lineId }) => ({ role: 'button', name: `Remove ${nameOf(lineId) ?? ''}` }),
  execute: ({ lineId }) => { remove(lineId); return `Removed ${requireLine(lineId)} from the cart.` },
})

useWebTool({
  id: 'clear_cart',
  destructive: true,
  requireConfirmation: true, // the person confirms in the page before it runs
  /* … */
})
```

Other page tools: `add_to_cart` (`hooks/use-product-purchase.ts`), `place_order` (`hooks/use-checkout.ts`),
`reorder` (`hooks/use-orders-page.ts`). This is why the agent instructions say "open_product, then add_to_cart (it only
exists on that product page)".

### The chat: `components/layout/shopper-chat.tsx`

```tsx
import { AgentChat, createCloudAdapter } from '@webmcp-agents/chat'
import { catalog } from '@webmcp-agents/chat/ui'
import { dga } from '@webmcp-agents/chat/themes/dga'
import { shopperAgent } from '@/webmcp-agents/agents/shopper'
import { speaker, transcriber, voice } from '@/webmcp-agents/voice'

const [adapter] = useState(createCloudAdapter) // POSTs to /api/chat

<AgentChat
  adapter={adapter}
  agent={shopperAgent}
  layout="docked"
  position="bottom-left"
  suggestions={ASSISTANT_PROMPTS}
  ui={catalog}            // ask_choice, show_table, … (the agent must also list them in `tools`)
  textSelection           // "Quote in chat", Alt+Shift+Q
  transcriber={transcriber}
  speaker={speaker}
  voice={voice}
  theme={dga()}
  colorScheme={isDark ? 'dark' : 'light'}
/>
```

### Voice clients: `webmcp-agents/voice.ts`

Each one just points at its server route; none holds a key.

```ts
import { createCloudSpeaker, createCloudTranscriber } from '@webmcp-agents/voice'
import { createRealtimeVoice } from '@webmcp-agents/voice/realtime'

export const transcriber = createCloudTranscriber({ endpoint: '/api/transcribe' })
export const speaker = createCloudSpeaker({ endpoint: '/api/speech' })
export const voice = createRealtimeVoice({
  model: openai.experimental_realtime('gpt-realtime'), // a model descriptor, no key
  endpoint: '/api/realtime',                           // mints the per-session credential
})
```

### Chat restore (not wired yet)

`hooks/use-chat-restore.ts` returns `{ getSnapshot, applySnapshot }` for `<AgentChat>`, typed with
`ChatRestoreSnapshot` from `@webmcp-agents/chat`. Restoring to an earlier message puts back that turn's cart and opens
its page through the App Router. `ShopperChat` doesn't spread it yet.

---

## 4. Adding something

| You want | Do this |
| --- | --- |
| A tool on every page | `defineWebTool` in `webmcp-agents/tools/`, add it to `webMCPTools`, add its id to the agent's `tools` |
| A tool on one page | `match: '/path'` on a `defineWebTool`, or `useWebTool` in that page's hook if it needs component state |
| A tool the agent can't see | It isn't in the agent's `tools` array. Registering it in the page isn't enough |
| Background knowledge | `defineSkill` in `webmcp-agents/skills.ts` |
| A specialist | A new `defineWebAgent` with a `description`, added to a parent's `agents` |
| A different model | `WEB_AGENTS_MODEL` on the server, or pass `model` to `createChatHandler` |

## Local package linking

`@webmcp-agents/*` are symlinked to `../../webmcp-agent-cursor/packages/*`. `next.config.ts` adds that folder to
`turbopackAdditionalRoots` so Turbopack follows the links. Rebuild the packages' `dist` in the monorepo
(`pnpm --filter "./packages/*" dev`) to see library changes here.
