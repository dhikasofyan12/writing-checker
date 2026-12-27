import { AppError } from '../utils/AppError.js'
import { verifyToken } from '../utils/authToken.js'

export function requireAuth(req, _res, next) {
  const header = req.headers.authorization || ''
  if (!header.startsWith('Bearer ')) {
    return next(new AppError(401, 'Autentikasi diperlukan untuk mengakses data ini.', 'AUTH_REQUIRED'))
  }
  const token = header.slice(7).trim()
  const payload = verifyToken(token)
  if (!payload) {
    return next(new AppError(401, 'Sesi tidak valid atau sudah kedaluwarsa. Silakan masuk kembali.', 'AUTH_INVALID'))
  }
  req.user = {
    id: payload.sub,
    email: payload.email || '',
    isGuest: Boolean(payload.isGuest)
  }
  return next()
}

export function optionalAuth(req, _res, next) {
  const header = req.headers.authorization || ''
  if (header.startsWith('Bearer ')) {
    const payload = verifyToken(header.slice(7).trim())
    if (payload) {
      req.user = {
        id: payload.sub,
        email: payload.email || '',
        isGuest: Boolean(payload.isGuest)
      }
    }
  }
  return next()
}
