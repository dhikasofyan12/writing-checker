import { env } from '../../config/env.js'
import { AppError } from '../../utils/AppError.js'
import {
  applyNonOverlappingSuggestions,
  computeWritingScore,
  countWords,
  validateAnalysisResult
} from './types.js'

function mapCategory(rule = {}) {
  const id = rule?.category?.id || ''
  const issueType = rule?.issueType || ''
  if (id === 'TYPOS' || issueType === 'misspelling') return 'Spelling'
  if (id === 'PUNCTUATION') return 'Punctuation'
  if (['TYPOGRAPHY', 'CASING'].includes(id) || ['typographical', 'whitespace'].includes(issueType)) {
    return 'Typography'
  }
  if (['STYLE', 'REDUNDANCY', 'PLAIN_ENGLISH'].includes(id) || issueType === 'style') {
    return 'Clarity'
  }
  return 'Grammar'
}

export async function fetchLanguageToolLanguages() {
  if (!env.languageToolEnabled) {
    return [
      { name: 'Bahasa Indonesia', longCode: 'id-ID' },
      { name: 'English (US)', longCode: 'en-US' },
      { name: 'English (UK)', longCode: 'en-GB' }
    ]
  }

  let response
  try {
    response = await fetch(`${env.languageToolBaseUrl}/languages`, {
      signal: AbortSignal.timeout(env.analysisTimeoutMs)
    })
  } catch {
    throw new AppError(502, 'Tidak dapat menghubungi layanan daftar bahasa LanguageTool.', 'LANGUAGETOOL_UNREACHABLE')
  }

  if (!response.ok) {
    throw new AppError(502, `LanguageTool menolak permintaan daftar bahasa (HTTP ${response.status}).`, 'LANGUAGETOOL_ERROR')
  }
  return response.json()
}

export async function analyzeWithLanguageTool({ text, language = 'en-US', tone = 'neutral', strictMode = false, uiLanguage = 'id' }) {
  if (!env.languageToolEnabled) {
    throw new AppError(400, 'Pemeriksa LanguageTool dinonaktifkan di konfigurasi server.', 'PROVIDER_DISABLED')
  }

  const ltLanguage = language === 'id-ID' ? 'auto' : language
  const params = new URLSearchParams({ text, language: ltLanguage })
  if (strictMode) params.set('level', 'picky')

  let response
  try {
    response = await fetch(`${env.languageToolBaseUrl}/check`, {
      method: 'POST',
      body: params,
      signal: AbortSignal.timeout(env.analysisTimeoutMs)
    })
  } catch (error) {
    const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError'
    throw new AppError(
      504,
      timedOut
        ? 'Permintaan ke LanguageTool melewati batas waktu. Coba lagi atau gunakan mesin lokal.'
        : 'Tidak dapat terhubung ke LanguageTool. Periksa koneksi internet atau gunakan mesin lokal.',
      'LANGUAGETOOL_NETWORK_ERROR'
    )
  }

  if (response.status === 429) {
    throw new AppError(429, 'Batas permintaan LanguageTool publik tercapai. Tunggu sebentar atau pilih mesin lokal.', 'RATE_LIMITED')
  }
  if (!response.ok) {
    throw new AppError(502, `LanguageTool gagal memproses permintaan (HTTP ${response.status}).`, 'LANGUAGETOOL_HTTP_ERROR')
  }

  const payload = await response.json().catch(() => null)
  if (!payload || !Array.isArray(payload.matches)) {
    throw new AppError(502, 'Respons LanguageTool tidak sesuai format yang diharapkan.', 'INVALID_PROVIDER_RESPONSE')
  }

  const suggestions = payload.matches.map(match => {
    const startOffset = typeof match.offset === 'number' ? match.offset : null
    const length = typeof match.length === 'number' ? match.length : 0
    const endOffset = startOffset !== null ? startOffset + length : null
    const original = startOffset !== null ? text.slice(startOffset, endOffset) : ''
    const replacement = match.replacements?.[0]?.value ?? original
    return {
      type: mapCategory(match.rule),
      original,
      replacement,
      explanation: String(match.message || '').slice(0, 500) || 'Periksa kembali bagian ini.',
      startOffset,
      endOffset
    }
  })

  const normalized = applyNonOverlappingSuggestions(text, suggestions)
  const safeSuggestions = normalized.suggestions
  const score = computeWritingScore(safeSuggestions, countWords(text))
  const detectedLang = payload.language?.detectedLanguage?.name || payload.language?.name || language

  const toneSummary = uiLanguage === 'en'
    ? `Checked via LanguageTool (${detectedLang}) with ${tone} preference.`
    : `Diperiksa melalui LanguageTool (${detectedLang}) dengan preferensi nada "${tone}".`

  return validateAnalysisResult({
    score,
    tone,
    toneSummary,
    correctedText: normalized.correctedText,
    actualModel: 'languagetool-v2',
    suggestions: safeSuggestions
  })
}
