import 'dotenv/config'

function parseOrigins(raw) {
  return (raw || 'http://127.0.0.1:5173,http://localhost:5173')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean)
}

const nodeEnv = process.env.NODE_ENV || 'production'
const jwtSecret = process.env.JWT_SECRET?.trim()
const protectedEnvironment = nodeEnv !== 'development' && nodeEnv !== 'test'
if (protectedEnvironment && (!jwtSecret || Buffer.byteLength(jwtSecret, 'utf8') < 32 || new Set(jwtSecret).size < 8)) {
  throw new Error('JWT_SECRET must contain at least 32 bytes of varied random data outside development and tests.')
}
const effectiveJwtSecret = jwtSecret || (nodeEnv === 'test'
  ? 'test-only-writing-checker-secret-not-for-production'
  : 'dev-only-writing-checker-secret-change-me')
const port = Number(process.env.PORT || 4000)
const analysisTimeoutMs = Number(process.env.ANALYSIS_TIMEOUT_MS || 15000)
const clientOrigins = parseOrigins(process.env.CLIENT_ORIGIN)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be an integer from 1 to 65535.')
if (!Number.isInteger(analysisTimeoutMs) || analysisTimeoutMs < 1000 || analysisTimeoutMs > 120000) {
  throw new Error('ANALYSIS_TIMEOUT_MS must be between 1000 and 120000.')
}
if (nodeEnv === 'production' && (!process.env.DATABASE_URL?.trim() || !process.env.CLIENT_ORIGIN?.trim())) {
  throw new Error('DATABASE_URL and CLIENT_ORIGIN must be configured in production.')
}
if (nodeEnv === 'production' && clientOrigins.includes('*')) {
  throw new Error('Wildcard CLIENT_ORIGIN is not allowed in production.')
}

export const env = {
  nodeEnv,
  port,
  host: process.env.HOST || (nodeEnv === 'production' ? '0.0.0.0' : '127.0.0.1'),
  databaseUrl: process.env.DATABASE_URL?.trim() || '',
  jwtSecret: effectiveJwtSecret,
  clientOrigins,
  languageToolEnabled: process.env.LANGUAGETOOL_ENABLED !== 'false',
  languageToolBaseUrl: (process.env.LANGUAGETOOL_BASE_URL || 'https://api.languagetool.org/v2').replace(/\/+$/, ''),
  analysisTimeoutMs
}
