'use client'

import type { CartLine } from '@/lib/data/types'
import { useCartStore } from '@/lib/stores/cart'
import type { ChatRestoreSnapshot } from '@webmcp-agents/chat'
import { useRouter } from 'next/navigation'
import { useCallback } from 'react'

/** What the chat saves with each message the shopper sends: the cart as it was then. */
type ShopSnapshot = { cart: CartLine[] }

const isShopSnapshot = (app: unknown): app is ShopSnapshot =>
  typeof app === 'object' && app !== null && Array.isArray((app as ShopSnapshot).cart)

/**
 * Chat restore for the shop: `<AgentChat>`'s `getSnapshot` / `applySnapshot`.
 *
 * Restoring to before a message puts the cart back as it was when that message was sent and opens the page it was
 * sent from. The page goes through the App Router: without `applySnapshot` the chat only rewrites the address
 * (`history.replaceState` + `popstate`), which Next.js ignores, so the URL changed while the old page stayed.
 *
 * @returns The two props to spread on `<AgentChat>`.
 */
export function useChatRestore() {
  const router = useRouter()

  const getSnapshot = useCallback((): ShopSnapshot => ({ cart: useCartStore.getState().lines }), [])

  const applySnapshot = useCallback(
    ({ url, app }: ChatRestoreSnapshot) => {
      if (isShopSnapshot(app)) useCartStore.getState().restoreLines(app.cart)
      // replace, not push: a restore is not a page the shopper visited
      if (url && url !== window.location.pathname + window.location.search + window.location.hash) router.replace(url)
    },
    [router],
  )

  return { getSnapshot, applySnapshot }
}
