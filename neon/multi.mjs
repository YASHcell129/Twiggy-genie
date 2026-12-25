import { names } from './commerce.mjs'
import { intent, normalize, pronounce } from '../speech.mjs'
import { base } from './waiter.mjs'

const categories = new Set([
  'dosa',
  'thali',
  'biryani',
  'salad',
  'noodles',
  'paneer',
  'paratha',
  'idli',
  'roll',
  'rice',
  'samosa',
  'burger',
  'pizza',
  'pasta',
  'manchurian',
  'chaat',
])
const action = /\b(?:add|daal|daalo|jodo|jod|lagao|include|put)\b/
const cancel =
  /^(?:cancel list|discard list|list hatao|rehne do|rahne do|nahi|no|cancel)$/
const rest =
  /^(?:(?:baaki|baki|remaining|rest|available)(?: sab| items| dishes)? (?:ko )?add(?: karo)?|add (?:the )?(?:rest|remaining|available)(?: ones| items| dishes)?|jo mil[ae] (?:hain? )?(?:wo )?add karo)$/
const amount =
  /\b(?:under|below|within|budget|₹)\s*₹?\s*\d+|₹\s*\d+|\d+\s*(?:ke andar|se kam|rupees|rupaye|tak)\b/g
const filler =
  /\b(?:please|plz|mujhe|mera|mere|my|genie|bhai|can you|could you|i want|for me|to|in|the|cart|mein|me|mai|main|into|ko|ye|yeh|sab|sabhi|inko|these|items|dishes|add|daal|daalo|jodo|jod|lagao|include|put|kar|karo|dena|dijiye|kijiye|plates?|portions?|servings?|of|pcs|pieces?)\b/g
