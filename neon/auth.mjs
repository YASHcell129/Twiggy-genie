import { gmailSender } from './gmail.mjs'
import {
  randomInt,
  randomUUID,
  createHash,
  randomBytes,
  createHmac,
  timingSafeEqual,
} from 'node:crypto'
import nodemailer from 'nodemailer'
import { z } from 'zod'
import { db, state, save, run, cities, allergies } from './commerce.mjs'
const env = process.env,
  prod = env.NODE_ENV === 'production'
export const local = !prod && env.OTP_MODE === 'terminal'
const sendGmail = !local && env.OTP_PROVIDER === 'gmail' ? gmailSender(env) : null
if (sendGmail) console.log('OTP provider: Gmail API')
const pepper = randomBytes(32),
  pending = new Map(),
  limits = new Map()
const hash = (s) => createHash('sha256').update(s).digest('hex')
const mac = (id, code) =>
  createHmac('sha256', pepper)
    .update(id + code)
    .digest()
const cookie = { httpOnly: true, sameSite: 'strict', secure: prod, path: '/' }
const emailSchema = z.string().trim().toLowerCase().max(254).email()
const prefs = z.object({
  name: z.string().trim().min(2).max(60),
  phone: z.string().regex(/^[6-9]\d{9}$/),
  city: z.enum(cities),
  diet: z.enum(['veg', 'eggetarian', 'jain', 'nonveg']),
  address: z.string().trim().min(3).max(180),
  budget: z.number().int().min(1).max(100000),
  allergens: z.array(z.enum(allergies)).max(12),
})
async function lookup(email) {
  const rows = await db
    .prepare('SELECT id FROM twiggy.users WHERE lower(email)=$1')
    .all(email)
  if (rows.length > 1)
    throw Error('Multiple accounts match this email. Contact support.')
  return rows[0]
}
async function grant(uid) {
  const token = randomUUID()
  await db
    .prepare('DELETE FROM twiggy.sessions WHERE expires<=$1')
    .run(Date.now())
  await db
    .prepare('INSERT INTO twiggy.sessions VALUES($1,$2,$3)')
    .run(hash(token), uid, Date.now() + 86400000)
  return token
}
async function create(email, profile) {
  const id = randomUUID()
  await db
    .prepare(
      'INSERT INTO twiggy.users(id,email,password,state) VALUES($1,$2,$3,$4)',
    )
    .run(
      id,
      email,
      'OTP_ONLY',
      JSON.stringify({ profile, orders: [], cart: {} }),
    )
  return id
}
function limit(key, n, period) {
  const now = Date.now()
  const a = (limits.get(key) || []).filter((t) => t > now - period)
  if (a.length >= n)
    throw Error('Too many requests. Please wait before trying again.')
  limits.set(key, [...a, now])
}
setInterval(() => {
  for (const [id, p] of pending) if (p.exp < Date.now()) pending.delete(id)
  for (const [key, a] of limits)
    if (a.at(-1) < Date.now() - 3600000) limits.delete(key)
}, 60000).unref()
const session = db.prepare(
  'SELECT uid FROM twiggy.sessions WHERE token=$1 AND expires>$2',
)
export const sessionUser = async (token) =>
  (await session.get(hash(token || ''), Date.now()))?.uid
