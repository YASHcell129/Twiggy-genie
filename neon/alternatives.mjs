import { localSupply } from './commerce.mjs'
import { recommend } from './picks.mjs'
import { pronounce } from '../speech.mjs'

const signature = (s) => JSON.stringify([s.profile, s.cart, s.cartLimit])
function rank(s, rows, term) {
  const words = term.toLowerCase().split(/\s+/)
  function affinity(d) {
    const title = d.name.toLowerCase()
    if (words.includes('dessert'))
      return /street food|snack/i.test(d.cuisine) ? 2 : 0
    if (words.some((w) => w.length >= 4 && title.includes(w))) return 3
    return words.includes('biryani') && /rice|pulao/i.test(title) ? 2 : 0
  }
  const relevant = rows.filter((d) => affinity(d) > 0)
  return recommend(s, relevant.length ? relevant : rows).ranked.sort(
    (a, b) => affinity(b) - affinity(a),
  )
}
const speech = (en, hi) => ({ spokenEn: en, spokenHi: pronounce(hi, 'hi-IN') })
export async function offer({
  s,
  m,
  call,
  say,
  reply,
  filters,
  quantity,
  limit,
  left,
  term,
}) {
  Object.assign(m, {
    items: [],
    pool: null,
    pick: null,
    swap: undefined,
    topic: undefined,
    quantity: 1,
    limit: undefined,
  })
  const city = s.profile.city
  const { cheapest, match } = localSupply(city, term)
  const absent = !Number.isFinite(match)
  const over = (absent ? cheapest : match) * quantity > left
  const reason = over
    ? 'BUDGET_CONFLICT'
    : absent
      ? 'NO_AVAILABILITY'
      : 'SAFE_REFUSAL'
  const label = (term || 'this request').replace(/\b[a-z]/g, (c) =>
    c.toUpperCase(),
  )
  const portions = quantity === 1 ? 'one portion' : quantity + ' portions'
  const intro = absent
    ? [
        label + ' is unavailable in ' + city + '. ',
        city + ' mein ' + label + ' available nahi hai. ',
        city + ' में ' + label + ' उपलब्ध नहीं है। ',
      ]
    : ['', '', '']
  const lines = over
    ? [
        '₹' +
          left +
          ' won’t cover ' +
          portions +
          '. ' +
          (quantity > 1
            ? 'Try fewer portions or another dish.'
            : 'Your cart is unchanged.'),
        '₹' +
          left +
          ' mein ' +
          quantity +
          ' plate nahi mil rahi. ' +
          (quantity > 1 ? 'Quantity kam karein?' : 'Cart wahi hai.'),
        left +
          ' रुपये में ' +
          quantity +
          ' प्लेट नहीं मिल रही हैं। ' +
          (quantity > 1 ? 'कम प्लेट लें?' : 'कार्ट वैसा ही है।'),
      ]
    : absent
      ? ['', '', '']
      : [
          'No match with your current filters. ',
          'In filters mein match nahi mila. ',
          'इन शर्तों में कोई विकल्प नहीं मिला। ',
        ]
  const { query, max_price, ...constraints } = filters
  const args = {
    ...constraints,
    all_matches: true,
    max_price: Math.floor(left / quantity),
  }
  // Leave the profile, exclusions, ETA, requested quantities and price cap intact.
  const possible =
    args.max_price >= 1 && cheapest <= args.max_price
      ? (await call('search_restaurants', args)).items
      : []
  const canOffer = possible.length > 0
  if (canOffer)
    m.offer = {
      args,
      quantity,
      limit,
      term: label,
      signature: signature(s),
      expires: Date.now() + 120000,
    }
  const kind =
    /dessert/i.test(label) &&
    possible.some((d) => /street food/i.test(d.cuisine))
      ? 'snacks'
      : /chicken biryani/i.test(label) &&
          possible.some((d) => /chicken|rice/i.test(d.name))
        ? 'chicken or rice dishes'
        : 'other dishes'
  const suffix = canOffer
    ? [
        'Would you like to see ' +
          kind +
          ' within ₹' +
          left +
          ' for ' +
          portions +
          '?',
        '₹' +
          left +
          ' mein ' +
          quantity +
          ' plate ke liye aur options dikhaun?',
        left + ' रुपये में ' + quantity + ' प्लेट के लिए दूसरे विकल्प दिखाऊँ?',
      ]
    : over
      ? ['', '', '']
      : [
          'Nothing else fits ₹' + left + ' either.',
          '₹' + left + ' mein doosra match bhi nahi mila. ',
          left + ' रुपये में दूसरा विकल्प भी नहीं मिला।',
        ]
  const [en, h, hi] = intro.map((v, i) =>
    [v, lines[i], suffix[i]].join(' ').replace(/\s+/g, ' ').trim(),
  )
  return reply(say(en, h), {
    reason,
    unavailable: absent,
    budgetConflict: over,
    refused: true,
    ask: true,
    offer: canOffer,
    ...speech(en, hi),
  })
}
export async function answerOffer({ s, m, q, call, reply, say, diverse }) {
  const offer = m.offer
  delete m.offer
  if (!offer) return
  if (/^(no|nahi|nahin|no thanks|rehne do)$/.test(q))
    return reply(
      say('Okay, your cart is unchanged.', 'Theek hai, cart wahi hai.'),
      { ask: true, spokenHi: 'ठीक है, कार्ट वैसा ही है।' },
    )
  if (
    !/^(yes|yeah|ha|haan|han|ok|okay|sure|dikhao|haan dikhao|show me|show alternatives|alternatives|kuch aur|aur dikhao|yes please)$/.test(
      q,
    )
  )
    return
  if (
    s.preview ||
    offer.expires <= Date.now() ||
    offer.signature !== signature(s)
  )
    return reply(
      say(
        'Please repeat the search. Nothing was added.',
        'Dobara search karo. Kuch add nahi hua.',
      ),
      { ask: true },
    )
  const { args, quantity, limit, term } = offer
  const rows = (await call('search_restaurants', args)).items
  if (!rows.length)
    return reply(
      say('No eligible alternatives remain.', 'Ab koi option nahi bacha.'),
      { ask: true, refused: true },
    )
  const pool = diverse(rank(s, rows, term))
  Object.assign(m, {
    pool,
    items: pool.slice(0, 7),
    quantity,
    limit,
    topic: undefined,
    limits: {
      veg: args.veg,
      jain: args.jain,
      max_eta: args.max_eta,
      heat: args.min_spice ? 'hot' : args.max_spice ? 'mild' : undefined,
    },
  })
  return reply(
    say(
      'Alternatives for ' +
        quantity +
        (quantity === 1 ? ' portion' : ' portions') +
        '. Choose one to add.',
      'Ye ' + quantity + ' plate ke options hain. Add karne ke liye ek chuno.',
    ),
    { items: m.items, quantity, alternatives: true },
  )
}
