import { prisma } from '../db/prisma.js'
import { AppError } from '../utils/AppError.js'
import { updateSettingsSchema } from '../validators/schemas.js'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function toRecentScores(checks, limit = 10) {
  return checks.slice(0, limit).reverse().map(item => ({
    id: item.id,
    title: item.document?.title || 'Dokumen',
    score: item.score,
    issueCount: item.issueCount,
    wordCount: item.wordCount,
    createdAt: item.createdAt
  }))
}

export function buildAnalyticsResponse({ checks, documentCount, suggestionsByType, totalChecks, allTime, latestCheck }) {
  if (totalChecks === 0) {
    return {
      hasData: false,
      summary: {
        documentCount,
        totalChecks: 0,
        averageScore: null,
        latestScore: null,
        totalWordsChecked: 0,
        totalIssuesFound: 0
      },
      categoryBreakdown: [],
      recentScores: []
    }
  }

  return {
    hasData: true,
    summary: {
      documentCount,
      totalChecks,
      averageScore: Math.round(allTime._avg.score ?? 0),
      latestScore: latestCheck?.score ?? null,
      totalWordsChecked: allTime._sum.wordCount ?? 0,
      totalIssuesFound: allTime._sum.issueCount ?? 0
    },
    categoryBreakdown: suggestionsByType
      .map(group => ({ type: group.type, count: group._count._all }))
      .sort((a, b) => b.count - a.count),
    recentScores: toRecentScores(checks)
  }
}

export async function getHistory(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page) || 1)
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20))
    const skip = (page - 1) * limit

    const [items, total] = await Promise.all([
      prisma.checkResult.findMany({
        where: { userId: req.user.id },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          document: {
            select: { id: true, title: true }
          },
          suggestions: {
            orderBy: { startOffset: 'asc' }
          }
        }
      }),
      prisma.checkResult.count({ where: { userId: req.user.id } })
    ])

    res.json({
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit))
      }
    })
  } catch (err) {
    next(err)
  }
}

export async function deleteHistoryItem(req, res, next) {
  try {
    if (!UUID_RE.test(req.params.id)) {
      throw new AppError(400, 'Format ID riwayat tidak valid.', 'INVALID_ID')
    }
    const existing = await prisma.checkResult.findFirst({
      where: { id: req.params.id, userId: req.user.id },
      select: { id: true }
    })
    if (!existing) {
      throw new AppError(404, 'Riwayat pemeriksaan tidak ditemukan.', 'HISTORY_NOT_FOUND')
    }
    await prisma.checkResult.delete({ where: { id: existing.id } })
    res.json({ deleted: true, id: existing.id })
  } catch (err) {
    next(err)
  }
}

export async function getAnalytics(req, res, next) {
  try {
    const snapshot = await prisma.$transaction(async tx => {
      const [checks, documentCount, suggestionsByType, totalChecks, allTime, latestCheck] = await Promise.all([
        tx.checkResult.findMany({
          where: { userId: req.user.id },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: 30,
          select: {
            id: true,
            score: true,
            wordCount: true,
            issueCount: true,
            createdAt: true,
            document: { select: { title: true } }
          }
        }),
        tx.document.count({ where: { userId: req.user.id } }),
        tx.suggestion.groupBy({
          by: ['type'],
          where: { checkResult: { userId: req.user.id } },
          _count: { _all: true }
        }),
        tx.checkResult.count({ where: { userId: req.user.id } }),
        tx.checkResult.aggregate({
          where: { userId: req.user.id },
          _avg: { score: true },
          _sum: { wordCount: true, issueCount: true }
        }),
        tx.checkResult.findFirst({
          where: { userId: req.user.id },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          select: { score: true }
        })
      ])
      return { checks, documentCount, suggestionsByType, totalChecks, allTime, latestCheck }
    }, { isolationLevel: 'RepeatableRead' })
    const { checks, documentCount, suggestionsByType, totalChecks, allTime, latestCheck } = snapshot

    res.json(buildAnalyticsResponse(snapshot))
  } catch (err) {
    next(err)
  }
}

export async function getSettings(req, res, next) {
  try {
    const [user, existing] = await Promise.all([
      prisma.user.findUnique({ where: { id: req.user.id }, select: { id: true, name: true, email: true, isGuest: true } }),
      prisma.userSettings.findUnique({ where: { userId: req.user.id } })
    ])
    const settings = existing ?? await prisma.userSettings.create({ data: { userId: req.user.id } })
    res.json({ user, settings })
  } catch (err) {
    next(err)
  }
}

export async function updateSettings(req, res, next) {
  try {
    const input = updateSettingsSchema.parse(req.body)
    const { name, ...settingsFields } = input

    const result = await prisma.$transaction(async tx => {
      if (name !== undefined) {
        await tx.user.update({
          where: { id: req.user.id },
          data: { name }
        })
      }

      const settings = await tx.userSettings.upsert({
        where: { userId: req.user.id },
        update: settingsFields,
        create: { userId: req.user.id, ...settingsFields }
      })

      const user = await tx.user.findUnique({
        where: { id: req.user.id },
        select: { id: true, name: true, email: true, isGuest: true }
      })

      return { user, settings }
    })

    res.json(result)
  } catch (err) {
    next(err)
  }
}
