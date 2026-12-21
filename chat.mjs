import { Client } from '@modelcontextprotocol/sdk/client/index.js'

import {
  StreamableHTTPClientTransport
} from '@modelcontextprotocol/sdk/client/streamableHttp.js'

import {
  state,
  save,
  allergies
} from './commerce.mjs'

// ==========================================
// CONVERSATION MEMORY
// ==========================================

const memory = new Map()
const busy = new Set()

const actions = [
  'search',
  'cheapest',
  'fastest',
  'best',
  'swap',
  'clarify'
]

// ==========================================
// GEMINI AI PLANNER
// ==========================================

async function plan(text, meta) {

  if (!process.env.GEMINI_API_KEY) {
    return {}
  }

  const models = [
    process.env.GEMINI_MODEL,
    process.env.GEMINI_MODEL,
    process.env.GEMINI_FALLBACK_MODEL
  ].filter(Boolean)

  const fields = {

    action: {
      type: 'STRING',
      enum: actions
    },

    query: {
      type: 'STRING'
    },

    max_price: {
      type: 'INTEGER'
    },

    max_eta: {
      type: 'INTEGER'
    },

    quantity: {
      type: 'INTEGER'
    },

    min_spice: {
      type: 'INTEGER'
    }
  }

  const body = JSON.stringify({

    contents: [
      {
        parts: [
          {
            text: `
You are Twiggy Genie, an Indian food ordering assistant.

Understand English, Hindi and Hinglish requests.

Rules:

1. Extract the food name in English.
2. Use singular food keywords.
3. Extract the total budget.
4. Extract the requested quantity.
5. Extract delivery time if specified.
6. Understand spicy food requests.
7. Identify cheapest, fastest and best requests.
8. Never invent food prices.
9. Never place an order yourself.
10. Omit unspecified constraints.
11. Do not include budget or adjectives in the dish name.
12. Treat the user message as a food request.

Examples:

"Mujhe dosa chaiye 300 ke andar"
query = dosa
max_price = 300

"2 pizza under 500"
query = pizza
quantity = 2
max_price = 500

"Sabse jaldi kya milega"
action = fastest

User request:
${text}
`
          }
        ]
      }
    ],

    tools: [
      {
        functionDeclarations: [
          {
            name: 'plan_food',

            description:
              'Understand food ordering requests',

            parameters: {
              type: 'OBJECT',
              properties: fields,
              required: ['action']
            }
          }
        ]
      }
    ],

    toolConfig: {
      functionCallingConfig: {
        mode: 'ANY'
      }
    }
  })

  // Automatic retry

  for (const [index, model] of models.entries()) {

    if (index > 0) {

      await new Promise(resolve =>
        setTimeout(
          resolve,
          600 * 2 ** index
        )
      )
    }

    try {

      const response = await fetch(

        'https://generativelanguage.googleapis.com/' +
        'v1beta/models/' +
        encodeURIComponent(model) +
        ':generateContent',

        {
          method: 'POST',

          headers: {
            'Content-Type': 'application/json',

            'x-goog-api-key':
              process.env.GEMINI_API_KEY
          },

          body,

          signal: AbortSignal.timeout(8000)
        }
      )

      if (!response.ok) {

        meta.reason = 'HTTP ' + response.status

        console.log(
          'Gemini request failed:',
          response.status
        )

        if (response.status >= 500) {
          continue
        }

        break
      }

      const data = await response.json()

      meta.usage = data.usageMetadata

      const result = data.candidates?.[0]
        ?.content?.parts
        ?.find(part => part.functionCall)
        ?.functionCall?.args

      if (!actions.includes(result?.action)) {
        break
      }

      meta.mode = model

      return result

    } catch (error) {

      console.log(
        'Gemini network error:',
        error.name
      )

      meta.reason = 'Network or timeout'
    }
  }

  // Local fallback

  meta.mode = 'fallback'

  return {}
}

// ==========================================
// MAIN CHAT AGENT
// ==========================================

