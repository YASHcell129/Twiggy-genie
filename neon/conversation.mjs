import { offer } from './alternatives.mjs'
import { recommend } from './picks.mjs'
import { preferences, base } from './waiter.mjs'
import { normalize, intent } from '../speech.mjs'

// Show different dishes before listing more sizes of the same item.
export function diverse(rows) {
  const seen = new Set(),
    front = [],
    tail = []
  for (const d of rows) {
    const base = d.name.split(' (')[0]
    ;(seen.has(base) ? tail : front).push(d)
    seen.add(base)
  }
  return [...front, ...tail]
}
const format = (d) =>
  d.name + ' · ₹' + d.price + ' · ★ ' + d.rating + ' · ' + d.eta + ' min'
export async function converse({
  original,
  s,
  m,
  call,
  reply,
  say,
  previousPick,
}) {
  const q = normalize(original)
    .replace(/\bkuchh\b/g, 'kuch')
    .replace(/\bsajest\b/g, 'suggest')
    .replace(/[?!.,]+$/, '')
    .trim()
  // Explicit restaurant requests must retain the exact restaurant filter.
  if (
    /^(?:start over|reset preferences|reset suggestions|phir se shuru karo)$/.test(
      q,
    )
  ) {
    Object.assign(m, {
      topic: undefined,
      skip: [],
      passed: [],
      avoid: [],
      pool: null,
      items: [],
      pick: null,
      limits: null,
      limit: undefined,
      quantity: 1,
      swap: undefined,
    })
    return reply(
      say(
        'Fresh suggestions. Your cart and profile are unchanged.',
        'Naye suggestions se shuru karte hain. Cart aur profile wahi hain.',
      ),
      { ask: true },
    )
  }
  const pref = preferences(q, m)
  if (/^(?:aur kuch nahi|nothing else|no more|bas itna hi)$/.test(q))
    return reply(
      say(
        'Your cart is unchanged. Say checkout to review it.',
        'Cart wahi hai. Bill dekhne ke liye checkout bolo.',
      ),
      { ask: true },
    )
  if (/\bfrom\s+/.test(q) && !pref.reject) return
  const why =
    /^(?:why|why this|why that|why this one|why did you pick (?:it|this)|kyu|kyun|kyon|ye kyu|ye kyun|ye kyon|reason|reason batao)$/.test(
      q,
    )
  const other =
    pref.next ||
    (!!previousPick && /^(no|nahi)$/.test(q)) ||
    /^(?:something else|anything else|another suggestion|next suggestion|not this|not this one|i don'?t like (?:this|it)|kuch aur(?: dikhao| batao| suggest karo)?|ye nahi|ye pasand nahi(?: hai)?|dusra suggest karo)$/.test(
      q,
    )
  const cheaper =
    /cheaper|less expensive|lower price|sast[ai]|saste|kam daam/.test(q)
  const faster = /faster|sooner|jaldi|jald[ie] wala/.test(q)
  const mild =
    pref.mild || /less spicy|milder|kam (?:spicy|teekha|tikha)|mild/.test(q)
  const best =
    /^(?:best|which is best|which one is best|which one should i (?:get|pick)|inme se best|isme se best|.*(?:inme|isme|inamen|isamen) se (?:kaun ?sa|kon ?sa|best)(?: lu| loon| hai| h)?|(?:inme|isme) se kya lu|sabse ac+h+a|.*kaun ?sa ac+h+a hai|best wala|best option|best konsa hai)$/.test(
      q,
    )
  const pick =
    /\b(?:suggest|recommend|recommendation|recommendations|surprise me|you choose|you decide|you pick|pick for me|what should i (?:eat|order|try)|what do you think|kya kha\w*|kya mangau\w*|(?:kuch|koi|koee) ac+h+a|kuch achchha|koee achchha|kuch badiya|kuch badhiya|tum batao|tum decide karo|aap batao|aap hi batao|jo tumhe pasand ho|your pick|choose for me|pick something|kuch batao|apni (?:pasand|marzi)|tum hi batao)\b/.test(
      q,
    ) ||
    /^(?:anything|kuch bhi|kuch khana hai|i am hungry|i'm hungry|bhook lagi hai)$/.test(
      q,
    )
  const remaining =
    /^(?:how much (?:is )?left|remaining budget|budget left|kitna bacha hai|kitne paise bache hai|mera total kitna hai|what'?s my total|cart total|kitna aur le sakta hu)$/.test(
      q,
    )
  const add =
    /^(?:add it|add this|add that|add your pick|isko add karo|ise add karo|yahi add karo|ise jod karo|ye add karo|wahi add karo|isko cart mein daal karo)$/.test(
      q,
    )
  if (add && previousPick && m.items[0]?.id === previousPick)
    return { select: previousPick }
  if (remaining) {
    const cart = await call('view_cart')
    const left =
      Math.min(s.cartLimit ?? Infinity, s.profile.budget) - cart.total
    return reply(
      say(
        'Your total is ₹' + cart.total + '. You have ₹' + left + ' left.',
        'Total ₹' + cart.total + ' hai. ₹' + left + ' aur bache hain.',
      ),
      {
        spokenHi:
          'कुल ' + cart.total + ' रुपये हुए। आप ' + left + ' रुपये और खर्च कर सकते हैं।',
      },
    )
  }
  const more =
    /^(?:more|more options|next|aur options|aur dikhao|aur vikalp)$/.test(q)
  if (more && m.pool?.length && m.items.length) {
    const last = m.pool.findIndex((d) => d.id === m.items.at(-1).id)
    const start = last + 1 >= m.pool.length ? 0 : last + 1
    if (m.pool.length <= 7)
      return reply(
        say(
          'All matching choices are already shown.',
          'Saare matching options screen par hain.',
        ),
        { spokenHi: 'सभी विकल्प स्क्रीन पर हैं।' },
      )
    m.items = m.pool.slice(start, start + 7)
    m.pick = null
    return reply(say('Here are more options.', 'Ye options dekho.'), {
      items: m.items,
      quantity: m.quantity,
    })
  }
  const spiceRequest =
    (pref.hot || mild) &&
    !/\b(?:swap|replace|add|remove|cart|make it|reorder)\b/.test(q)
  const change = pref.reject || other
  if (
    !change &&
    !spiceRequest &&
    !pick &&
    !why &&
    !best &&
    !cheaper &&
    !faster &&
    !mild
  )
    return
  if (
    !pref.reject &&
    /\b(?:swap|remove|instead|replace|hatao|add|reorder|cancel)\b/.test(q)
  )
    return
  if (
    !change &&
    !spiceRequest &&
    !pick &&
    !why &&
    !best &&
    (!m.items.length || /\b(?:cheapest|sabse sasta|fastest)\b/.test(q))
  )
    return
  const dish = pref.positive || (!change && spiceRequest ? m.topic : undefined)
  const anchor = m.items[0]
  const reuse = !dish && !!anchor && !m.swap && !change && !spiceRequest
  if (why && !reuse)
    return reply(
      say('Which dish should I explain?', 'Kaunsi dish ke baare mein bataun?'),
      { ask: true, spokenHi: 'किस डिश की बात कर रहे हैं?' },
    )
  if (change && anchor) {
    if (other || (pref.reject && previousPick && !dish))
      m.passed = [...new Set([...(m.passed || []), base(anchor)])]
    if (other && !previousPick && !pref.reject && m.topic && !dish)
      m.skip = [...new Set([...m.skip, m.topic])]
  }
  if (change || dish) m.topic = dish
  const cart = await call('view_cart')
  const quantity = reuse ? m.quantity || 1 : 1
  const limit = Math.min(
    s.profile.budget,
    s.cartLimit ?? Infinity,
    intent(q).cap ??
      (pref.positive && !change ? Infinity : (m.limit ?? Infinity)),
  )
  const max_price = Math.floor((limit - cart.total) / quantity)
  const prior = pref.positive && !change ? {} : m.limits || {}
  const veg =
    prior.veg || (/\bveg(?:etarian)?\b/.test(q) && !/(non |non-)veg/.test(q))
  const jain = prior.jain || q.includes('jain')
  const max_eta = Number(q.match(/(\d+)\s*min/)?.[1]) || prior.max_eta
  const heat = mild
    ? 'mild'
    : pref.hot
      ? 'hot'
      : pref.positive
        ? undefined
        : prior.heat
  m.limits = { veg, jain, max_eta, heat }
  const params = {
    max_price,
    all_matches: true,
    query: dish,
    exclude: m.avoid,
    veg,
    jain,
    max_eta,
  }
  if (heat === 'mild') params.max_spice = 2
  if (heat === 'hot') params.min_spice = 4
  const eligible =
    max_price > 0 ? (await call('search_restaurants', params)).items : []
  const pool = new Set((m.pool || m.items).map((d) => d.id))
  const rows = eligible.filter(
    (d) =>
      (!reuse || pool.has(d.id)) &&
      (!other ||
        !anchor ||
        d.name.split(' (')[0] !== anchor.name.split(' (')[0]) &&
      (!cheaper || !anchor || d.price < anchor.price) &&
      (!faster || !anchor || d.eta < anchor.eta) &&
      (!/less spicy|milder|kam (?:spicy|teekha|tikha)/.test(q) ||
        !anchor ||
        d.spice_level < anchor.spice_level),
  )
  const { ranked, memory, period } = recommend(s, rows)
  if (!dish && !why && !best && !cheaper && !faster && !reuse) {
    const main = ranked.filter(
      (d) =>
        !/dessert|beverage/i.test(d.cuisine) &&
        !/(lassi|juice|ice cream|gulab jamun|rasmalai|brownie|custard|chikki)/i.test(
          d.name,
        ),
    )
    if (main.length) ranked.splice(0, ranked.length, ...main)
    if (change && anchor)
      ranked.sort(
        (a, b) =>
          Number(a.cuisine === anchor.cuisine) -
          Number(b.cuisine === anchor.cuisine),
      )
  }
  let ordered = diverse(ranked)
  if (cheaper) ordered.sort((a, b) => a.price - b.price)
  if (faster) ordered.sort((a, b) => a.eta - b.eta)
  if (why && anchor)
    ordered.sort(
      (a, b) => Number(b.id === anchor.id) - Number(a.id === anchor.id),
    )
  if (!ordered.length || (why && ordered[0]?.id !== anchor?.id)) {
    Object.assign(m, {
      items: [],
      pool: [],
      pick: null,
      swap: undefined,
      limit,
    })
    if (!why && !reuse && !cheaper && !faster && !other && dish)
      return await offer({
        s,
        m,
        call,
        say,
        reply,
        filters: params,
        quantity,
        limit,
        left: limit - cart.total,
        term: dish,
      })
    const en = 'No match with those limits. Should we try another dish?'
    return reply(
      say(en, 'In limits mein match nahi mila. Doosri dish dekhein?'),
      {
        spokenHi: 'इन शर्तों में कोई विकल्प नहीं मिला। कोई और डिश देखें?',
        spokenEn: en,
        ask: true,
      },
    )
  }
  const d = ordered[0]
  const [en, h, dev] =
    cheaper && anchor
      ? [
          'That saves you ' + (anchor.price - d.price) + ' rupees per portion.',
          'Har plate par ₹' + (anchor.price - d.price) + ' bachenge.',
          'हर प्लेट पर ' + (anchor.price - d.price) + ' रुपये बचेंगे।',
        ]
      : faster && anchor
        ? [
            'That’s ' + (anchor.eta - d.eta) + ' minutes faster.',
            anchor.eta - d.eta + ' min jaldi milega.',
            anchor.eta - d.eta + ' मिनट पहले मिल जाएगा।',
          ]
        : memory.cuisine === d.cuisine
          ? [
              'You often order ' + d.cuisine + '.',
              'Tum aksar ' + d.cuisine + ' order karte ho.',
              'आप अक्सर इस तरह का खाना मँगाते हैं।',
            ]
          : memory.spice === d.spice_level
            ? [
                'It matches your usual spice level.',
                'Iska spice level tumhari pasand ka hai.',
                'इसका तीखापन आपकी पसंद से मिलता है।',
              ]
            : d.why.some((w) => w === period + ' pick')
              ? [
                  'It suits this time of day.',
                  'Abhi ke time ke liye achha hai.',
                  'अभी के समय के लिए अच्छा विकल्प है।',
                ]
              : [
                  'It fits your budget.',
                  'Ye budget mein fit hai.',
                  'यह आपके बजट में है।',
                ]
  const ack = pref.reject
    ? say(
        'I’ll skip ' + m.skip.join(', ') + '. ',
        'Theek hai, ' + m.skip.join(', ') + ' chhod dete hain. ',
      )
    : ''
  const spice = heat
    ? say(' Spice level ', ' Teekhapan ') + d.spice_level + '/5.'
    : ''
  const intro = why ? '' : say('My pick is ', 'Meri choice hai ')
  const message =
    ack +
    intro +
    format(d) +
    '.' +
    spice +
    ' ' +
    say(en, h) +
    say(' Add it?', ' Add karun?')
  Object.assign(m, {
    items: ordered.slice(0, 7),
    pool: ordered,
    quantity,
    limit,
    pick: d.id,
    swap: undefined,
  })
  return reply(message, {
    items: m.items,
    recommended: true,
    quantity,
    spokenHi:
      (pref.reject ? 'ठीक है, उसे छोड़ देते हैं। ' : '') +
      (heat ? 'तीखापन पाँच में से ' + d.spice_level + ' है। ' : '') +
      d.name +
      ' की कीमत ' +
      d.price +
      ' रुपये है। रेटिंग ' +
      d.rating +
      ' है और करीब ' +
      d.eta +
      ' मिनट लगेंगे। ' +
      dev +
      ' कार्ट में जोड़ूँ?',
    spokenEn:
      (pref.reject ? 'Let’s skip that. ' : '') +
      'I’d pick ' +
      d.name +
      ' at ' +
      d.price +
      ' rupees. It’s rated ' +
      d.rating +
      ' and takes about ' +
      d.eta +
      ' minutes. ' +
      spice +
      ' ' +
      en +
      ' Add it?',
  })
}
