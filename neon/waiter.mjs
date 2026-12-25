import { names, allergies } from './commerce.mjs'
const categories =
  'biryani paneer chicken mutton pizza burger dosa noodles pasta rice roll paratha chaat idli samosa chole thali salad dessert chinese kulfi lassi manchurian dal egg fish prawn'.split(
    ' ',
  )
const menu = [
  ...new Set([...names, ...categories, 'south indian', 'north indian']),
].sort((a, b) => b.length - a.length)
const food = new RegExp(
  '\\b(?:' +
    menu.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') +
    ')\\b',
  'g',
)
const before =
  /\b(?:except|apart from|anything but|other than|instead of|besides|skip|avoid|without|no|not|never|not feeling|anything except|leave out|not in the mood for|tired of|bored of|don'?t (?:want|like|suggest|recommend|feel like|show|give|need|add)|not (?:want|like|suggest|recommend|show|give|add)|bina)(?: (?:me|any|more|the|to eat|some|a|veg|non veg|of))*$/
const after =
  /^(?:(?:ke|ko|se|ki|ka|toh?|bhi|ab|bilkul|mujhe|abhi|aaj|wala|wali|khana|khani|pasand|phir se|aaj|aur|dobara|suggest|add) )*(?:alawa|chhod\w*|nahi|mat|avoid|bina|bore|ki jagah|ke siva\w*)\b/
export const base = (d) => d.name.split(' (')[0].toLowerCase()
export function allowed(m, d) {
  return (
    !m.skip?.some((x) =>
      [base(d), d.cuisine.toLowerCase()].some((v) =>
        (' ' + v + ' ').includes(' ' + x + ' '),
      ),
    ) && !m.passed?.includes(base(d))
  )
}
export function preferences(q, m) {
  const line = q
    .replace(/\b(?:khaana|khaani)\b/g, 'khani')
    .replace(/\b(?:biryaani|biriyani)\b/g, 'biryani')
    .replace(
      /\b(?:khane ka mann nahi|khane ka man nahi|ka mann nahi|ka man nahi|ka mood nahi|se bore ho gaya)\b/g,
      'nahi',
    )
    .replace(/’/g, "'")
    .replace(/\b(?:nhi|nai|nahin|ni)\b/g, 'nahi')
    .replace(/\b(?:alava|alawa|alaava|ilawa|ilava)\b/g, 'alawa')
    .replace(/\b(?:chod|chhor|chodh|chhod|chorr)(?:kar|ke)?\b/g, 'chhod')
    .replace(/\bpasnd\b/g, 'pasand')
    .replace(/\s+/g, ' ')
  const hits = [...line.matchAll(food)]
  const skip = new Set(m.skip)
  let reject = false,
    positive,
    prevEnd = 0,
    previousNegative = false
  for (const hit of hits) {
    const dish = hit[0],
      left = line.slice(0, hit.index).trim(),
      right = line.slice(hit.index + dish.length).trim()
    const join = line.slice(prevEnd, hit.index).trim()
    // A rejection can precede the dish in English or follow it in Hindi.
    const negative =
      before.test(left) ||
      after.test(right) ||
      (previousNegative &&
        /^(?:or|and|ya|aur|nor)$/.test(join) &&
        !/^chahiye/.test(right))
    if (negative) {
      skip.add(dish)
      reject = true
    } else {
      positive ??= dish
      m.passed = m.passed?.filter((x) => !x.includes(dish))
      if (
        /^(?:ab |now |actually |please |show me |mujhe |i want )/.test(line) &&
        /\b(?:dikhao|chahiye|show|actually|now|ab|i want)\b/.test(line)
      ) {
        for (const x of skip)
          if ((' ' + dish + ' ').includes(' ' + x + ' ')) skip.delete(x)
      }
    }
    previousNegative = negative
    prevEnd = hit.index + dish.length
  }
  m.skip = [...skip]
  const mild =
    /\b(?:not (?:too )?|no |less |kam |bina )(?:spicy|teekha|tikha)\b|\b(?:spicy|teekha|tikha) (?:bilkul )?(?:nahi|mat|kam)\b|\b(?:mild|milder)\b/.test(
      line,
    )
  const hot =
    !mild &&
    /\b(?:spicy|teekha|tikha|chatpata|chatapata|chatpati|extra hot|hot and spicy)\b/.test(
      line,
    )
  const next =
    /\b(?:kuch aur|koi aur|kuch alag|(?:koi|koee) (?:doosr[ai]|#2)|something else|anything else|another suggestion|different dish|not this|ye nahi|ye wala nahi|ye pasand nahi|aur kuch|next suggestion|try another|different cuisine)\b/.test(
      line,
    )
  const avoid = allergies.filter(
    (a) =>
      line.includes(a.replace('_', ' ')) &&
      /free|no |without|allerg|bina|nahi/.test(line),
  )
  m.avoid = [...new Set([...(m.avoid || []), ...avoid])]
  return { reject, positive, mild, hot, next }
}