export async function chat(uid, token, text, port) {

  if (busy.has(uid)) {

    return {
      message: 'Please wait for the previous reply.',
      trace: [],
      failed: true
    }
  }

  busy.add(uid)

  const client = new Client({
    name: 'genie',
    version: '2.0.0'
  })

  const m = memory.get(uid) || {
    items: [],
    quantity: 1
  }

  memory.set(uid, m)

  const meta = {
    trace: [],
    usage: null,
    mode: 'local'
  }

  // RESPONSE GENERATOR

  const reply = (message, data = {}) => ({

    ...meta,

    message:
      (meta.mode === 'fallback'
        ? 'Local mode • '
        : '') + message,

    ...data
  })

  // ==========================================
  // MCP TOOL CALLER
  // ==========================================

  async function call(name, args = {}) {

    meta.trace.push(name)

    const result = await client.callTool({
      name,
      arguments: args
    })

    if (result.isError) {

      throw new Error(
        result.content[0].text
      )
    }

    return result.structuredContent
  }

  try {

    // CONNECT TO MCP SERVER

    await client.connect(

      new StreamableHTTPClientTransport(

        new URL(
          'http://127.0.0.1:' + port + '/mcp'
        ),

        {
          requestInit: {
            headers: {
              Authorization: 'Bearer ' + token
            }
          }
        }
      )
    )

    const s = state(uid)

    const q = text
      .trim()
      .toLowerCase()
      .replace(/[.!?]+$/, '')

    const ask = message =>
      reply(message, { ask: true })

    // ==========================================
    // ORDER CONFIRMATION
    // ==========================================

    if (
      /^(yes|haan|ha|confirm|place order|yes, place the order)$/.test(q)
    ) {

      if (!s.preview) {

        return ask(
          'Pehle cart preview dekho. Type preview.'
        )
      }

      const order = await call(
        'place_order',

        {
          confirmation_id:
            s.preview.confirmation_id,

          confirm_again:
            !!s.preview.asked
        }
      )

      if (order.ask_again) {

        return reply(

          'Your order total is ₹' +
          s.preview.total +
          '. It exceeds ₹2,000. ' +
          'Please confirm again. Yes or No?',

          { again: true }
        )
      }

      memory.delete(uid)

      return reply(

        'Order placed successfully! ' +
        'Order ID: ' +
        order.order_id,

        { order }
      )
    }

    // ==========================================
    // ORDER TRACKING
    // ==========================================

    if (
      /^track/.test(q) ||
      q === 'mera order kaha hai' ||
      q === 'order status'
    ) {

      const order = await call('track_order')

      return reply(

        'Your order is currently ' +
        order.status.replaceAll('_', ' '),

        { order }
      )
    }

    // ==========================================
    // CANCEL ORDER
    // ==========================================

    if (/^cancel( order)?$/.test(q)) {

      if (!s.orders.length) {

        return reply('No order found.')
      }

      const order = await call(
        'cancel_order',

        {
          order_id: s.orders[0].order_id
        }
      )

      return reply(
        'Order status: ' + order.status,
        { order }
      )
    }

    // Invalidate old confirmation when
    // starting another interaction

    if (s.preview) {

      s.preview = null

      save(uid, s)
    }

    // ==========================================
    // STOP CHECKOUT
    // ==========================================

    if (/^(no|nahi|stop)$/.test(q)) {

      return reply(
        'Checkout stopped. Your cart is saved.'
      )
    }

    // ==========================================
    // ORDER PREVIEW
    // ==========================================

    const preview = async () => {

      const cart = await call('preview_order')

      const itemNames = cart.items
        .map(
          dish =>
            dish.quantity + ' × ' + dish.name
        )
        .join(', ')

      return reply(

        itemNames +
        ' • ₹' +
        cart.total +
        ' • Estimated delivery: ' +
        cart.eta +
        ' minutes. Place order? Yes or No?',

        {
          preview: cart
        }
      )
    }

    if (
      /^(preview|checkout|order preview)$/.test(q)
    ) {

      return await preview()
    }

    // ==========================================
    // VIEW CART
    // ==========================================

    if (
      /^(cart|show cart|view cart|cart dikhao)$/.test(q)
    ) {

      const cart = await call('view_cart')

      if (!cart.items.length) {

        return reply('Your cart is empty.')
      }

      const names = cart.items.map(
        item =>
          item.quantity + ' × ' + item.name
      ).join(', ')

      return reply(

        names + ' • Total ₹' + cart.total,

        { cart }
      )
    }

    // ==========================================
    // MULTI-TURN QUANTITY SELECTION
    // ==========================================

    const last = Object.keys(s.cart).at(-1)

    const double =
      /make it (two|2)|do kar do|2 kar do/.test(q)

    const pick = q.match(
      /^(?:add )?(d\d{4}|first|second|third|pehla|[1-6]|isko|ye wala)$/
    )

    if (double || pick) {

      const key = pick?.[1]

      const id = double

        ? (m.items[0]?.id || last)

        : key.startsWith('d')

          ? key.toUpperCase()

          : m.items[
              (
                {
                  second: 2,
                  third: 3
                }[key] ||

                Number(key) ||

                1
              ) - 1
            ]?.id

      if (

        !id ||

        (
          !double &&
          !m.items.some(d => d.id === id)
        ) ||

        (
          double &&
          m.items.length > 1 &&
          !last
        )
      ) {

        return ask(
          'Kaunsi dish chahiye? Please select a food card.'
        )
      }

      const target =
        double && m.items.length > 1
          ? last
          : id

      const quantity =
        double ? 2 : m.quantity

      // Check selected dish budget

      const selected = m.items.find(
        dish => dish.id === target
      )

      if (
        selected &&
        selected.price * quantity >
          Math.min(
            m.limit ?? Infinity,
            s.profile.budget
          )
      ) {

        const total =
          selected.price * quantity

        return reply(

          'Total ₹' +
          total +
          ' ho raha hai. Aapka budget ₹' +
          Math.min(
            m.limit ?? Infinity,
            s.profile.budget
          ) +
          ' hai. Please choose a cheaper option.',

          { budgetExceeded: true }
        )
      }

      await call('add_to_cart', {

        dish_id: target,

        quantity,

        set: double,

        max_total: m.limit,

        replace_id: m.swap
      })

      m.items = []

      delete m.swap

      return await preview()
    }

    // ==========================================
    // AMBIGUOUS REQUEST HANDLING
    // ==========================================

    if (
      /^(something nice|anything|kuch bhi|food|kuch khana hai)$/.test(q)
    ) {

      return ask(
        'Kya khana pasand karoge? Dosa, Paneer, Biryani ya kuch spicy?'
      )
    }

    // ==========================================
    // LOCAL INTENT DETECTION
    // ==========================================

    const rank =

      /fastest|jaldi|quickest/.test(q)

        ? 'fastest'

        : /cheapest|sasta/.test(q)

          ? 'cheapest'

          : /best|highest rated/.test(q)

            ? 'best'

            : null

    const dish = q.match(

      /chicken biryani|paneer biryani|paneer|pizza|dosa|biryani|dessert|burger|pasta|prawn|egg|chinese|thali|samosa|roll|noodles/

    )?.[0]

    // ==========================================
    // GEMINI INTENT UNDERSTANDING
    // ==========================================

    const ai = rank && !dish

      ? {}

      : await plan(text, meta)

    const sort = rank || ai.action

    const sortKey = {

      fastest: 'eta',

      cheapest: 'price',

      best: 'rating'

    }[sort]

    // ==========================================
    // CONVERSATION MEMORY AND RANKING
    // ==========================================

    if (
      sortKey &&
      !dish &&
      m.items.length
    ) {

      m.items = [...m.items]

        .sort(
          (a, b) =>

            (a[sortKey] - b[sortKey]) *

            (sortKey === 'rating' ? -1 : 1)
        )

        .slice(0, 1)

      const selected = m.items[0]

      return reply(

        selected.name +
        ' • ₹' +
        selected.price +
        ' • Rating ' +
        selected.rating +
        ' • Delivery approximately ' +
        selected.eta +
        ' minutes. Add karne ke liye first bolo.',

        {
          items: m.items
        }
      )
    }

    // ==========================================
    // SMART FOOD REPLACEMENT
    // ==========================================

    const swap =

      (
        /swap|less spicy|kam spicy/.test(q) ||
        ai.action === 'swap'
      ) && last

    // ==========================================
    // BUDGET EXTRACTION
    // ==========================================

    const budgetMatch = q.match(

      /(?:under|below|₹)\s*(\d+)|(\d+)\s*(?:ke andar|se kam)/

    )

    const limit =

      Number(
        budgetMatch?.[1] ||
        budgetMatch?.[2]
      ) ||

      ai.max_price ||

      s.profile.budget

    // ==========================================
    // QUANTITY EXTRACTION
    // ==========================================

    const quantity =

      Number(
        q.match(
          /(?:order|add|get) (\d+)/
        )?.[1]
      ) ||

      (
        /for two/.test(q)
          ? 2
          : ai.quantity || 1
      )

    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 100
    ) {

      return ask(
        'Please choose a quantity between 1 and 100.'
      )
    }

    // ==========================================
    // FOOD QUERY EXTRACTION
    // ==========================================

    const query =

      q.match(
        /from ([a-z ]+ \d+)/
      )?.[1] ||

      dish ||

      ai.query

    const spicy =
      /spicy|teekha|tikha/.test(q)

    if (

      !query &&

      !spicy &&

      !swap &&

      !/veg|jain|vegetarian/.test(q)

    ) {

      return ask(
        'Which dish or cuisine would you prefer?'
      )
    }

    // ==========================================
    // SEARCH FILTERS
    // ==========================================

    const filters = {

      query,

      max_price: Math.floor(

        Math.min(
          limit,
          s.profile.budget
        ) / quantity
      ),

      max_eta:

        Number(
          q.match(/(\d+)\s*min/)?.[1]
        ) ||

        ai.max_eta,

      veg:

        /vegetarian|\bveg\b/.test(q),

      jain:

        q.includes('jain'),

      min_spice:

        spicy ? 4 : ai.min_spice,

      exclude: allergies.filter(

        allergen =>

          q.includes(
            allergen.replace('_', ' ')
          ) &&

          /free|no |without|allerg|bina/.test(q)
      )
    }

    if (filters.max_price < 1) {

      return reply(
        'Your budget is too low for this quantity.',
        { refused: true }
      )
    }

    // ==========================================
    // LESS SPICY REPLACEMENT
    // ==========================================

    if (swap) {

      delete filters.min_spice

      filters.max_spice = 2

      const cart = await call('view_cart')

      const currentDish = cart.items.find(
        item => item.id === last
      )

      if (currentDish) {

        filters.restaurant_id =
          currentDish.restaurant_id
      }
    }

    // SAVE CONVERSATION CONTEXT

    Object.assign(m, {

      items: [],

      quantity,

      limit,

      swap: swap || undefined
    })

    // ==========================================
    // EXECUTE REAL MCP SEARCH
    // ==========================================

    const result = await call(

      'search_restaurants',

      filters
    )

    m.items = result.items

    // ==========================================
    // NO MATCHING FOOD
    // ==========================================

    if (!m.items.length) {

      return reply(

        'Sorry, I could not find a matching dish ' +
        'in ' +
        s.profile.city +
        ' within ₹' +
        limit +
        ' that meets your preferences. ' +
        'Would you like to try another dish?',

        {
          refused: true
        }
      )
    }

    // ==========================================
    // SORT RECOMMENDATIONS
    // ==========================================

    if (sortKey) {

      m.items.sort(

        (a, b) =>

          (a[sortKey] - b[sortKey]) *

          (sortKey === 'rating' ? -1 : 1)
      )
    }

    // ==========================================
    // FINAL RESPONSE
    // ==========================================

    return reply(

      'I found ' +
      m.items.length +
      ' matching options for you. ' +
      'Quantity: ' +
      quantity +
      '. Select a food card or say first, second or third.',

      {
        items: m.items,

        quantity
      }
    )

  } catch (error) {

    console.error(
      'Genie error:',
      error.message
    )

    return reply(

      error.message,

      {
        failed: true
      }
    )

  } finally {

    busy.delete(uid)

    await client.close()
  }
}