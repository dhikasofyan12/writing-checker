import { env } from '../../config/env.js'
import { AppError } from '../../utils/AppError.js'
import { analyzeWithLocalRules } from './localRulesAnalyzer.js'
import { analyzeWithLanguageTool } from './languageToolAnalyzer.js'

/**
 * Modular analysis registry.
 * Future external AI providers can be added here as adapters implementing
 * ({ text, language, tone, strictMode, uiLanguage }) => Promise<AnalysisResult>
 * without modifying HTTP controllers or frontend components.
 */
const PROVIDERS = {
  'local-rules-v1': {
    id: 'local-rules-v1',
    name: 'Editorial Rules (Offline)',
    kind: 'rule-engine',
    languages: ['id-ID', 'en-US', 'en-GB', 'auto'],
    isAvailable: () => true,
    analyze: analyzeWithLocalRules
  },
  'languagetool-v2': {
    id: 'languagetool-v2',
    name: 'LanguageTool Public API',
    kind: 'grammar-api',
    languages: ['en-US', 'en-GB', 'auto'],
    isAvailable: () => env.languageToolEnabled,
    analyze: analyzeWithLanguageTool
  }
}

export function listAvailableModels() {
  return Object.values(PROVIDERS)
    .filter(provider => provider.isAvailable())
    .map(({ id, name, kind, languages }) => ({
      id,
      name,
      kind,
      languages
    }))
}

export async function runWritingAnalysis(params, overrides = {}) {
  const requestedModel = params.model || 'local-rules-v1'
  const provider = PROVIDERS[requestedModel]

  const injectedAnalyzer = overrides.analyzers?.[requestedModel]
  if (!provider || (!provider.isAvailable() && !(requestedModel === 'languagetool-v2' && injectedAnalyzer))) {
    throw new AppError(
      400,
      `Mesin analisis "${requestedModel}" tidak tersedia. Pilih mesin yang aktif pada daftar model.`,
      'MODEL_UNAVAILABLE'
    )
  }

  if (!provider.isAvailable() && !injectedAnalyzer) {
    const result = await analyzeWithLocalRules(params)
    result.toneSummary = `${result.toneSummary} ${params.uiLanguage === 'en'
      ? 'LanguageTool is disabled; local rules were used instead.'
      : 'LanguageTool dinonaktifkan; pemeriksaan menggunakan aturan lokal.'}`.slice(0, 400)
    return { requestedModel, result, fallbackUsed: true }
  }
  const analyze = injectedAnalyzer || provider.analyze
  try {
    return { requestedModel, result: await analyze(params), fallbackUsed: false }
  } catch (error) {
    if (requestedModel !== 'languagetool-v2') throw error
    const result = await analyzeWithLocalRules(params)
    result.toneSummary = `${result.toneSummary} ${params.uiLanguage === 'en'
      ? 'LanguageTool was unavailable; local rules were used instead.'
      : 'LanguageTool tidak tersedia; pemeriksaan dilanjutkan dengan aturan lokal.'}`.slice(0, 400)
    return { requestedModel, result, fallbackUsed: true }
  }
}
