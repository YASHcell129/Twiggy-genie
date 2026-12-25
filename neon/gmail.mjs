import { z } from 'zod'
import MailComposer from 'nodemailer/lib/mail-composer/index.js'

const address = z.string().trim().email().max(254)
export const scope = 'https://www.googleapis.com/auth/gmail.send'
export async function exchange(fields) {
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(12000),
    body: new URLSearchParams(fields)
  })
  const data = await r.json()
  if (!r.ok || !data.access_token) {
    const reason = ['invalid_grant', 'invalid_client', 'invalid_scope'].includes(data.error)
      ? data.error : 'oauth_' + r.status
    throw Error(reason)
  }
  return data
}

export function gmailSender(env) {
  const from = address.parse(env.GMAIL_SENDER)
  const credentials = {
    grant_type: 'refresh_token',
    client_id: env.GMAIL_CLIENT_ID,
    client_secret: env.GMAIL_CLIENT_SECRET,
    refresh_token: env.GMAIL_REFRESH_TOKEN
  }
  if (!Object.values(credentials).every(Boolean)) throw Error('Missing Gmail OAuth settings')
  let cached, refreshing
  async function access() {
    if (cached?.until > Date.now()) return cached.token
    refreshing ??= exchange(credentials).then(d => {
      cached = { token: d.access_token, until: Date.now() + (Number(d.expires_in || 3600)-90)*1000 }
      return cached.token
    }).finally(() => { refreshing = undefined })
    return refreshing
  }
  return async function send(email, code) {
    if (!/^\d{6}$/.test(code)) throw Error('Invalid OTP format')
    const message = await new MailComposer({
      from: { name: 'Twiggy Genie', address: from },
      to: address.parse(email),
      subject: 'Your Twiggy Genie sign-in code',
      text: 'Your Twiggy Genie verification code is ' + code +
        '. It expires in 5 minutes. Never share this code. If you did not request it, ignore this email.'
    }).compile().build()
    const body = JSON.stringify({ raw: message.toString('base64url') })
    // Retry only an explicit authentication rejection, never an ambiguous send.
    for (let attempt=0; attempt<2; attempt++) {
      const token = await access()
      const r = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST', body, redirect: 'error', signal: AbortSignal.timeout(12000),
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }
      })
      const data = await r.json().catch(() => ({}))
      if (r.ok && data.id) return
      if (r.status===401 && !attempt) {
        if (token===cached?.token) cached=undefined
        continue
      }
      const reason = data.error?.errors?.[0]?.reason
      throw Error('gmail_' + r.status + (['accessNotConfigured','insufficientPermissions','rateLimitExceeded','dailyLimitExceeded','userRateLimitExceeded'].includes(reason) ? '_' + reason : ''))
    }
  }
}
