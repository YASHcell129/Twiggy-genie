import { z } from 'zod'
async function emit(db, uid, oid, due, kind, title, message) {
  await db
    .prepare(
      'INSERT INTO twiggy.notices(uid,oid,due,kind,title,message) VALUES($1,$2,$3,$4,$5,$6)',
    )
    .run(uid, oid, due, kind, title, message)
}
async function participants(db, host, order) {
  return new Set([
    host,
    ...(
      await db
        .prepare(
          'SELECT debtor FROM twiggy.shares WHERE order_id=$1 AND creditor=$2',
        )
        .all(order, host)
    ).map((x) => x.debtor),
  ])
}
// All times follow the same simulator clock as commerce.status. Packing is a
// milestone inside PREPARING so external MCP clients retain the original contract.
export async function scheduleOrder(db, host, o) {
  const restaurants = [...new Set(o.items.map((d) => d.restaurant))].join(' + ')
  const rider = o.rider || 'Your rider'
  const stages = [
    [0, 'placed', 'Order placed', restaurants + ' · Your order is in.'],
    [
      15,
      'accepted',
      'Kitchen confirmed',
      'Your order was accepted. ' + rider + ' is your delivery partner.',
    ],
    [30, 'preparing', 'Cooking now', 'The kitchen is preparing your meal.'],
    [
      40,
      'packed',
      'Packed and ready',
      'Your meal is packed and ready for pickup.',
    ],
    [
      45,
      'riding',
      'Out for delivery',
      rider + ' is on the way with your food.',
    ],
    [
      60,
      'delivered',
      'Your meal is here!',
      rider + ' has delivered your order. Enjoy every bite!',
    ],
  ]
  for (const uid of await participants(db, host, o.order_id)) {
    for (const [seconds, kind, title, message] of stages)
      await emit(
        db,
        uid,
        o.order_id,
        o.time + seconds * 1000,
        kind,
        title,
        message,
      )
  }
}
export async function cancelNotices(db, host, oid) {
  const now = Date.now()
  await db
    .prepare('DELETE FROM twiggy.notices WHERE oid=$1 AND due>$2')
    .run(oid, now)
  for (const uid of await participants(db, host, oid))
    await emit(
      db,
      uid,
      oid,
      now,
      'cancelled',
      'Order cancelled',
      'Delivery stopped. Any confirmed shares are listed as refunds in Balances.',
    )
}
export async function settlement(db, state, row, d, action) {
  const from = (await state(row.debtor)).profile.name || 'Your group member',
    to = (await state(row.creditor)).profile.name || 'Your group member'
  const { amount, at } = d.events[0]
  const sum = '₹' + amount.toLocaleString('en-IN')
  const left = d.total - d.paid
  const end = left
    ? ' ₹' + left + ' still outstanding.'
    : ' This share is settled.'
  const [title, payer, recipient] = {
    report: [
      'Awaiting confirmation',
      'You reported paying ' +
        sum +
        ' to ' +
        to +
        '. Waiting for confirmation.',
      from + ' reported paying you ' + sum + '. Check receipt in Balances.',
    ],
    accept: [
      left ? 'Partial payment confirmed' : 'Settled up',
      'You paid ' + to + ' ' + sum + '.' + end,
      'You received ' + sum + ' from ' + from + '.' + end,
    ],
    reject: [
      'Payment not confirmed',
      to + ' marked ' + sum + ' as not received. Your balance is unchanged.',
      'You marked ' + from + '’s ' + sum + ' payment as not received.',
    ],
    withdraw: [
      'Payment report withdrawn',
      'You withdrew the ' + sum + ' report for ' + to + '.',
      from + ' withdrew the ' + sum + ' payment report.',
    ],
  }[action]
  for (const [uid, msg] of [
    [row.debtor, payer],
    [row.creditor, recipient],
  ])
    await emit(db, uid, row.order_id, at, 'payment', title, msg)
}
export function installNotifications(app, db) {
  async function feed(uid) {
    const now = Date.now()
    const items = await db
      .prepare(
        'SELECT id,substr(oid,1,8) AS ref,due,kind,title,message,seen FROM twiggy.notices WHERE uid=$1 AND due<=$2 ORDER BY due DESC,id DESC LIMIT 100',
      )
      .all(uid, now)
    const unread = (
      await db
        .prepare(
          'SELECT count(*)::int AS n FROM twiggy.notices WHERE uid=$1 AND seen=0 AND due<=$2',
        )
        .get(uid, now)
    ).n
    return {
      items: items.map((i) => ({ ...i, due: Number(i.due) })),
      unread,
      now,
    }
  }
  app.get('/notifications', async (req, res) => res.json(await feed(req.uid)))
  app.post('/notifications/read', async (req, res) => {
    const { id, through } = z
      .union([
        z.object({ id: z.number().int().positive() }).strict(),
        z.object({ through: z.number().int().positive() }).strict(),
      ])
      .parse(req.body)
    if (id)
      await db
        .prepare(
          'UPDATE twiggy.notices SET seen=1 WHERE uid=$1 AND id=$2 AND due<=$3',
        )
        .run(req.uid, id, Date.now())
    else
      await db
        .prepare('UPDATE twiggy.notices SET seen=1 WHERE uid=$1 AND due<=$2')
        .run(req.uid, Math.min(through, Date.now()))
    res.json(await feed(req.uid))
  })
}
