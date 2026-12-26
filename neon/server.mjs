import {installDirectory} from '../directory.mjs'
import {offers} from '../offers.mjs'
import { query } from './db.mjs'
await query('SELECT id FROM twiggy.migrations WHERE id=$1', ['v1']).then(
  (r) => {
    if (!r.rowCount) throw Error('Run database setup first')
  },
)
import { installKitchen } from './kitchen.mjs'
import { installTts } from '../tts.mjs'
import { installNotifications } from './notifications.mjs'
import { installGroup } from './group.mjs'
import { installPicks } from './picks.mjs'
import express from 'express'
import { install, local, sessionUser } from './auth.mjs'
import { z } from 'zod'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import { db, state, run, status, cities, allergies } from './commerce.mjs'
import { chat } from './chat.mjs'
import { buildSync } from 'esbuild'
buildSync({
  entryPoints: ['app.jsx'],
  bundle: true,
  minify: true,
  outfile: 'public/app.js',
})
const app = express(),
  port = Number(process.env.PORT || 3000)
app.use(async (req, res, next) => {
  if (
    local &&
    req.headers.host?.split(':')[0] !== 'localhost' &&
    req.headers.host?.split(':')[0] !== '127.0.0.1'
  )
    return res.sendStatus(403)
  if (
    req.method === 'POST' &&
    req.path !== '/mcp' &&
    !req.is('application/json')
  )
    return res.sendStatus(415)
  res.set('Cache-Control', 'no-store')
  next()
})
app.use(express.json({ limit: '32kb' }), express.static('public'))
app.get('/offers', (req,res)=>res.json(offers()))
app.get('/options', async (req, res) => res.json({ cities, allergies }))
const str = z.string().min(1),
  n = z.number().positive().optional(),
  b = z.boolean().optional(),
  t = str.optional()
