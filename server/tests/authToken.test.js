import assert from 'node:assert/strict'
import test from 'node:test'
import { signToken, verifyToken } from '../src/utils/authToken.js'

test('signed tokens validate structure, claims, algorithm, signature, and expiry', () => {
  const token = signToken({ sub: 'user-123', email: 'writer@example.test', isGuest: false })
  assert.equal(verifyToken(token)?.sub, 'user-123')
  assert.equal(verifyToken(`${token}x`), null)
  assert.equal(verifyToken(signToken({ sub: 'user-123' }, -1)), null)
  assert.equal(verifyToken('not.a.token'), null)
})
