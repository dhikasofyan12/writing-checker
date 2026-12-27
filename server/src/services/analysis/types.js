import { z } from 'zod'

export const SUGGESTION_TYPES = [
  'Grammar',
  'Spelling',
  'Clarity',
  'Tone',
  'Structure',
  'Punctuation',
  'Typography'
]

export const suggestionOutputSchema = z.object({
  type: z.enum(SUGGESTION_TYPES),
  original: z.string(),
  replacement: z.string(),
  explanation: z.string().min(1).max(600),
  startOffset: z.number().int().nonnegative().nullable().optional(),
  endOffset: z.number().int().nonnegative().nullable().optional()
})

export const analysisResultSchema = z.object({
  score: z.number().int().min(0).max(100),
  tone: z.string().min(1).max(40),
  toneSummary: z.string().max(400),
  correctedText: z.string(),
  actualModel: z.string().nullable(),
  suggestions: z.array(suggestionOutputSchema)
})

export function validateAnalysisResult(result) {
  return analysisResultSchema.parse(result)
}

export function applyNonOverlappingSuggestions(text, suggestions) {
  const ordered = [...suggestions]
    .filter(s => Number.isInteger(s.startOffset) && Number.isInteger(s.endOffset) &&
      s.startOffset >= 0 && s.endOffset >= s.startOffset && s.endOffset <= text.length)
    .filter(s => s.replacement !== s.original && s.replacement !== undefined)
    .filter(s => text.slice(s.startOffset, s.endOffset) === s.original)
    .sort((a, b) => a.startOffset - b.startOffset || (b.endOffset - b.startOffset) - (a.endOffset - a.startOffset))

  let cursor = 0
  let output = ''
  const nonOverlapping = []

  for (const item of ordered) {
    if (item.startOffset < cursor) continue
    const atSentenceStart = /(?:^|[.!?])\s*$/.test(text.slice(0, item.startOffset))
    const replacement = atSentenceStart && /^[a-z]/.test(item.original) && /^[a-z]/.test(item.replacement)
      ? item.replacement[0].toUpperCase() + item.replacement.slice(1)
      : item.replacement
    output += text.slice(cursor, item.startOffset) + replacement
    cursor = item.endOffset
    nonOverlapping.push(replacement === item.replacement ? item : { ...item, replacement })
  }
  output += text.slice(cursor)

  return { correctedText: output, appliedCount: nonOverlapping.length, suggestions: nonOverlapping }
}

export function countWords(text) {
  return (text.trim().match(/\S+/g) || []).length
}

export function computeWritingScore(suggestions, wordCount) {
  const baseWords = Math.max(wordCount, 18)
  const weights = {
    Spelling: 1.3,
    Grammar: 1.25,
    Punctuation: 0.8,
    Typography: 0.6,
    Clarity: 0.9,
    Structure: 0.85,
    Tone: 0.7
  }
  const weightedTotal = suggestions.reduce((sum, item) => sum + (weights[item.type] || 1), 0)
  const penalty = (weightedTotal / baseWords) * 160
  return Math.max(10, Math.min(100, Math.round(100 - penalty)))
}
