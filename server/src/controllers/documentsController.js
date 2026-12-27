import { prisma } from '../db/prisma.js'
import { AppError } from '../utils/AppError.js'
import { countWords } from '../services/analysis/types.js'
import { createDocumentSchema, updateDocumentSchema } from '../validators/schemas.js'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function assertUuid(id) {
  if (!UUID_RE.test(id)) {
    throw new AppError(400, 'Format ID dokumen tidak valid.', 'INVALID_ID')
  }
}

function buildTitle(rawTitle, content) {
  const clean = (rawTitle || '').trim()
  if (clean) return clean
  const excerpt = (content || '').trim().replace(/\s+/g, ' ').slice(0, 48)
  return excerpt || 'Dokumen tanpa judul'
}

export async function listDocuments(req, res, next) {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : ''
    const page = Math.max(1, Number(req.query.page) || 1)
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20))
    const skip = (page - 1) * limit

    const where = {
      userId: req.user.id,
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: 'insensitive' } },
              { content: { contains: q, mode: 'insensitive' } }
            ]
          }
        : {})
    }

    const [items, total] = await Promise.all([
      prisma.document.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          title: true,
          content: false,
          language: true,
          tone: true,
          wordCount: true,
          charCount: true,
          latestScore: true,
          createdAt: true,
          updatedAt: true,
          _count: { select: { checkResults: true } }
        }
      }),
      prisma.document.count({ where })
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

export async function createDocument(req, res, next) {
  try {
    const input = createDocumentSchema.parse(req.body)
    const content = input.content || ''
    const doc = await prisma.document.create({
      data: {
        userId: req.user.id,
        title: buildTitle(input.title, content),
        content,
        language: input.language,
        tone: input.tone,
        wordCount: countWords(content),
        charCount: content.length
      }
    })
    res.status(201).json({ document: doc })
  } catch (err) {
    next(err)
  }
}

export async function getDocument(req, res, next) {
  try {
    assertUuid(req.params.id)
    const doc = await prisma.document.findFirst({
      where: { id: req.params.id, userId: req.user.id },
      include: {
        checkResults: {
          orderBy: { createdAt: 'desc' },
          take: 5,
          include: {
            suggestions: {
              orderBy: { startOffset: 'asc' }
            }
          }
        }
      }
    })
    if (!doc) {
      throw new AppError(404, 'Dokumen tidak ditemukan.', 'DOCUMENT_NOT_FOUND')
    }
    res.json({ document: doc })
  } catch (err) {
    next(err)
  }
}

export async function updateDocument(req, res, next) {
  try {
    assertUuid(req.params.id)
    const input = updateDocumentSchema.parse(req.body)
    const existing = await prisma.document.findFirst({
      where: { id: req.params.id, userId: req.user.id }
    })
    if (!existing) {
      throw new AppError(404, 'Dokumen tidak ditemukan.', 'DOCUMENT_NOT_FOUND')
    }

    const nextContent = input.content !== undefined ? input.content : existing.content
    const nextTitle = input.title !== undefined ? buildTitle(input.title, nextContent) : existing.title

    const document = await prisma.document.update({
      where: { id: existing.id },
      data: {
        title: nextTitle,
        content: nextContent,
        language: input.language ?? existing.language,
        tone: input.tone ?? existing.tone,
        wordCount: countWords(nextContent),
        charCount: nextContent.length
      }
    })

    res.json({ document })
  } catch (err) {
    next(err)
  }
}

export async function deleteDocument(req, res, next) {
  try {
    assertUuid(req.params.id)
    const existing = await prisma.document.findFirst({
      where: { id: req.params.id, userId: req.user.id },
      select: { id: true }
    })
    if (!existing) {
      throw new AppError(404, 'Dokumen tidak ditemukan.', 'DOCUMENT_NOT_FOUND')
    }
    await prisma.document.delete({ where: { id: existing.id } })
    res.json({ deleted: true, id: existing.id })
  } catch (err) {
    next(err)
  }
}