function parsePart(part) {
  const n = part.match(/^([0-9]+)\s+|\s+([0-9]+)$/)
  const qty = n ? Number(n[1] || n[2]) : 1
  let name = part.replace(n?.[0] || '', '').trim()
  if (
    name.endsWith('s') &&
    (names.includes(name.slice(0, -1)) || categories.has(name.slice(0, -1)))
  )
    name = name.slice(0, -1)
  return { name, qty }
}
export function parseList(raw) {
  const q = normalize(raw.replace(/,(?!\d{3}\b)|;/g, ' and ')).replace(
    /\s+/g,
    ' ',
  )
  if (!action.test(q)) return
  const body = q
    .replace(amount, ' ')
    .replace(
      /\b(?:for )?\d+ (?:people|persons?|logon?|logo|log|members)(?: ke liye)?\b/g,
      ' ',
    )
  const chunks = body
    .replace(filler, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(/\s*(?:\band\b|\baur\b|\bplus\b|[&+])\s*/)
    .flatMap((part) => part.split(/\s+(?=\d+ [a-z])/))
    .filter(Boolean)
  if (chunks.length < 2) return
  if (
    intent(q).negative ||
    /\b(?:nhi|nahin|skip|hatao|remove|replace|swap|instead|or|ya|alawa|alava|minus|except|cancel|if|agar|avoid|sirf|only|bina|chhod\w*|exclude|delete|don't|never|allerg\w*)\b|\d\.\d|#|[−-]\s*\d/i.test(
      raw + ' ' + q,
    ) ||
    [...q.matchAll(amount)].length > 1
  )
    return { unclear: true }
  const lines = chunks.map(parsePart)
  if (
    lines.length > 20 ||
    lines.some(
      (l) => !l.name || /\d/.test(l.name) || l.qty < 1 || l.qty > 100,
    ) ||
    lines.reduce((n, l) => n + l.qty, 0) > 100
  )
    return { unclear: true }
  return { lines, cap: intent(q).cap }
}
const describe = (lines) => lines.map((l) => l.qty + ' × ' + l.name).join(', ')
export async function multi({ original, m, s, call, reply, say }) {
  const q = normalize(original)
  const pending = m.pendingList
  delete m.pendingList
  if (pending && cancel.test(q))
    return reply(
      say(
        'List discarded. Your cart is unchanged.',
        'List hata di. Cart wahi hai.',
      ),
      { ask: true },
    )
  let order = parseList(original)
  if (rest.test(q)) {
    if (!pending || pending.until < Date.now() || !pending.lines.length)
      return reply(
        say(
          'Please repeat the items to add.',
          'Kaun si dishes add karni hain, phir se batao.',
        ),
        { ask: true },
      )
    order = pending
  }
  if (!order) return
  Object.assign(m, {
    items: [],
    pool: null,
    pick: null,
    quantity: 1,
    topic: undefined,
    limits: null,
    limit: undefined,
    swap: undefined,
  })
  if (order.unclear)
    return reply(
      say(
        'Nothing added. Please list each quantity and dish, like add two dosas and one veg thali.',
        'Kuch add nahi kiya. Aise bolo, do dosa aur ek veg thali add karo.',
      ),
      { ask: true },
    )
  const cart = await call('view_cart')
  const limit = Math.min(
    s.profile.budget,
    s.cartLimit ?? Infinity,
    order.cap ?? Infinity,
  )
  const found = [],
    missing = []
  // Read the eligible menu once. Never mutate the cart while resolving names.
  const menu = (await call('search_restaurants', { all_matches: true })).items
  for (const line of order.lines) {
    const { name, qty } = line
    const exact = names.includes(name)
    const candidates = menu.filter((d) =>
      exact
        ? base(d) === name
        : categories.has(name) && base(d).split(' ').includes(name),
    )
    candidates.sort(
      (a, b) => a.price - b.price || b.rating - a.rating || a.eta - b.eta,
    )
    if (!candidates.length) missing.push(line)
    else found.push({ line, d: candidates[0], qty })
  }
  if (missing.length) {
    const unavailable = describe(missing),
      keep = describe(found.map((f) => f.line))
    if (found.length)
      m.pendingList = {
        lines: found.map((f) => f.line),
        cap: order.cap,
        until: Date.now() + 120000,
      }
    const message = say(
      'No eligible match for ' +
        unavailable +
        '. Nothing added.' +
        (keep
          ? ' Add ' + keep + '? Say “add the rest”.'
          : ' Please check the names or your filters.'),
      unavailable +
        ' ke liye match nahi mila. Abhi kuch add nahi hua.' +
        (keep
          ? ' ' + keep + ' chahiye toh “baaki add karo” bolo.'
          : ' Naam ya filters check karo.'),
    )
    return reply(message, {
      ask: true,
      missing,
      spokenEn: message,
      spokenHi:
        pronounce(describe(missing).replaceAll('×', ''), 'hi-IN') +
        ' नहीं मिला। अभी कुछ नहीं जोड़ा है। ' +
        (keep ? 'बाकी के लिए बोलिए, बाकी ऐड करो।' : 'नाम या फ़िल्टर जाँचिए।'),
    })
  }
  const total = found.reduce((sum, x) => sum + x.qty * x.d.price, cart.total)
  if (total > limit) {
    const message = say(
      'The lowest cart total is ₹' +
        total +
        ', ₹' +
        (total - limit) +
        ' over your limit. Nothing added.',
      'Sabse sasta total ₹' +
        total +
        ' hai, budget se ₹' +
        (total - limit) +
        ' zyada. Kuch add nahi kiya.',
    )
    return reply(message, {
      refused: true,
      spokenEn: message,
      spokenHi:
        'कुल ' +
        total +
        ' रुपये होंगे। बजट से ' +
        (total - limit) +
        ' रुपये ज़्यादा हैं। कुछ नहीं जोड़ा है।',
    })
  }
  const ids = found.flatMap((x) => Array(x.qty).fill(x.d.id))
  const result = await call('add_bundle', { ids, limit })
  const added = describe(found.map((x) => ({ name: x.d.name, qty: x.qty })))
  m.focus = null
  return reply(
    say('Added ', 'Cart mein add ho gaya • ') +
      added +
      ' · ' +
      say('Cart total', 'Total') +
      ' ₹' +
      result.total,
    {
      added: true,
      cart: result,
      spokenHi:
        ids.length +
        ' प्लेट कार्ट में जोड़ दी हैं। कुल ' +
        result.total +
        ' रुपये हुए। और कुछ चाहिए?',
      spokenEn:
        'Added ' +
        ids.length +
        ' portions. Your cart total is ' +
        result.total +
        ' rupees. Anything else?',
    },
  )
}
