import { Router } from 'express'
import { createWorkspaceSession, login, loginDemo, me, register } from '../controllers/authController.js'
import { checkWriting, getLanguages, getModels, updateSuggestionStatus } from '../controllers/checkController.js'
import { createDocument, deleteDocument, getDocument, listDocuments, updateDocument } from '../controllers/documentsController.js'
import { deleteHistoryItem, getAnalytics, getHistory, getSettings, updateSettings } from '../controllers/workspaceController.js'
import { checkDatabaseHealth } from '../db/prisma.js'
import { optionalAuth, requireAuth } from '../middleware/auth.js'
import rateLimit from 'express-rate-limit'

export function createApiRouter() {
  const router = Router()
  const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false })
  const guestLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false })

  router.get('/health', async (_req, res) => {
    const db = await checkDatabaseHealth()
    res.status(db.ok ? 200 : 503).json({
      status: db.ok ? 'ok' : 'degraded',
      database: db.ok ? 'connected' : 'unavailable',
      ...(db.ok ? {} : { reason: db.message })
    })
  })

  router.post('/auth/register', authLimiter, register)
  router.post('/auth/login', authLimiter, login)
  router.post('/auth/demo', authLimiter, loginDemo)
  router.post('/auth/workspace', guestLimiter, createWorkspaceSession)
  router.get('/auth/me', requireAuth, me)

  router.get('/models', getModels)
  router.get('/languages', getLanguages)
  router.post('/check', optionalAuth, checkWriting)
  router.patch('/suggestions/:id', requireAuth, updateSuggestionStatus)

  router.get('/documents', requireAuth, listDocuments)
  router.post('/documents', requireAuth, createDocument)
  router.get('/documents/:id', requireAuth, getDocument)
  router.patch('/documents/:id', requireAuth, updateDocument)
  router.delete('/documents/:id', requireAuth, deleteDocument)

  router.get('/history', requireAuth, getHistory)
  router.delete('/history/:id', requireAuth, deleteHistoryItem)
  router.get('/analytics', requireAuth, getAnalytics)
  router.get('/settings', requireAuth, getSettings)
  router.patch('/settings', requireAuth, updateSettings)

  return router
}