export function install(app, profile) {
  app.post('/auth/request', async (req, res) => {
    const email = emailSchema.parse(req.body.email)
    const register = req.body.register === true
    const details = register ? prefs.parse(req.body) : null
    limit('ip' + req.ip, 30, 600000)
    const existing = await lookup(email)
    if (!register && !existing)
      return res
        .status(404)
        .json({
          error:
            'Email not registered. Create your account first. No code was sent.',
        })
    if (register && existing)
      return res
        .status(409)
        .json({ error: 'Account already exists. Sign in with your email.' })
    limit('mail' + email, 5, 3600000)
    limit('cool' + email, 1, 60000)
    const id = randomUUID(),
      code = String(randomInt(100000, 1000000))
    if (sendGmail) {
      try {
        await sendGmail(email, code)
      } catch (e) {
        console.error('Gmail OTP failed', /^(gmail_\d{3}(_[a-zA-Z]+)?|oauth_\d{3}|invalid_(client|grant|scope))$/.test(e.message) ? e.message : 'network or configuration')
        throw Error('Email could not be confirmed. Wait a minute and request a new code.')
      }
    } else if (!local && env.BREVO_API_KEY) {
      try {
        const response = await fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          redirect: 'error',
          signal: AbortSignal.timeout(12000),
          headers: {
            'api-key': env.BREVO_API_KEY,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            sender: {
              name: 'Twiggy Genie',
              email: emailSchema.parse(env.BREVO_SENDER),
            },
            to: [{ email }],
            subject: 'Your Twiggy Genie sign-in code',
            textContent:
              'Your verification code is ' +
              code +
              '. It expires in 5 minutes. Never share this code.',
          }),
        })
        if (!response.ok) throw Error('Mail rejected')
      } catch {
        limits.delete('cool' + email)
        throw Error(
          'Could not send email. Check your verified Brevo sender and API key.',
        )
      }
    } else if (local) console.log('[LOCAL TEST] ' + email + ' ' + code)
    else {
      if (!env.SMTP_USER || !env.SMTP_PASS)
        throw Error('Email delivery is not configured. Check SMTP settings.')
      const port = Number(env.SMTP_PORT || 465)
      try {
        const mail = nodemailer.createTransport({
          host: env.SMTP_HOST || 'smtp.gmail.com',
          port,
          secure: port === 465 || env.SMTP_SECURE === 'true',
          requireTLS: true,
          connectionTimeout: 10000,
          socketTimeout: 15000,
          auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
        })
        await mail.sendMail({
          from: env.SMTP_USER,
          to: email,
          subject: 'Your Twiggy Genie code',
          text:
            'Your verification code is ' +
            code +
            '. It expires in 5 minutes. Never share this code.',
        })
      } catch {
        limits.delete('cool' + email)
        throw Error(
          'Could not send email. Check SMTP credentials or try again.',
        )
      }
    }
    for (const [k, p] of pending) if (p.email === email) pending.delete(k)
    pending.set(id, {
      email,
      details,
      mac: mac(id, code),
      exp: Date.now() + 300000,
      tries: 5,
    })
    res.json({ id, local })
  })
  app.post('/auth/verify', async (req, res) => {
    const { id, code } = req.body,
      p = pending.get(id)
    if (!p || p.exp <= Date.now())
      throw Error('Code expired or already used. Request a fresh code.')
    if (--p.tries === 0) pending.delete(id)
    if (typeof code !== 'string' || !timingSafeEqual(p.mac, mac(id, code)))
      throw Error('Incorrect code. Attempts left: ' + p.tries)
    pending.delete(id)
    let uid = (await lookup(p.email))?.id
    if (uid && p.details)
      return res
        .status(409)
        .json({ error: 'Account already exists. Sign in with your email.' })
    if (!uid && !p.details)
      return res.status(409).json({ error: 'Create your account first.' })
    if (!uid) uid = await create(p.email, p.details)
    res
      .cookie('twiggy', await grant(uid), { ...cookie, maxAge: 86400000 })
      .json({ ok: true })
  })
  app.post('/api/eval/token', async (req, res) => {
    const p = profile.parse(req.body)
    p.allergens = p.allergens.map((a) =>
      a.toLowerCase().trim().replaceAll(' ', '_').replace(/s$/, ''),
    )
    if (p.allergens.some((a) => !allergies.includes(a)))
      throw Error('Unsupported allergy')
    res.json({ token: await grant(await create(randomUUID(), p)) })
  })
  app.use(async (req, res, next) => {
    const bearer = req.headers.authorization?.match(/^Bearer (.+)$/i)?.[1]
    req.token =
      bearer ||
      (req.path !== '/mcp' &&
        req.headers.cookie?.match(/(?:^|; *)twiggy=([^;]+)/)?.[1])
    req.uid = await sessionUser(req.token)
    if (!req.uid)
      return res.status(401).json({ error: 'Please sign in again.' })
    next()
  })
  app.post('/auth/logout', async (req, res) => {
    await db
      .prepare('DELETE FROM twiggy.sessions WHERE token=$1')
      .run(hash(req.token))
    res.clearCookie('twiggy', cookie).json({ ok: true })
  })
  app.post('/profile', async (req, res) => {
    const s = await state(req.uid),
      p = prefs.parse(req.body),
      old = s.profile
    const basket = await run(req.uid, 'view_cart', {})
    if (basket.total > p.budget)
      throw Error('Reduce the cart total before lowering your budget.')
    if (
      basket.total &&
      (p.city !== old.city ||
        p.diet !== old.diet ||
        p.allergens.slice().sort().join() !==
          old.allergens.slice().sort().join())
    )
      throw Error('Empty your cart before changing city, diet or allergies.')
    if (req.body.changeCartLimit === true && basket.total)
      s.cartLimit = p.budget
    s.profile = p
    s.preview = null
    await save(req.uid, s)
    res.json({ ok: true })
  })
}
