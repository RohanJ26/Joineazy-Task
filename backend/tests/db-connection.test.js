import test from 'node:test'
import assert from 'node:assert/strict'
import { isLocalConnection } from '../src/db-connection.js'

test('treats localhost and loopback URLs with credentials as local (no SSL)', () => {
  assert.equal(isLocalConnection('postgres://joineazy:joineazy@localhost:5433/joineazy'), true)
  assert.equal(isLocalConnection('postgresql://joineazy:joineazy@127.0.0.1:5433/joineazy'), true)
  assert.equal(isLocalConnection('postgres://joineazy:joineazy@[::1]:5433/joineazy'), true)
  assert.equal(isLocalConnection('postgres://localhost:5433/joineazy'), true)
})

test('treats Unix-socket connections as local', () => {
  assert.equal(isLocalConnection('postgres:///joineazy?host=/var/run/postgresql'), true)
  assert.equal(isLocalConnection('host=/var/run/postgresql dbname=joineazy'), true)
})

test('keeps SSL for hosted databases', () => {
  assert.equal(
    isLocalConnection('postgresql://neondb_owner:secret@ep-cool-name-123456.us-east-2.aws.neon.tech/neondb?sslmode=require'),
    false
  )
  assert.equal(isLocalConnection('postgresql://user:pass@10.0.0.12:5432/joineazy'), false)
})
