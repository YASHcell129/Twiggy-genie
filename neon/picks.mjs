import { state, run, status, save } from './commerce.mjs'
import { randomInt } from 'node:crypto'
import { z } from 'zod'
const centres = {
  Bengaluru: [12.97, 77.59],
  Chennai: [13.08, 80.27],
  Pune: [18.52, 73.86],
  Delhi: [28.61, 77.21],
  Mumbai: [19.08, 72.88],
  Hyderabad: [17.39, 78.49],
}
const cache = new Map()
async function weather(city) {
  const last = cache.get(city)
  if (last?.until > Date.now()) return last.data
  const [lat, lon] = centres[city]
  let data = null
  try {
    const r = await fetch(
      'https://api.open-meteo.com/v1/forecast?latitude=' +
        lat +
        '&longitude=' +
        lon +
        '&current=temperature_2m,precipitation,weather_code,is_day',
      { signal: AbortSignal.timeout(3500) },
    )
    if (r.ok) {
      const { current: c } = await r.json()
      if (Number.isFinite(c.temperature_2m) && Number.isFinite(c.precipitation))
        data = {
          temp: c.temperature_2m,
          rain: c.precipitation > 0,
          code: c.weather_code,
          night: c.is_day === 0,
        }
    }
  } catch {}
  cache.set(city, { data, until: Date.now() + (data ? 900000 : 60000) })
  return data
}
export function taste(s) {
  const delivered = s.orders.filter((o) => status(o) === 'DELIVERED')
  const rows = s.memoryOff ? [] : delivered.slice(0, 30)
  const counts = new Map()
  let spice = 0,
    n = 0
  for (const o of rows)
    for (const d of o.items) {
      counts.set(d.cuisine, (counts.get(d.cuisine) || 0) + d.quantity)
      spice += d.quantity * d.spice_level
      n += d.quantity
    }
  return {
    off: !!s.memoryOff,
    count: rows.length,
    cuisine: [...counts].sort((a, b) => b[1] - a[1])[0]?.[0],
    spice: n ? Math.round(spice / n) : null,
    usual: rows[0]?.items[0]?.name,
  }
}
const periods = [
  ['Breakfast', /dosa|idli|upma|vada|paratha/i],
  ['Lunch', /rice|thali|biryani|paneer|salad/i],
  ['Afternoon', /chaat|puri|pav|roll|brownie/i],
  ['Dinner', /dal|paneer|rice|chicken|noodle|thali/i],
  ['Late night', /khichdi|dosa|roll|salad/i],
]
export function recommend(
  s,
  items,
  w = null,
  hr = Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      hourCycle: 'h23',
    }).format(new Date()),
  ),
) {
  const [period, foods] =
    periods[
      hr < 6 ? 4 : hr < 11 ? 0 : hr < 16 ? 1 : hr < 19 ? 2 : hr < 23 ? 3 : 4
    ]
  const memory = taste(s)
  const ranked = items
    .map((d) => {
      const why = ['★ ' + d.rating + ' · ~' + d.eta + ' min']
      let score = Math.round(10 * d.rating) - Math.floor(d.eta / 5)
      if (memory.cuisine === d.cuisine) {
        score += 12
        why.push('Frequent cuisine: ' + d.cuisine)
      }
      if (memory.spice === d.spice_level) {
        score += 6
        why.push('Matches usual spice level ' + memory.spice + '/5')
      }
      if (foods.test(d.name)) {
        score += 7
        why.push(period + ' pick')
      }
      if (
        w &&
        (w.rain || w.temp < 20
          ? /noodle|pav|dosa|khichdi|vada/i.test(d.name)
          : w.temp >= 30 && /salad|custard|rasmalai|chaat/i.test(d.name))
      ) {
        score += 10
        why.push(
          w.rain
            ? 'Warm pick for rain'
            : w.temp < 20
              ? 'Warm pick for cooler weather'
              : 'Light pick for hot weather',
        )
      }
      return { ...d, score, why }
    })
    .sort((a, b) => b.score - a.score || a.price - b.price)
  return { memory, period, ranked }
}
// Multiple-choice knapsack. One portion per person, one variant per base dish.
export function optimize(rows, people, limit) {
  const groups = new Map()
  for (const d of rows) {
    const name = d.name.split(' (')[0]
    if (!groups.has(name)) groups.set(name, [])
    groups.get(name).push(d)
  }
  const dp = Array.from({ length: people + 1 }, () => new Map())
  dp[0].set(0, { total: 0, score: 0, items: [] })
  for (const group of groups.values()) {
    group.sort((a, b) => a.price - b.price || b.score - a.score)
    let best = -Infinity
    const choices = group.filter((x) => {
      if (x.score <= best) return false
      best = x.score
      return true
    })
    for (let n = people; n > 0; n--)
      for (const prev of dp[n - 1].values())
        for (const d of choices) {
          const total = d.price + prev.total,
            score = d.score + prev.score
          if (total > limit) break
          if ((dp[n].get(total)?.score ?? -Infinity) < score)
            dp[n].set(total, { total, score, items: [...prev.items, d] })
        }
  }
  const all = [...dp[people].values()].sort((a, b) => a.total - b.total)
  if (!all.length) return []
  const best = all.reduce((x, y) => (x.score >= y.score ? x : y))
  return best === all[0]
    ? [{ ...best, label: 'Best match & lowest cost' }]
    : [
        { ...best, label: 'Best match' },
        { ...all[0], label: 'Lowest cost' },
      ]
}
export function installPicks(app) {
  app.post('/memory', async (req, res) => {
    const s = await state(req.uid)
    s.memoryOff = !z.boolean().parse(req.body.enabled)
    await save(req.uid, s)
    res.json({ ok: true })
  })
  app.post('/picks', async (req, res) => {
    const uid = req.uid
    const { budget, people, mode } = z
      .object({
        budget: z.number().int().positive(),
        people: z.number().int().min(1).max(8),
        mode: z.enum(['plan', 'discover', 'surprise']),
      })
      .parse(req.body)
    const city = (await state(uid)).profile.city,
      w = await weather(city)
    const s = await state(uid)
    if (city !== s.profile.city)
      throw Error('City changed. Refresh your picks.')
    const c = await run(uid, 'view_cart', {})
    const limit = Math.min(
      budget,
      Math.min(s.cartLimit ?? Infinity, s.profile.budget) - c.total,
    )
    const { items } = await run(uid, 'search_restaurants', {
      max_price: limit,
      all_matches: true,
    })
    const { memory, period, ranked } = recommend(s, items, w)
    const picks = ranked
      .filter(
        (d, i) =>
          ranked.findIndex(
            (x) => x.name.split(' (')[0] === d.name.split(' (')[0],
          ) === i,
      )
      .slice(0, 10)
    const plans = mode === 'plan' ? optimize(ranked, people, limit) : []
    res.json({
      memory,
      period,
      limit,
      w,
      plans,
      picks:
        mode === 'surprise' && picks.length
          ? [picks[randomInt(picks.length)]]
          : picks,
    })
  })
  app.post('/add-picks', async (req, res) => {
    const { ids, limit } = z
      .object({
        ids: z.array(z.string()).min(1).max(8),
        limit: z.number().int().positive(),
      })
      .parse(req.body)
    const before = (await run(req.uid, 'view_cart', {})).total
    res.json(await run(req.uid, 'add_bundle', { ids, limit: before + limit }))
  })
}
