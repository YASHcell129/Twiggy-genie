import { pool, transaction, query } from './db.mjs'
import { readFileSync, mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync, backup } from 'node:sqlite'
import assert from 'node:assert/strict'
const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8')
const tables = {
  users: 'id,email,password,state',
  parties: 'id,expires,body',
  shared_carts: 'host,cart_id,shares',
  shares: 'id,order_id,debtor,creditor,body',
  notices: 'id,uid,oid,due,kind,title,message,seen',
}
const mode = process.argv[2] || '--check'
async function main() {
  assert(['--check', '--import', '--empty'].includes(mode))
  const source = {}
  if (mode !== '--empty') {
    const file = process.env.DB_PATH || 'twiggy.db'
    const db = new DatabaseSync(file, { readOnly: true })
    const dir = join(homedir(), 'TwiggyPrivateBackups')
    mkdirSync(dir, { recursive: true, mode: 0o700 })
    const copy = join(dir, 'pre-neon-' + Date.now() + '.db')
    await backup(db, copy)
    db.close()
    const snapshot = new DatabaseSync(copy, { readOnly: true })
    assert.equal(
      snapshot.prepare('PRAGMA integrity_check').get().integrity_check,
      'ok',
    )
    console.log('Verified private SQLite backup:', copy)
    for (const [table, columns] of Object.entries(tables)) {
      const exists = snapshot
        .prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?")
        .get(table)
      if (!exists && table === 'users') throw Error('Missing users table')
      source[table] = exists
        ? snapshot
            .prepare('SELECT ' + columns + ' FROM ' + table + ' ORDER BY rowid')
            .all()
        : []
      if (!exists) console.log('Missing optional table:', table)
    }
    snapshot.close()
    for (const r of source.users) {
      r.password = 'OTP_ONLY'
      r.state = JSON.parse(r.state)
      delete r.state.preview
      assert(r.state.profile && Array.isArray(r.state.orders))
    }
    for (const r of source.notices) r.due = Number(r.due)
    for (const r of source.parties) r.expires = Number(r.expires)
    console.log(
      'Orders:',
      source.users.reduce((n, u) => n + u.state.orders.length, 0),
    )
  }
  const dry = Error('dry run')
  try {
    await transaction(async () => {
      await query('SELECT pg_advisory_xact_lock(52762110)')
      await query(schema)
      if ((await query('SELECT 1 FROM twiggy.migrations LIMIT 1')).rowCount)
        throw Error('Already initialized. No import performed.')
      for (const table of [...Object.keys(tables), 'sessions']) {
        if (
          (await query('SELECT 1 FROM twiggy.' + table + ' LIMIT 1')).rowCount
        )
          throw Error('Destination not empty')
      }
      for (const [table, columns] of Object.entries(tables)) {
        const rows = source[table] || [],
          keys = columns.split(',')
        for (let pos = 0; pos < rows.length; pos += 100) {
          const values = []
          const groups = rows
            .slice(pos, pos + 100)
            .map(
              (r) =>
                '(' + keys.map((k) => '$' + values.push(r[k])).join(',') + ')',
            )
          await query(
            'INSERT INTO twiggy.' +
              table +
              ' (' +
              columns +
              ') VALUES ' +
              groups.join(','),
            values,
          )
        }
        const actual = (
          await query('SELECT ' + columns + ' FROM twiggy.' + table)
        ).rows
        assert.equal(actual.length, rows.length)
        const index = new Map(actual.map((r) => [r[keys[0]], r]))
        for (const r of rows) {
          const result = index.get(r[keys[0]])
          if (table === 'notices') result.due = Number(result.due)
          if (table === 'parties') result.expires = Number(result.expires)
          assert.deepEqual(result, { ...r })
        }
        console.log('Verified', table, rows.length)
      }
      await query("INSERT INTO twiggy.migrations(id) VALUES ('v1')")
      if (mode === '--check') throw dry
      const next = Number(
        (await query('SELECT COALESCE(MAX(id),0)+1 AS n FROM twiggy.notices'))
          .rows[0].n,
      )
      await query(
        'ALTER TABLE twiggy.notices ALTER COLUMN id RESTART WITH ' + next,
      )
    })
    console.log('COMMITTED. Ready for neon/server.mjs')
  } catch (e) {
    if (e !== dry) throw e
    console.log('DRY RUN PASSED. Rolled back. No data committed.')
  }
}
try {
  await main()
} catch (e) {
  console.error(
    'Import stopped:',
    e.code ||
      (/^(Already|Destination|Missing)/.test(e.message)
        ? e.message
        : 'Check source and database configuration'),
  )
  process.exitCode = 1
} finally {
  await pool.end()
}
