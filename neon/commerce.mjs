import {price,verifyPrice} from '../offers.mjs'
import { scheduleOrder, cancelNotices } from './notifications.mjs'
import { book, voidOrder } from './ledger.mjs'
import { db, transaction, query } from './db.mjs'
export { db }
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
const load = (name) =>
  JSON.parse(readFileSync('data/twiggy_genie_v1/' + name + '.json'))
export const restaurants = load('restaurants').map(({ description, ...r }) => r)
const dishes = load('dishes'),
  byId = new Map(dishes.map((d) => [d.id, d]))
export const names = [
  ...new Set(dishes.map((d) => d.name.toLowerCase().split(' (')[0])),
].sort((a, b) => b.length - a.length)
export const cities = [...new Set(restaurants.map((r) => r.city))]
export const allergies = [...new Set(dishes.flatMap((d) => d.allergens))]
const rad = (x) => (x * Math.PI) / 180
function eta(r, d, p) {
  const group = restaurants.filter((x) => x.city === p.city)
  const coord = (k) =>
    p[k] ?? group.reduce((a, x) => a + x[k], 0) / group.length
  const a = rad(coord('lat')),
    b = rad(r.lat)
  const km =
    12742 *
    Math.asin(
      Math.sqrt(
        Math.sin((a - b) / 2) ** 2 +
          Math.cos(a) *
            Math.cos(b) *
            Math.sin(rad(coord('lng') - r.lng) / 2) ** 2,
      ),
    )
  return d.prep_minutes + Math.ceil(km * 3)
}
function check(ok, msg) {
  if (!ok) throw Error(msg)
}
const version = Symbol('revision')
export async function state(uid) {
  const {
    rows: [r],
  } = await query('SELECT state,version FROM twiggy.users WHERE id=$1', [uid])
  if (!r) throw Error('User not found')
  return { ...r.state, [version]: r.version }
}
export async function save(uid, s) {
  const r = await query(
    'UPDATE twiggy.users SET state=$1,version=version+1 WHERE id=$2 AND version=$3 RETURNING version',
    [JSON.stringify(s), uid, s[version]],
  )
  if (!r.rowCount) throw Error('Account changed. Refresh and retry.')
  s[version] = r.rows[0].version
}
const stages = [
  'PLACED',
  'ACCEPTED',
  'PREPARING',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
]
export function status(o) {
  return o.cancelled
    ? 'CANCELLED'
    : stages[Math.min(4, Math.floor((Date.now() - o.time) / 15000))]
}
export async function run(uid, name, x) {
  const s = await state(uid),
    p = s.profile,
    now = Date.now()
  const local = restaurants.filter((r) => r.city === p.city)
  function item(d) {
    const r = local.find((r) => r.id === d.restaurant_id)
    check(r?.is_open, 'Restaurant closed or outside city')
    const tags = new Set(d.allergens)
    if (d.veg_type === 'egg' || /\begg\b/i.test(d.name)) tags.add('egg')
    if (/prawn|shrimp|crab/i.test(d.name)) tags.add('shellfish')
    if (/peanut/i.test(d.name)) tags.add('peanut')
    if (/paneer|butter|cheese|milk|kulfi|lassi/i.test(d.name)) tags.add('dairy')
    check(!p.allergens.some((a) => tags.has(a)), 'Allergen blocked')
    check(
      p.diet === 'nonveg' ||
        (p.diet === 'eggetarian'
          ? d.veg_type !== 'nonveg'
          : d.veg_type === 'veg' && (p.diet !== 'jain' || d.jain_friendly)),
      'Diet blocked',
    )
    return {
      ...d,
      allergens: [...tags],
      restaurant: r.name,
      cuisine: r.cuisine,
      restaurant_rating: r.rating,
      eta: eta(r, d, p),
    }
  }
  function cart() {
    const items = Object.entries(s.cart).map(([id, quantity]) => ({
      ...item(byId.get(id)),
      quantity,
    }))
    const total = items.reduce((a, d) => a + d.quantity * d.price, 0)
    check(total <= p.budget, 'Above profile budget. Choose a cheaper option.')
    check(total <= (s.cartLimit ?? Infinity), 'Above requested budget')
    const stops = new Set(items.map((i) => i.restaurant_id)).size
    return {
      items,
      total,
      eta: Math.max(0, ...items.map((d) => d.eta)) + Math.max(0, stops - 1) * 5,
    }
  }
  if (name === 'shield') {
    const summary = { eligible: 0, diet: 0, allergens: 0, budget: 0, closed: 0 }
    const ids = new Set(local.map((r) => r.id))
    for (const d of dishes) {
      if (!ids.has(d.restaurant_id)) continue
      try {
        const entry = item(d)
        if (entry.price > p.budget) summary.budget++
        else summary.eligible++
      } catch (e) {
        if (e.message === 'Diet blocked') summary.diet++
        else if (e.message === 'Allergen blocked') summary.allergens++
        else if (e.message === 'Restaurant closed or outside city')
          summary.closed++
        else throw e
      }
    }
    return summary
  }
  if (['search_restaurants', 'get_menu'].includes(name)) {
    const matches = []
    for (const d of dishes) {
      if (x.restaurant_id && d.restaurant_id !== x.restaurant_id) continue
      let m
      try {
        m = item(d)
      } catch {
        continue
      }
      if (
        m.price > Math.min(p.budget, x.max_price ?? Infinity) ||
        m.eta > x.max_eta ||
        m.restaurant_rating < x.min_rating ||
        m.spice_level < x.min_spice ||
        m.spice_level > x.max_spice ||
        (x.veg && m.veg_type !== 'veg') ||
        (x.jain && !m.jain_friendly) ||
        x.exclude?.some((a) =>
          m.allergens.includes(
            a.trim().toLowerCase().replace(/[ -]+/g, '_').replace(/s$/, ''),
          ),
        ) ||
        !m.cuisine.toLowerCase().includes(x.cuisine?.toLowerCase() || '') ||
        (![m.name, m.cuisine].some((v) =>
          v.toLowerCase().includes(x.query?.trim().toLowerCase() || ''),
        ) &&
          m.restaurant.toLowerCase() !== x.query?.trim().toLowerCase())
      )
        continue
      matches.push(m)
    }
    const items = matches
      .sort(
        (a, b) =>
          (x.sort === 'price'
            ? a.price - b.price
            : x.sort === 'eta'
              ? a.eta - b.eta
              : 0) ||
          b.rating - a.rating ||
          a.price - b.price,
      )
      .slice(0, name === 'get_menu' ? 25 : x.all_matches ? matches.length : 12)
    return {
      items,
      restaurants: local.filter((r) =>
        items.some((i) => i.restaurant_id === r.id),
      ),
      estimated: p.lat == null,
    }
  }
  if (
    s.groupCart &&
    ['add_bundle', 'add_to_cart', 'restore_order'].includes(name)
  )
    throw Error(
      'Group split is locked. Review the order or discard the group cart first.',
    )
  if (name === 'apply_savings') {
    check(!s.groupCart, 'Split locked')
    const old = cart()
    s.cart = x.next
    const next = cart()
    check(next.total < old.total, 'No savings')
    s.preview = null
    await save(uid, s)
    return next
  }
  if (name === 'add_bundle') {
    if (x.keepLimit) s.cartLimit = Math.min(s.cartLimit ?? p.budget, x.limit)
    for (const id of x.ids) {
      check(byId.has(id), 'Unknown dish')
      s.cart[id] = (s.cart[id] || 0) + 1
      check(s.cart[id] <= 100, 'Quantity limit exceeded')
    }
    const result = cart()
    check(result.total <= x.limit, 'Plan exceeds budget')
    s.preview = null
    await save(uid, s)
    return result
  }
  if (name === 'restore_order') {
    check(!Object.keys(s.cart).length, 'Empty the current cart first.')
    const source = s.orders.find((o) => o.order_id === x.order_id)
    check(source, 'No matching order')
    for (const d of source.items) s.cart[d.id] = d.quantity
    delete s.cartLimit
    const result = cart()
    s.preview = null
    await save(uid, s)
    return result
  }
  if (name === 'view_cart') return cart()
  if (name === 'add_to_cart') {
    const q = x.quantity ?? 1,
      id = x.dish_id
    check(byId.has(id), 'Unknown dish')
    if (x.replace_id) {
      check(
        Object.hasOwn(s.cart, x.replace_id),
        'Replacement item is no longer in the cart',
      )
      delete s.cart[x.replace_id]
    }
    if (q) {
      item(byId.get(id))
      s.cart[id] = q + (x.set ? 0 : s.cart[id] || 0)
    } else delete s.cart[id]
    // Retain the tightest explicit total until this basket is emptied.
    if (!Object.keys(s.cart).length) delete s.cartLimit
    else if (q) {
      check(s.cart[id] <= 100, 'Quantity limit exceeded')
      s.cartLimit = Math.min(s.cartLimit ?? p.budget, x.max_total ?? p.budget)
    }
    const c = cart()

    check(c.total <= (x.max_total ?? Infinity), 'Above requested budget')
    s.preview = null
    await save(uid, s)
    return c
  }
  if (name === 'preview_order') {
    const c = cart()
    check(c.total, 'Empty cart')
    s.preview = {
      confirmation_id: randomUUID(),
      expires: now + 300000,
      ...price(c.total,x.coupon,now),
    }
    await save(uid, s)
    return { ...c, ...s.preview, extra_required: c.total > 2000 }
  }
  if (name === 'place_order') {
    const c = cart(),
      v = s.preview
    check(
      v &&
        v.confirmation_id === x.confirmation_id &&
        v.expires > now &&
        (v.subtotal??v.total)===c.total,
      'Preview missing, changed or expired',
    )
    const bill=verifyPrice(c.total,v,now)
    if(c.total>2000) {
      if (!v.asked) {
        v.asked = true
        await save(uid, s)
        return { ask_again: true }
      }
      check(x.confirm_again, 'Confirm again above ₹2000')
    }
    const order_id = randomUUID()
    s.orders.unshift({
      ...c, ...bill,
      order_id,
      time: now,
      destination: p.address || p.city,
      rider: ['Aman', 'Kavya', 'Rohan', 'Meera', 'Dev'][
        parseInt(order_id.slice(0, 2), 16) % 5
      ],
      method: v.method || 'Simulation',
    })
    s.cart = {}
    delete s.cartLimit
    s.preview = null
    await transaction(async () => {
      await book(db, uid, s.groupCart, s.orders[0])
      await scheduleOrder(db, uid, s.orders[0])
      delete s.groupCart
      await save(uid, s)
    })
  }
  const o = s.orders.find((o) => !x.order_id || o.order_id === x.order_id)
  check(o, 'No matching order')
  if (name === 'cancel_order') {
    check(
      ['PLACED', 'ACCEPTED'].includes(status(o)),
      'Cancellation window closed',
    )
    o.cancelled = true
    await transaction(async () => {
      await cancelNotices(db, uid, o.order_id)
      await voidOrder(db, o.order_id)
      await save(uid, s)
    })
  }
  const { destination, ...summary } = o
  return { ...summary, status: status(o) }
}

// Aggregate availability only. Actual choices must pass the authenticated search tool.
export function localSupply(city, query) {
  const term = query?.trim().toLowerCase() || ''
  const open = new Map(
    restaurants
      .filter((r) => r.city === city && r.is_open)
      .map((r) => [r.id, r]),
  )
  let cheapest = Infinity,
    match = Infinity
  for (const d of dishes) {
    const r = open.get(d.restaurant_id)
    if (!r) continue
    cheapest = Math.min(cheapest, d.price)
    if (
      !term ||
      d.name.toLowerCase().includes(term) ||
      r.cuisine.toLowerCase().includes(term) ||
      r.name.toLowerCase() === term
    )
      match = Math.min(match, d.price)
  }
  return { cheapest, match }
}
