import pg from 'pg'
import { AsyncLocalStorage } from 'node:async_hooks'
const raw = process.env.DATABASE_URL
if (!raw) throw Error('Missing DATABASE_URL')
let url
try {
  url = new URL(raw)
} catch {
  throw Error('Invalid DATABASE_URL')
}
if (!['127.0.0.1', 'localhost'].includes(url.hostname)) {
  if (!url.hostname.endsWith('.neon.tech')) throw Error('Expected a Neon host')
  url.searchParams.set('sslmode', 'verify-full')
}
export const pool = new pg.Pool({
  connectionString: url.href,
  max: 6,
  connectionTimeoutMillis: 15000,
  idleTimeoutMillis: 15000,
  query_timeout: 25000,
})
pool.on('error', (e) => console.error('Idle DB connection failed', e.code))
const scope = new AsyncLocalStorage()
export async function transaction(fn) {
  if (scope.getStore()) return fn()
  const c = await pool.connect()
  try {
    await c.query('BEGIN')
    await c.query("SET LOCAL lock_timeout='8s'")
    const value = await scope.run(c, fn)
    await c.query('COMMIT')
    return value
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {})
    throw e
  } finally {
    c.release()
  }
}
export function query(sql, params = []) {
  return (scope.getStore() || pool).query(sql, params)
}
export const db = {
  prepare(sql) {
    const run = (...values) => query(sql, values)
    return {
      run,
      async all(...v) {
        return (await run(...v)).rows
      },
      async get(...v) {
        return (await run(...v)).rows[0]
      },
    }
  },
}
