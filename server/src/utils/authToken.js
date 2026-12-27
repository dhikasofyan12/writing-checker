import crypto from 'node:crypto'
import { env } from '../config/env.js'

const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${derived}`
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false
  const [salt, keyHex] = storedHash.split(':')
  if (!salt || !keyHex) return false
  const expected = Buffer.from(keyHex, 'hex')
  const actual = crypto.scryptSync(password, salt, 64)
  if (expected.length !== actual.length) return false
  return crypto.timingSafeEqual(expected, actual)
}

function base64UrlEncode(input) {
  return Buffer.from(input).toString('base64url')
}

function base64UrlDecode(input) {
  return Buffer.from(input, 'base64url').toString('utf8')
}

export function signToken(payload, ttlSeconds = TOKEN_TTL_SECONDS) {
  const now = Math.floor(Date.now() / 1000)
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const body = base64UrlEncode(JSON.stringify({ ...payload, iat: now, exp: now + ttlSeconds }))
  const signingInput = `${header}.${body}`
  const signature = crypto
    .createHmac('sha256', env.jwtSecret)
    .update(signingInput)
    .digest('base64url')
  return `${signingInput}.${signature}`
}

export function verifyToken(token) {
  if (typeof token !== 'string') return null
  const parts = token.split('.')
  if (parts.length !== 3) return null
  const [header, body, signature] = parts
  if (!header || !body || !signature || signature.length > 128) return null
  const signingInput = `${header}.${body}`
  const expectedSig = crypto
    .createHmac('sha256', env.jwtSecret)
    .update(signingInput)
    .digest('base64url')

  const sigBuf = Buffer.from(signature)
  const expectedBuf = Buffer.from(expectedSig)
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null
  }

  try {
    const parsedHeader = JSON.parse(base64UrlDecode(header))
    if (parsedHeader?.alg !== 'HS256' || parsedHeader?.typ !== 'JWT') return null
    const parsed = JSON.parse(base64UrlDecode(body))
    if (typeof parsed?.sub !== 'string' || !parsed.sub ||
      !Number.isSafeInteger(parsed.exp) || parsed.exp <= Math.floor(Date.now() / 1000) ||
      !Number.isSafeInteger(parsed.iat) || parsed.iat > Math.floor(Date.now() / 1000) + 60 ||
      (parsed.email !== undefined && typeof parsed.email !== 'string') ||
      (parsed.isGuest !== undefined && typeof parsed.isGuest !== 'boolean')) return null
    return parsed
  } catch {
    return null
  }
}
