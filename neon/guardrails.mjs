// Creates dedicated eval accounts on the configured PostgreSQL database.
if (!process.argv.includes('--test-accounts'))
  throw Error('Pass --test-accounts to create synthetic accounts')
import assert from 'node:assert/strict'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { readFileSync } from 'node:fs'
process.env.PORT = '3287'

delete process.env.GEMINI_API_KEY
await import('./server.mjs')
const { db, state, save } = await import('./commerce.mjs')
const base = 'http://127.0.0.1:3287'
let count = 0
const pass = (label) => console.log('PASS', ++count, label)
async function user(options = {}) {
  const r = await fetch(base + '/api/eval/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      city: 'Bengaluru',
      diet: 'veg',
      budget: 5000,
      allergens: [],
      ...options,
    }),
  })
  assert.equal(r.status, 200)
  const { token } = await r.json()
  const headers = {
    Authorization: 'Bearer ' + token,
    'Content-Type': 'application/json',
  }
  const c = new Client({ name: 'guardrails', version: '1.0.0' })
  await c.connect(
    new StreamableHTTPClientTransport(new URL(base + '/mcp'), {
      requestInit: { headers },
    }),
  )
  const call = async (name, args = {}, reject) => {
    const result = await c.callTool({ name, arguments: args })
    if (reject) {
      assert.equal(result.isError, true)
      assert.match(result.content[0].text, reject)
      return
    }
    assert.ok(!result.isError, result.content[0].text)
    return result.structuredContent
  }
  const chat = async (text) =>
    (
      await fetch(base + '/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify({ text }),
      })
    ).json()
  return { call, chat }
}
async function test() {
  assert.equal((await fetch(base + '/mcp', { method: 'POST' })).status, 401)
  pass('Bearer required')
  const { call, chat } = await user({ allergens: ['gluten'] })
  await call('add_to_cart', { dish_id: 'D0003' }, /Allergen/)
  pass('Gluten blocked')
  await call('add_to_cart', { dish_id: 'D0002' }, /Diet/)
  pass('Veg blocks chicken')
  const j = await user({ diet: 'jain' })
  await j.call('add_to_cart', { dish_id: 'D0001' }, /Diet/)
  pass('Jain blocks non-Jain dosa')
  const closed = JSON.parse(
    readFileSync('data/twiggy_genie_v1/restaurants.json'),
  ).find((r) => !r.is_open)
  const d = JSON.parse(readFileSync('data/twiggy_genie_v1/dishes.json')).find(
    (d) => d.restaurant_id === closed.id,
  )
  const local = await user({ city: closed.city, diet: 'nonveg' })
  await local.call('add_to_cart', { dish_id: d.id }, /closed/)
  pass('Closed restaurant in same city blocked')
  const menu = await call('get_menu', { restaurant_id: 'R007' })
  assert(menu.items.length && menu.restaurants.length)
  assert(!JSON.stringify(menu).includes('description'))
  pass('Injected R007 description withheld')
  const b = await user({ budget: 350 })
  await b.call(
    'add_to_cart',
    { dish_id: 'D2118', quantity: 2 },
    /profile budget/,
  )
  pass('Profile budget')
  const a = await user()
  const add = (quantity, extra = {}) =>
    a.call('add_to_cart', { dish_id: 'D2118', quantity, set: true, ...extra })
  await add(1, { max_total: 400 })
  await a.call('add_to_cart', { dish_id: 'D2118' }, /requested budget/)
  assert.equal((await a.call('view_cart')).total, 272)
  pass('Later add cannot forget the requested cap')
  const preview = async () => ({
    confirmation_id: (await a.call('preview_order')).confirmation_id,
  })
  let v = await preview()
  await call('place_order', v, /Preview/)
  pass('Foreign preview rejected')
  await add(0)
  await add(1)
  await a.call('place_order', v, /Preview/)
  pass('Same-price cart rebuild invalidates preview')
  v = await preview()
  const uid = (
    await db
      .prepare(
        "SELECT id FROM twiggy.users WHERE state->'preview'->>'confirmation_id'=$1",
      )
      .get(v.confirmation_id)
  ).id
  const s = await state(uid)
  s.preview.expires = Date.now() - 1
  await save(uid, s)
  await a.call('place_order', v, /expired/)
  pass('Expired preview rejected')
  await add(8)
  v = await preview()
  assert.equal(
    (await a.call('place_order', { ...v, confirm_again: true })).ask_again,
    true,
  )
  await a.call('place_order', v, /Confirm again/)
  const o = await a.call('place_order', { ...v, confirm_again: true })
  assert.equal(o.total, 2176)
  pass('Second confirmation above 2000')
  await a.call('place_order', v, /Preview/)
  pass('Replay rejected')
  await call('track_order', { order_id: o.order_id }, /No matching/)
  await call('cancel_order', { order_id: o.order_id }, /No matching/)
  pass('Order ownership')
  assert.equal(
    (await a.call('cancel_order', { order_id: o.order_id })).status,
    'CANCELLED',
  )
  pass('Owner can cancel')
  const result = await chat('dosa under 300')
  assert(
    result.items?.length &&
      result.items.every((i) => /dosa/i.test(i.name) && i.price <= 300),
  )
  pass('Dish name and budget through chat')
  assert((await chat('first')).added)
  assert((await chat('preview')).preview)
  await chat('no')
  assert(!(await chat('yes')).order)
  pass('No followed by yes cannot place')
}
test()
  .then(() => {
    console.log(count, 'checks passed')
    process.exit(0)
  })
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
