import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveProfessor } from '../src/seed-professor.js'

test('falls back to the demo professor when ADMIN_EMAIL is not set', () => {
  assert.deepEqual(resolveProfessor({}), {
    name: 'Priya Shah',
    email: 'teacher@joineazy.dev',
    password: 'teacher123',
    fromEnv: false,
  })
})

test('uses ADMIN_* so db:reset can seed the data under a personal professor account', () => {
  assert.deepEqual(
    resolveProfessor({
      ADMIN_NAME: ' Vaibhav Bansal ',
      ADMIN_EMAIL: ' Vaibhav.Bansal@gmail.com ',
      ADMIN_PASSWORD: 'correct-horse-1',
    }),
    {
      name: 'Vaibhav Bansal',
      email: 'vaibhav.bansal@gmail.com',
      password: 'correct-horse-1',
      fromEnv: true,
    }
  )
})

test('derives the professor name from the email when ADMIN_NAME is missing', () => {
  const professor = resolveProfessor({ ADMIN_EMAIL: 'vaibhav.bansal@gmail.com', ADMIN_PASSWORD: 'correct-horse-1' })
  assert.equal(professor.name, 'Vaibhav Bansal')
})

test('rejects ADMIN_EMAIL without a usable ADMIN_PASSWORD', () => {
  assert.throws(() => resolveProfessor({ ADMIN_EMAIL: 'vaibhav.bansal@gmail.com' }), /ADMIN_PASSWORD/)
  assert.throws(
    () => resolveProfessor({ ADMIN_EMAIL: 'vaibhav.bansal@gmail.com', ADMIN_PASSWORD: 'short' }),
    /ADMIN_PASSWORD/
  )
})
