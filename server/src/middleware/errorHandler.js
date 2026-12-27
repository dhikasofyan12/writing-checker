import { ZodError } from 'zod'
import { AppError } from '../utils/AppError.js'

export function notFoundHandler(_req, res) {
  res.status(404).json({
    error: 'Endpoint tidak ditemukan.',
    code: 'NOT_FOUND'
  })
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: err.issues[0]?.message || 'Data permintaan tidak valid.',
      code: 'VALIDATION_ERROR',
      details: err.issues.map(i => ({ path: i.path.join('.'), message: i.message }))
    })
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      error: 'Format JSON permintaan tidak valid.',
      code: 'INVALID_JSON'
    })
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
      ...(err.details ? { details: err.details } : {})
    })
  }

  // Handle Prisma connection and constraint errors cleanly without leaking connection strings.
  const prismaCode = err?.code
  if (prismaCode === 'P2002') {
    return res.status(409).json({
      error: 'Akun tidak dapat dibuat dengan data yang diberikan.',
      code: 'REGISTRATION_FAILED'
    })
  }
  if (prismaCode === 'P2025') {
    return res.status(404).json({
      error: 'Data yang diminta tidak ditemukan.',
      code: 'RECORD_NOT_FOUND'
    })
  }
  if (
    prismaCode === 'P1000' ||
    prismaCode === 'P1001' ||
    prismaCode === 'P1003' ||
    err?.name === 'PrismaClientInitializationError'
  ) {
    return res.status(503).json({
      error: 'Database PostgreSQL belum siap atau tidak dapat dijangkau. Periksa layanan PostgreSQL dan DATABASE_URL.',
      code: 'DATABASE_UNAVAILABLE'
    })
  }

  console.error('[server-error]', err?.name || 'Error', err?.message || '')
  return res.status(500).json({
    error: 'Terjadi kesalahan pada server. Silakan coba lagi.',
    code: 'INTERNAL_ERROR'
  })
}
