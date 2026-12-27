import assert from 'node:assert/strict'
import test from 'node:test'
import { analyzeWithLocalRules } from '../src/services/analysis/localRulesAnalyzer.js'
import { listAvailableModels, runWritingAnalysis } from '../src/services/analysis/providerRegistry.js'
import { applyNonOverlappingSuggestions } from '../src/services/analysis/types.js'

test('local-rules-v1 detects Indonesian EYD spelling, punctuation, and clarity issues', async () => {
  const input = 'dalam praktek nya , analisa ini agar supaya cepat selesai.'
  const result = await analyzeWithLocalRules({
    text: input,
    language: 'id-ID',
    tone: 'formal',
    strictMode: false,
    uiLanguage: 'id'
  })

  assert.ok(result.score >= 0 && result.score <= 100)
  assert.equal(result.actualModel, 'local-rules-v1')
  assert.ok(result.suggestions.length >= 4)
  assert.ok(result.correctedText.includes('praktiknya') || result.correctedText.includes('prakteknya'))
  assert.ok(result.correctedText.includes('analisis'))
  assert.ok(!result.correctedText.includes(' ,'))
})

test('local-rules-v1 detects English typos and wordy phrases', async () => {
  const input = 'teh team will recieve the report in order to seperate tasks.'
  const result = await analyzeWithLocalRules({
    text: input,
    language: 'en-US',
    tone: 'neutral',
    strictMode: false,
    uiLanguage: 'en'
  })

  assert.ok(result.suggestions.some(s => s.replacement === 'the' || s.replacement === 'The'))
  assert.ok(result.suggestions.some(s => s.replacement === 'receive'))
  assert.ok(result.suggestions.some(s => s.replacement === 'separate'))
  assert.ok(result.suggestions.some(s => s.type === 'Clarity'))
})

test('provider registry lists only real configured models and rejects unknown models', async () => {
  const models = listAvailableModels()
  assert.ok(models.some(m => m.id === 'local-rules-v1'))
  assert.ok(!models.some(m => m.id.includes('omniroute') || m.id.includes('freellmapi')))

  await assert.rejects(
    () => runWritingAnalysis({ text: 'Halo dunia.', model: 'nonexistent-model' }),
    err => err.statusCode === 400 && err.code === 'MODEL_UNAVAILABLE'
  )
})

test('LanguageTool provider failures fall back to local rules and are identified', async () => {
  const result = await runWritingAnalysis(
    { text: 'This is a short sentence.', language: 'en-US', uiLanguage: 'en', model: 'languagetool-v2' },
    { analyzers: { 'languagetool-v2': async () => { throw new Error('offline') } } }
  )

  assert.equal(result.fallbackUsed, true)
  assert.equal(result.result.actualModel, 'local-rules-v1')
  assert.match(result.result.toneSummary, /LanguageTool was unavailable/)
})

test('suggestion normalization ignores out-of-range and overlapping offsets', () => {
  const result = applyNonOverlappingSuggestions('hello world', [
    { startOffset: 0, endOffset: 5, original: 'hello', replacement: 'hi' },
    { startOffset: 3, endOffset: 8, original: 'lo wo', replacement: 'x' },
    { startOffset: 99, endOffset: 100, original: '', replacement: 'bad' }
  ])

  assert.equal(result.correctedText, 'Hi world')
  assert.equal(result.appliedCount, 1)
})
