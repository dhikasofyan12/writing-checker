import cors from 'cors'
import express from 'express'
import rateLimit from 'express-rate-limit'
import helmet from 'helmet'
import { env } from './config/env.js'
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js'
import { createApiRouter } from './routes/apiRoutes.js'

export function createApp() {
  const app = express()

  // Vercel terminates TLS and forwards client IP information through its proxy.
  if (process.env.VERCEL === '1') app.set('trust proxy', 1)

  app.use(helmet())
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.clientOrigins.includes(origin)) {
          return callback(null, true)
        }
        return callback(new Error('Origin tidak diizinkan oleh CORS.'))
      },
      credentials: false
    })
  )

  app.use(express.json({ limit: '256kb' }))

  app.use(
    '/api',
    rateLimit({
      windowMs: 60 * 1000,
      max: 120,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        error: 'Terlalu banyak permintaan dalam waktu singkat. Coba lagi sebentar.',
        code: 'RATE_LIMITED'
      }
    })
  )

  app.use('/api', createApiRouter())
  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
