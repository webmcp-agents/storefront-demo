import { FREE_SHIPPING_OVER, SHIPPING_FLAT } from '@/lib/data/orders'
import { defineSkill } from '@webmcp-agents/server'

/**
 * The shop's agent skills: knowledge the model loads with `load_skill` only when a question needs it. Inline (no file
 * system on the Cloudflare Worker). Skills add knowledge only, never tools or confirmations.
 */
export const shippingSkill = defineSkill({
  name: 'shipping',
  description:
    'Northline shipping: what delivery costs and when it is free. Load it before answering a question about shipping costs or free shipping.',
  content: [
    `Orders with a subtotal of $${FREE_SHIPPING_OVER} or more ship free.`,
    `Below that, shipping is a flat $${SHIPPING_FLAT}.`,
    'When the cart is close to the threshold, say how much more gets free shipping (read the cart with get_cart first).',
  ].join('\n'),
})

/** Every skill /api/agents offers. */
export const skills = [shippingSkill]
