import { prisma } from '../db/prisma.js'
import { AppError } from '../utils/AppError.js'
import { countWords } from '../services/analysis/types.js'
import { listAvailableModels, runWritingAnalysis } from '../services/analysis/providerRegistry.js'
import { fetchLanguageToolLanguages } from '../services/analysis/languageToolAnalyzer.js'
import { checkWritingSchema, updateSuggestionSchema } from '../validators/schemas.js'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function getModels(_req, res) {
  res.json({ models: listAvailableModels() })
}

export async function getLanguages(_req, res) {
  try {
    const data = await fetchLanguageToolLanguages()
    const unique = [...new Map(data.map(item => [item.longCode, item])).values()]
      .sort((a, b) => a.name.localeCompare(b.name))
    res.json({ languages: unique, source: 'languagetool' })
  } catch {
    res.json({
      languages: [
        { name: 'Bahasa Indonesia', longCode: 'id-ID' },
        { name: 'English (US)', longCode: 'en-US' },
        { name: 'English (UK)', longCode: 'en-GB' }
      ],
      source: 'fallback'
    })
  }
}

export async function checkWriting(req, res, next) {
  try {
    const input = checkWritingSchema.parse(req.body)

    if (input.documentId && !req.user) {
      throw new AppError(401, 'Masuk terlebih dahulu untuk menyimpan hasil pemeriksaan pada dokumen.', 'AUTH_REQUIRED')
    }

    const { requestedModel, result, fallbackUsed } = await runWritingAnalysis({
      text: input.text,
      language: input.language,
      tone: input.tone,
      model: input.model,
      strictMode: input.strictMode,
      uiLanguage: input.uiLanguage
    })

    const words = countWords(input.text)

    if (!req.user) {
      return res.json({
        persisted: false,
        checkResult: {
          id: null,
          documentId: null,
          score: result.score,
          tone: result.tone,
          toneSummary: result.toneSummary,
          language: input.language,
          correctedText: result.correctedText,
          requestedModel,
          actualModel: result.actualModel,
          fallbackUsed,
          wordCount: words,
          issueCount: result.suggestions.length,
          createdAt: new Date().toISOString(),
          suggestions: result.suggestions.map((s, idx) => ({
            id: `transient-${idx}`,
            type: s.type,
            originalText: s.original,
            replacementText: s.replacement,
            explanation: s.explanation,
            startOffset: s.startOffset ?? null,
            endOffset: s.endOffset ?? null,
            status: 'open'
          }))
        }
      })
    }

    const persisted = await prisma.$transaction(async tx => {
      let targetDocId = null
      if (input.documentId) {
        const ownedDoc = await tx.document.findFirst({
          where: { id: input.documentId, userId: req.user.id },
          select: { id: true }
        })
        if (!ownedDoc) {
          throw new AppError(404, 'Dokumen tidak ditemukan atau bukan milik Anda.', 'DOCUMENT_NOT_FOUND')
        }
        targetDocId = ownedDoc.id
        await tx.document.update({
          where: { id: targetDocId },
          data: {
            ...(input.title ? { title: input.title } : {}),
            content: input.text,
            language: input.language,
            tone: input.tone,
            wordCount: words,
            charCount: input.text.length,
            latestScore: result.score
          }
        })
      } else {
        const createdDoc = await tx.document.create({
          data: {
            userId: req.user.id,
            title: input.title || input.text.trim().replace(/\s+/g, ' ').slice(0, 48) || 'Dokumen tanpa judul',
            content: input.text,
            language: input.language,
            tone: input.tone,
            wordCount: words,
            charCount: input.text.length,
            latestScore: result.score
          }
        })
        targetDocId = createdDoc.id
      }

      const checkRecord = await tx.checkResult.create({
        data: {
          documentId: targetDocId,
          userId: req.user.id,
          score: result.score,
          tone: result.tone,
          toneSummary: result.toneSummary,
          language: input.language,
          checkedText: input.text,
          correctedText: result.correctedText,
          requestedModel,
          actualModel: result.actualModel,
          wordCount: words,
          issueCount: result.suggestions.length,
          suggestions: {
            create: result.suggestions.map(s => ({
              type: s.type,
              originalText: s.original,
              replacementText: s.replacement,
              explanation: s.explanation,
              startOffset: s.startOffset ?? null,
              endOffset: s.endOffset ?? null
            }))
          }
        },
        include: {
          suggestions: {
            orderBy: { startOffset: 'asc' }
          }
        }
      })

      return checkRecord
    })

    return res.status(201).json({
      persisted: true,
      fallbackUsed,
      checkResult: persisted
    })
  } catch (err) {
    next(err)
  }
}

export async function updateSuggestionStatus(req, res, next) {
  try {
    if (!UUID_RE.test(req.params.id)) {
      throw new AppError(400, 'Format ID saran tidak valid.', 'INVALID_ID')
    }
    const input = updateSuggestionSchema.parse(req.body)

    const suggestion = await prisma.suggestion.findUnique({
      where: { id: req.params.id },
      include: { checkResult: { select: { userId: true } } }
    })

    if (!suggestion || suggestion.checkResult.userId !== req.user.id) {
      throw new AppError(404, 'Saran tidak ditemukan.', 'SUGGESTION_NOT_FOUND')
    }

    const updated = await prisma.suggestion.update({
      where: { id: suggestion.id },
      data: { status: input.status }
    })

    res.json({ suggestion: updated })
  } catch (err) {
    next(err)
  }
}