const schemas = {
  search_restaurants: {
    all_matches: b,
    sort: z.enum(['price', 'rating', 'eta']).optional(),
    query: t,
    cuisine: t,
    veg: b,
    jain: b,
    min_rating: n,
    max_price: n,
    min_spice: n,
    max_spice: n,
    max_eta: n,
    exclude: z.array(str).optional(),
  },
  get_menu: { restaurant_id: str },
  add_bundle: {
    ids: z.array(str).min(1).max(100),
    limit: z.number().positive(),
  },
  add_to_cart: {
    dish_id: str,
    quantity: z.number().int().min(0).max(100).optional(),
    set: b,
    replace_id: t,
    max_total: n,
  },
  view_cart: {},
  preview_order:{coupon:z.string().trim().max(32).optional()},
  place_order: { confirmation_id: str, confirm_again: b },
  track_order: { order_id: t },
  cancel_order: { order_id: str },
}
const profile = z.object({
  diet: z.enum(['veg', 'nonveg', 'jain', 'eggetarian']),
  city: z.enum(cities),
  budget: z.number().positive().default(500),
  allergens: z.array(str).default([]),
  address: t,
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
})
install(app, profile)
installKitchen(app)
installTts(app)
installNotifications(app, db)
installPicks(app)
installGroup(app)
app.get('/shield', async (req, res) =>
  res.json(await run(req.uid, 'shield', {})),
)
// Stream only the signed-in user's changing delivery state. Recheck session on each tick.
app.get('/order-events', async (req, res) => {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-store, no-transform',
    'X-Accel-Buffering': 'no',
  })
  res.flushHeaders()
  let previous = '',
    last = 0,
    publishing = false
  const timer = setInterval(publish, 1000)
  res.on('close', () => clearInterval(timer))
  async function publish() {
    if (publishing) return
    publishing = true
    try {
      if ((await sessionUser(req.token)) !== req.uid) return res.end()
      const orders = (await state(req.uid)).orders.map((o) => ({
        ...o,
        status: status(o),
      }))
      const active = orders.filter(
        (o) => !['CANCELLED', 'DELIVERED'].includes(o.status),
      )
      const latest = orders
        .slice(0, 10)
        .map(({ order_id, status }) => ({ order_id, status }))
      const data = JSON.stringify({ active, latest })
      if (data !== previous) {
        res.write('data: ' + data + '\n\n')
        previous = data
        last = Date.now()
      } else if (Date.now() - last >= 15000) {
        res.write(': ping\n\n')
        last = Date.now()
      }
    } catch {
      res.end()
    } finally {
      publishing = false
    }
  }
  publish()
})
app.get('/active-orders', async (req, res) => {
  const active = (await state(req.uid)).orders
    .map((o) => ({ ...o, status: status(o) }))
    .filter((o) => !['CANCELLED', 'DELIVERED'].includes(o.status))
  res.json({ active, now: Date.now() })
})
app.get('/me', async (req, res) =>
  res.json({
    serverTime: Date.now(),
    ...(await state(req.uid)),
    basket: await run(req.uid, 'view_cart', {}),
  }),
)
app.post('/reorder', async (req, res) =>
  res.json(
    await run(req.uid, 'restore_order', {
      order_id: str.parse(req.body.order_id),
    }),
  ),
)
installDirectory(app)
app.post('/api/tools/:name', async (req, res) => {
  const key = req.params.name
  if (!Object.hasOwn(schemas, key)) return res.sendStatus(404)
  const args = z.object(schemas[key]).parse(req.body)
  res.json(
    await run(
      req.uid,
      key,
      key === 'add_bundle' ? { ...args, keepLimit: true } : args,
    ),
  )
})
const dishSchema = z.object({
  id: str,
  restaurant_id: str,
  name: str,
  veg_type: str,
  jain_friendly: z.boolean(),
  spice_level: z.number(),
  allergens: z.array(str),
  price: z.number(),
  prep_minutes: z.number(),
  rating: z.number(),
  restaurant: str,
  cuisine: str,
  restaurant_rating: z.number(),
  eta: z.number(),
  quantity: z.number().int().positive().optional(),
})
const restaurantSchema = z.object({
  id: str,
  name: str,
  city: str,
  cuisine: str,
  lat: z.number(),
  lng: z.number(),
  rating: z.number(),
  open_hours: str,
  is_open: z.boolean(),
  price_band: z.number(),
})
const menu = {
  items: z.array(dishSchema),
  restaurants: z.array(restaurantSchema),
  estimated: z.boolean(),
}
const cart = {
  items: z.array(dishSchema),
  total:z.number().nonnegative(),subtotal:z.number().optional(),discount:z.number().optional(),coupon:t,
  eta: z.number(),
}
const order = {
  ...cart,
  rider: t,
  method: t,
  order_id: str,
  time: z.number(),
  status: str,
  cancelled: b,
}
const outputs = {
  search_restaurants: menu,
  get_menu: menu,
  add_to_cart: cart,
  add_bundle: cart,
  view_cart: cart,
  preview_order: {
    ...cart,
    confirmation_id: str,
    expires: z.number(),
    extra_required: z.boolean(),
  },
  place_order: { ...z.object(order).partial().shape, ask_again: b },
  track_order: order,
  cancel_order: order,
}
app.post('/mcp', async (req, res) => {
  const server = new McpServer({ name: 'twiggy', version: '1.0.0' })
  for (const [key, inputSchema] of Object.entries(schemas)) {
    server.registerTool(
      key,
      {
        description:
          key === 'add_bundle'
            ? 'Add all listed portions together. Repeat a dish ID for each portion. Limit is the maximum resulting cart total.'
            : key === 'add_to_cart'
              ? 'Add quantity. set=true sets absolute count. Zero removes. replace_id swaps.'
              : key === 'place_order'
                ? 'Only after explicit yes. If ask_again, obtain another yes before confirm_again.'
                : key.replaceAll('_', ' '),
        inputSchema,
        outputSchema: outputs[key],
      },
      async (args) => {
        try {
          const result = await run(
            req.uid,
            key,
            key === 'add_bundle' ? { ...args, keepLimit: true } : args,
          )
          return {
            content: [{ type: 'text', text: JSON.stringify(result) }],
            structuredContent: result,
          }
        } catch (e) {
          return {
            isError: true,
            content: [
              {
                type: 'text',
                text: e.code ? 'Database request failed' : e.message,
              },
            ],
          }
        }
      },
    )
  }
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  })
  res.on('close', () => server.close())
  await server.connect(transport)
  await transport.handleRequest(req, res, req.body)
})
app.all('/mcp', async (req, res) => res.sendStatus(405))
app.post('/chat', async (req, res) => {
  const result = await chat(
    req.uid,
    req.token,
    str.parse(req.body.text),
    port,
    req.body.checkout,
    req.body.handsFree === true,
    req.body.voiceLocale,
  )
  if (!req.body.stream) return res.json(result)
  res.type('application/x-ndjson')
  for (const word of result.message.split(' ')) {
    res.write(JSON.stringify({ word }) + '\n')
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
  res.end(JSON.stringify({ result }) + '\n')
})
app.use((e, req, res, next) =>
  res
    .status(400)
    .json({
      error:
        e instanceof z.ZodError
          ? 'Check ' + e.issues[0].path.join('.') + ' and try again.'
          : e.code === '23505'
            ? 'Email already exists'
            : e.code
              ? 'Database request failed'
              : e.message,
    }),
)
app.listen(port, local ? '127.0.0.1' : '0.0.0.0', () =>
  console.log('http://localhost:' + port),
)
