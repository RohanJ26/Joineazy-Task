import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import pg from 'pg'

const here = path.dirname(fileURLToPath(import.meta.url))

// Local development reads backend/.env first, then falls back to the workspace-level
// env files (v0 writes project env vars to .env.development.local at the repo root).
for (const file of [
  path.resolve(here, '../.env'),
  path.resolve(here, '../../.env.development.local'),
  path.resolve(here, '../../.env.local'),
]) {
  dotenv.config({ path: file, override: false })
}

const connectionString = process.env.DATABASE_URL

if (!connectionString) {
  throw new Error('DATABASE_URL is not set. Copy backend/.env.example to backend/.env and fill it in.')
}

const isLocal = /(^@|\/\/)(localhost|127\.0\.0\.1)(:|\/|$)/.test(connectionString)

export const pool = new pg.Pool({
  connectionString,
  ssl: isLocal ? undefined : { rejectUnauthorized: false },
  max: Number(process.env.PG_POOL_MAX || 5),
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 15_000,
})

pool.on('error', (error) => {
  console.error('[db] unexpected idle client error', error)
})

export function query(text, params) {
  return pool.query(text, params)
}

export async function withTransaction(fn) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await fn((text, params) => client.query(text, params))
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}
