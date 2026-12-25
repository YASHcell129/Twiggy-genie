import { z } from 'zod'
import { run, state, status, save } from './commerce.mjs'
import { recommend } from './picks.mjs'
const sum = (rows) => rows.reduce((n, d) => n + d.price * (d.quantity || 1), 0)
const base = (d) => d.name.split(' (')[0]
const menu = async (uid) =>
  recommend(
    await state(uid),
    (await run(uid, 'search_restaurants', { all_matches: true })).items,
  ).ranked
const id = z.string().regex(/^D\d+$/)
const money = z.number().int().min(1).max(1000000)
const requireThat = (yes, msg) => {
  if (!yes) throw Error(msg)
}
const sweet = (d) => /chikki|rasmalai|custard|brownie|jamun/i.test(d.name)
// The model ranks names only. Constraints and writes stay entirely server-side.
async function favourites(uid, note) {
  const key = process.env.GEMINI_API_KEY,
    model = process.env.GEMINI_MODEL
  if (!key || !model || !note) return []
  const names = [...new Set((await menu(uid)).map(base))]
  try {
    const r = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/' +
        encodeURIComponent(model) +
        ':generateContent',
      {
        method: 'POST',
        headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(6000),
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text:
                    'Rank up to six dish names for the taste request. Return only an array of exact menu names. Never order. ' +
                    JSON.stringify({ names, note }),
                },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema: { type: 'ARRAY', items: { type: 'STRING' } },
          },
        }),
      },
    )
    if (!r.ok) return []
    const raw = JSON.parse((await r.json()).candidates[0].content.parts[0].text)
    return z
      .array(z.string())
      .parse(raw)
      .filter((n) => names.includes(n))
      .slice(0, 6)
  } catch {
    return []
  }
}
async function plan(uid, body, likes = []) {
  const { people, meat, budget, dessert, locks } = z
    .object({
      people: z.number().int().min(1).max(8),
      meat: z.number().int().nonnegative(),
      budget: money,
      dessert: z.boolean(),
      locks: z.array(id.nullable()).max(16).default([]),
    })
    .parse(body)
  requireThat(meat <= people, 'Check the number of non-vegetarian diners.')
  const s = await state(uid),
    cart = await run(uid, 'view_cart', {})
  const limit = Math.min(
    budget,
    (s.cartLimit ?? s.profile.budget) - cart.total,
    s.profile.budget - cart.total,
  )
  const rows = await menu(uid)
  const slots = Array.from({ length: people * (dessert ? 2 : 1) }, (_, i) => {
    const kind = i >= people ? 'Dessert' : i < meat ? 'Non-veg' : 'Veg'
    const allowed = rows.filter((d) =>
      kind === 'Dessert'
        ? sweet(d) && d.veg_type === 'veg'
        : !sweet(d) && d.veg_type === (kind === 'Veg' ? 'veg' : 'nonveg'),
    )
    const pool = allowed.filter((d) => !locks[i] || locks[i] === d.id)
    requireThat(
      pool.length,
      'No matching ' +
        kind +
        ' available for your profile. Change the mix or reset your choices.',
    )
    return { kind, allowed, pool, min: Math.min(...pool.map((d) => d.price)) }
  })
  const minimum = slots.reduce((n, s) => n + s.min, 0)
  requireThat(
    minimum <= limit,
    'This mix needs at least ₹' +
      minimum +
      '. Available ₹' +
      limit +
      '. Try fewer portions or skip dessert.',
  )
  let left = limit,
    reserve = minimum
  const used = new Set()
  const portions = slots.map(({ kind, allowed, pool, min }, i) => {
    reserve -= min
    const score = (d) =>
      d.score +
      (likes.includes(base(d)) ? 32 - likes.indexOf(base(d)) * 3 : 0) -
      (used.has(base(d)) ? 9 : 0) -
      d.price / 80
    const pick = pool
      .filter((d) => d.price <= left - reserve)
      .sort((a, b) => score(b) - score(a))[0]
    used.add(base(pick))
    left -= pick.price
    return { kind, pick, allowed }
  })
  return {
    limit,
    total: limit - left,
    portions: portions.map(({ kind, pick, allowed }) => ({
      kind,
      pick,
      options: allowed
        .filter((d) => d.price <= left + pick.price)
        .map(({ id, name, price, restaurant }) => ({
          id,
          name,
          price,
          restaurant,
        })),
    })),
  }
}
async function savings(uid) {
  const s = await state(uid),
    basket = await run(uid, 'view_cart', {}),
    rows = await menu(uid)
  const swaps = basket.items
    .map((d) => {
      const other = rows
        .filter(
          (x) =>
            base(x) === base(d) &&
            x.veg_type === d.veg_type &&
            x.price < d.price &&
            x.allergens.every((a) => d.allergens.includes(a)) &&
            Math.abs(x.spice_level - d.spice_level) <= 1 &&
            x.eta <= d.eta + 10,
        )
        .sort((a, b) => a.price - b.price || b.score - a.score)[0]
      return other ? { from: d, to: other } : null
    })
    .filter(Boolean)
  const next = { ...s.cart }
  for (const { from, to } of swaps) {
    if ((next[to.id] || 0) + from.quantity > 100) continue
    delete next[from.id]
    next[to.id] = (next[to.id] || 0) + from.quantity
  }
  const replacements = swaps.filter((x) => !next[x.from.id])
  const items = Object.entries(next).map(([id, quantity]) => ({
    ...rows.find((d) => d.id === id),
    quantity,
  }))
  const eta =
    Math.max(0, ...items.map((d) => d.eta)) +
    5 * Math.max(0, new Set(items.map((d) => d.restaurant_id)).size - 1)
  return {
    swaps: replacements,
    total: sum(items),
    eta,
    stamp: JSON.stringify([s.cart, next]),
    next,
  }
}
const day = (t) => new Date(t + 19800000).toISOString().slice(0, 7)
export function insights(s) {
  const now = Date.now(),
    month = day(now),
    [y, m] = month.split('-').map(Number)
  const months = Array.from({ length: 6 }, (_, i) => ({
    month: day(Date.UTC(y, m - 6 + i, 1)),
    amount: 0,
    count: 0,
  }))
  const cuisine = new Map(),
    places = new Map()
  for (const o of s.orders.filter((o) => status(o) === 'DELIVERED')) {
    const bucket = months.find((b) => b.month === day(o.time))
    if (!bucket) continue
    bucket.amount += o.total
    bucket.count++
    if (bucket.month === month)
      for (const d of o.items) {
        cuisine.set(
          d.cuisine,
          (cuisine.get(d.cuisine) || 0) + d.quantity * d.price,
        )
        places.set(d.restaurant, (places.get(d.restaurant) || 0) + d.quantity)
      }
  }
  const sort = (map) => [...map].sort((a, b) => b[1] - a[1])
  return {
    months,
    cuisines: sort(cuisine),
    top: sort(places)[0]?.[0],
    goal: s.goal || 0,
  }
}
export function installKitchen(app) {
  app.get('/kitchen', async (req, res) =>
    res.json({ items: await menu(req.uid) }),
  )
  app.post('/meal', async (req, res) => {
    const note = z.string().trim().max(160).optional().parse(req.body.note)
    const likes = await favourites(req.uid, note)
    res.json({ ...(await plan(req.uid, req.body, likes)), likes })
  })
  app.post('/meal/add', async (req, res) => {
    const p = await plan(req.uid, req.body)
    requireThat(
      p.portions.every((d, i) => d.pick.id === req.body.locks?.[i]),
      'Plan changed. Review again.',
    )
    res.json(
      await run(req.uid, 'add_bundle', {
        ids: p.portions.map((d) => d.pick.id),
        limit: (await run(req.uid, 'view_cart', {})).total + p.limit,
      }),
    )
  })
  app.get('/savings', async (req, res) => res.json(await savings(req.uid)))
  app.post('/savings', async (req, res) => {
    const s = await state(req.uid),
      v = await savings(req.uid)
    requireThat(
      !s.groupCart && v.swaps.length && req.body.stamp === v.stamp,
      'Cart changed or locked. Review again.',
    )
    res.json(await run(req.uid, 'apply_savings', { next: v.next }))
  })
  app.get('/spending', async (req, res) =>
    res.json(insights(await state(req.uid))),
  )
  app.post('/preferences', async (req, res) => {
    const s = await state(req.uid)
    const { goal, star } = z
      .object({ goal: money.optional(), star: id.optional() })
      .parse(req.body)
    if (goal) s.goal = goal
    if (star) {
      const set = new Set(s.stars || [])
      if (set.has(star)) set.delete(star)
      else {
        requireThat(
          (await menu(req.uid)).some((d) => d.id === star),
          'Dish unavailable',
        )
        set.add(star)
      }
      s.stars = [...set]
    }
    await save(req.uid, s)
    res.json({ ok: true })
  })
}
