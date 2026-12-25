import {splitCharge} from '../offers.mjs'
import { transaction } from './db.mjs'
import { settlement } from './notifications.mjs'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
export async function stageGroup(db, host, g) {
  const parts = g.members.slice(1).filter((m) => m.items.length)
  if (!parts.length) return null
  const key = randomUUID()
  await db
    .prepare('INSERT INTO twiggy.shared_carts VALUES($1,$2,$3)')
    .run(host, key, JSON.stringify(parts))
  return key
}
async function insert(db, order, from, to, total, items, refund = false) {
  const body = {
    total,
    items,
    refund,
    at: Date.now(),
    paid: 0,
    pending: 0,
    revision: 0,
    events: [],
  }
  await db
    .prepare(
      'INSERT INTO twiggy.shares(id,order_id,debtor,creditor,body) VALUES($1,$2,$3,$4,$5)',
    )
    .run(randomUUID(), order, from, to, JSON.stringify(body))
}
export async function book(db, host, key, order) {
  if (!key) return
  const row = await db
    .prepare(
      'SELECT shares FROM twiggy.shared_carts WHERE host=$1 AND cart_id=$2',
    )
    .get(host, key)
  if (!row) throw Error('Group basket unavailable')
  const charge=splitCharge(order)
  const left=new Map(order.items.map((i) => [i.id, i.quantity]))
  for (const m of JSON.parse(row.shares)) {
    let total = 0
    for (const d of m.items) {
      if (
        !left.get(d.id) ||
        order.items.find((i) => i.id === d.id).price !== d.price
      )
        throw Error('Group basket changed')
      left.set(d.id, left.get(d.id) - 1)
      total += d.price
    }
    if (total) await insert(db, order.order_id, m.uid,host,charge(total),m.items)
  }
  await db.prepare('DELETE FROM twiggy.shared_carts WHERE host=$1').run(host)
}
async function update(db, id, d, action, amount) {
  d.events.unshift({ action, amount, at: Date.now() })
  d.revision++
  await db
    .prepare('UPDATE twiggy.shares SET body=$1 WHERE id=$2')
    .run(JSON.stringify(d), id)
}
export async function voidOrder(db, order) {
  for (const row of await db
    .prepare('SELECT * FROM twiggy.shares WHERE order_id=$1 FOR UPDATE')
    .all(order)) {
    const d = JSON.parse(row.body)
    if (d.cancelled || d.refund) continue
    d.cancelled = true
    if (d.paid)
      await insert(db, order, row.creditor, row.debtor, d.paid, [], true)
    d.pending = 0
    await update(db, row.id, d, 'Order cancelled', d.total)
  }
}
const request = z.object({
  id: z.string().uuid(),
  revision: z.number().int(),
  action: z.enum(['report', 'withdraw', 'accept', 'reject']),
  amount: z.number().int().positive().optional(),
})
export function installLedger(app, db, state, save) {
  async function list(uid) {
    const people = new Map()
    let owe = 0,
      due = 0
    for (const row of await db
      .prepare(
        'SELECT * FROM twiggy.shares WHERE debtor=$1 OR creditor=$2 ORDER BY rowid DESC',
      )
      .all(uid, uid)) {
      const outgoing = uid === row.debtor,
        other = outgoing ? row.creditor : row.debtor
      if (!people.has(other))
        people.set(other, {
          name: (await state(other)).profile.name || 'Table member',
          owe: 0,
          due: 0,
          entries: [],
        })
      const p = people.get(other),
        d = JSON.parse(row.body)
      const remaining = d.cancelled ? 0 : d.total - d.paid
      if (outgoing) {
        p.owe += remaining
        owe += remaining
      } else {
        p.due += remaining
        due += remaining
      }
      p.entries.push({
        ...d,
        id: row.id,
        order: row.order_id.slice(0, 8),
        remaining,
        outgoing,
      })
    }
    return {
      owe,
      due,
      people: [...people.values()].sort(
        (a, b) => b.owe + b.due - a.owe - a.due,
      ),
    }
  }
  app.get('/balances', async (req, res) => res.json(await list(req.uid)))
  app.post('/balances', async (req, res) => {
    const uid = req.uid,
      { id, revision, action, amount } = request.parse(req.body)
    await transaction(async () => {
      const row = await db
        .prepare(
          'SELECT * FROM twiggy.shares WHERE id=$1 AND (debtor=$2 OR creditor=$3) FOR UPDATE',
        )
        .get(id, uid, uid)
      if (
        !row ||
        (action === 'report' || action === 'withdraw') !== (row.debtor === uid)
      )
        throw Error('Action unavailable')
      const d = JSON.parse(row.body)
      if (d.cancelled || revision !== d.revision || d.paid >= d.total)
        throw Error('Balance changed. Check your latest balance.')
      if (action === 'report') {
        if (d.pending || !amount || amount > d.total - d.paid)
          throw Error('Check payment amount')
        d.pending = amount
        await update(db, id, d, 'Payment reported', amount)
      } else {
        const value = d.pending
        if (!value) throw Error('No pending payment')
        if (action === 'accept') d.paid += value
        d.pending = 0
        await update(
          db,
          id,
          d,
          {
            accept: 'Receipt confirmed',
            reject: 'Payment declined',
            withdraw: 'Report withdrawn',
          }[action],
          value,
        )
      }
      await settlement(db, state, row, d, action)
    })
    res.json(await list(uid))
  })
  app.post('/discard-group', async (req, res) => {
    await transaction(async () => {
      const s = await state(req.uid)
      if (!s.groupCart || s.groupCart !== req.body.id)
        throw Error('Cart changed. Refresh first.')
      await db
        .prepare('DELETE FROM twiggy.shared_carts WHERE host=$1')
        .run(req.uid)
      delete s.groupCart
      delete s.cartLimit
      s.cart = {}
      s.preview = null
      await save(req.uid, s)
    })
    res.json({ ok: true })
  })
}
