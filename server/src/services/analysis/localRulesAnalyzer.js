import {
  applyNonOverlappingSuggestions,
  computeWritingScore,
  countWords,
  validateAnalysisResult
} from './types.js'

const INDONESIAN_SPELLING_RULES = [
  { pattern: /\baktifitas\b/gi, replacement: match => matchCase(match, 'aktivitas'), id: 'Baku KBBI: gunakan "aktivitas".', en: 'Standard Indonesian spelling: use "aktivitas".' },
  { pattern: /\banalisa\b/gi, replacement: match => matchCase(match, 'analisis'), id: 'Baku KBBI: gunakan "analisis".', en: 'Standard Indonesian spelling: use "analisis".' },
  { pattern: /\bapotik\b/gi, replacement: match => matchCase(match, 'apotek'), id: 'Baku KBBI: gunakan "apotek".', en: 'Standard Indonesian spelling: use "apotek".' },
  { pattern: /\batlit\b/gi, replacement: match => matchCase(match, 'atlet'), id: 'Baku KBBI: gunakan "atlet".', en: 'Standard Indonesian spelling: use "atlet".' },
  { pattern: /\bbis\b/gi, replacement: match => matchCase(match, 'bus'), id: 'Baku KBBI untuk kendaraan umum adalah "bus".', en: 'Standard Indonesian spelling is "bus".' },
  { pattern: /\bdiagnosa\b/gi, replacement: match => matchCase(match, 'diagnosis'), id: 'Baku KBBI: gunakan "diagnosis".', en: 'Standard Indonesian spelling: use "diagnosis".' },
  { pattern: /\befektifitas\b/gi, replacement: match => matchCase(match, 'efektivitas'), id: 'Baku KBBI: gunakan "efektivitas".', en: 'Standard Indonesian spelling: use "efektivitas".' },
  { pattern: /\bfaham\b/gi, replacement: match => matchCase(match, 'paham'), id: 'Baku KBBI: gunakan "paham".', en: 'Standard Indonesian spelling: use "paham".' },
  { pattern: /\bhakekat\b/gi, replacement: match => matchCase(match, 'hakikat'), id: 'Baku KBBI: gunakan "hakikat".', en: 'Standard Indonesian spelling: use "hakikat".' },
  { pattern: /\bijin\b/gi, replacement: match => matchCase(match, 'izin'), id: 'Baku KBBI: gunakan "izin".', en: 'Standard Indonesian spelling: use "izin".' },
  { pattern: /\bjadual\b/gi, replacement: match => matchCase(match, 'jadwal'), id: 'Baku KBBI: gunakan "jadwal".', en: 'Standard Indonesian spelling: use "jadwal".' },
  { pattern: /\bkarir\b/gi, replacement: match => matchCase(match, 'karier'), id: 'Baku KBBI: gunakan "karier".', en: 'Standard Indonesian spelling: use "karier".' },
  { pattern: /\bkwalitas\b/gi, replacement: match => matchCase(match, 'kualitas'), id: 'Baku KBBI: gunakan "kualitas".', en: 'Standard Indonesian spelling: use "kualitas".' },
  { pattern: /\bnasehat\b/gi, replacement: match => matchCase(match, 'nasihat'), id: 'Baku KBBI: gunakan "nasihat".', en: 'Standard Indonesian spelling: use "nasihat".' },
  { pattern: /\bpraktek\b/gi, replacement: match => matchCase(match, 'praktik'), id: 'Baku KBBI: gunakan "praktik".', en: 'Standard Indonesian spelling: use "praktik".' },
  { pattern: /\bresiko\b/gi, replacement: match => matchCase(match, 'risiko'), id: 'Baku KBBI: gunakan "risiko".', en: 'Standard Indonesian spelling: use "risiko".' },
  { pattern: /\bsekedar\b/gi, replacement: match => matchCase(match, 'sekadar'), id: 'Baku KBBI: gunakan "sekadar".', en: 'Standard Indonesian spelling: use "sekadar".' },
  { pattern: /\bsistim\b/gi, replacement: match => matchCase(match, 'sistem'), id: 'Baku KBBI: gunakan "sistem".', en: 'Standard Indonesian spelling: use "sistem".' },
  { pattern: /\btehnologi\b/gi, replacement: match => matchCase(match, 'teknologi'), id: 'Baku KBBI: gunakan "teknologi".', en: 'Standard Indonesian spelling: use "teknologi".' },
  { pattern: /\bdimana\b/gi, replacement: match => matchCase(match, 'di mana'), id: 'Kata depan "di" ditulis terpisah dari "mana".', en: 'Write the preposition "di mana" as two words.' },
  { pattern: /\bdisini\b/gi, replacement: match => matchCase(match, 'di sini'), id: 'Kata depan "di" ditulis terpisah dari "sini".', en: 'Write "di sini" as two words.' },
  { pattern: /\bdisana\b/gi, replacement: match => matchCase(match, 'di sana'), id: 'Kata depan "di" ditulis terpisah dari "sana".', en: 'Write "di sana" as two words.' },
  { pattern: /(?<=[a-zA-Z\u00C0-\u024F]{3})\s+(nya)\b/g, replacement: (_m, clitic) => clitic, id: 'Klitik "-nya" ditulis serangkai dengan kata di depannya.', en: 'Attach the clitic "-nya" directly to the preceding word.' }
]

const INDONESIAN_CLARITY_RULES = [
  { pattern: /\badalah merupakan\b/gi, replacement: match => matchCase(match, 'merupakan'), id: 'Hindari bentuk ganda "adalah merupakan"; pilih salah satu.', en: 'Avoid redundant phrasing "adalah merupakan".' },
  { pattern: /\bagar supaya\b/gi, replacement: match => matchCase(match, 'agar'), id: 'Hindari pleonasme "agar supaya"; cukup gunakan "agar".', en: 'Avoid redundant "agar supaya"; use "agar".' },
  { pattern: /\bdemi untuk\b/gi, replacement: match => matchCase(match, 'demi'), id: 'Hindari pleonasme "demi untuk"; cukup gunakan "demi" atau "untuk".', en: 'Avoid redundant "demi untuk".' },
  { pattern: /\bseperti misalnya\b/gi, replacement: match => matchCase(match, 'misalnya'), id: 'Gunakan "seperti" atau "misalnya", bukan keduanya sekaligus.', en: 'Use either "seperti" or "misalnya", not both.' },
  { pattern: /\bsangat\s+([a-zA-Z]+)\s+sekali\b/gi, replacement: (_m, adj) => `sangat ${adj}`, id: 'Hindari penguatan ganda "sangat ... sekali".', en: 'Avoid double intensifier "sangat ... sekali".' },
  { pattern: /\bpada saat ini\b/gi, replacement: match => matchCase(match, 'saat ini'), id: 'Ringkas frasa "pada saat ini" menjadi "saat ini".', en: 'Simplify "pada saat ini" to "saat ini".' }
]

const ENGLISH_SPELLING_RULES = [
  { pattern: /\bteh\b/gi, replacement: m => matchCase(m, 'the'), id: 'Kemungkinan salah ketik: ganti "teh" dengan "the".', en: 'Likely typo: replace "teh" with "the".' },
  { pattern: /\brecieve\b/gi, replacement: m => matchCase(m, 'receive'), id: 'Ejaan bahasa Inggris yang benar adalah "receive".', en: 'Correct spelling is "receive".' },
  { pattern: /\bseperate\b/gi, replacement: m => matchCase(m, 'separate'), id: 'Ejaan bahasa Inggris yang benar adalah "separate".', en: 'Correct spelling is "separate".' },
  { pattern: /\boccured\b/gi, replacement: m => matchCase(m, 'occurred'), id: 'Ejaan bahasa Inggris yang benar adalah "occurred".', en: 'Correct spelling is "occurred".' },
  { pattern: /\bdefinately\b/gi, replacement: m => matchCase(m, 'definitely'), id: 'Ejaan bahasa Inggris yang benar adalah "definitely".', en: 'Correct spelling is "definitely".' },
  { pattern: /\baccomodate\b/gi, replacement: m => matchCase(m, 'accommodate'), id: 'Ejaan bahasa Inggris yang benar adalah "accommodate".', en: 'Correct spelling is "accommodate".' },
  { pattern: /\buntill\b/gi, replacement: m => matchCase(m, 'until'), id: 'Ejaan bahasa Inggris yang benar adalah "until".', en: 'Correct spelling is "until".' },
  { pattern: /\bbecuase\b/gi, replacement: m => matchCase(m, 'because'), id: 'Ejaan bahasa Inggris yang benar adalah "because".', en: 'Correct spelling is "because".' },
  { pattern: /\balot\b/gi, replacement: m => matchCase(m, 'a lot'), id: 'Tulis "a lot" sebagai dua kata.', en: 'Write "a lot" as two words.' },
  { pattern: /\bdont\b/gi, replacement: m => matchCase(m, "don't"), id: 'Tambahkan tanda apostrof pada "don\'t".', en: 'Add the missing apostrophe in "don\'t".' },
  { pattern: /\bcant\b/gi, replacement: m => matchCase(m, "can't"), id: 'Tambahkan tanda apostrof pada "can\'t".', en: 'Add the missing apostrophe in "can\'t".' },
  { pattern: /\bwont\b/gi, replacement: m => matchCase(m, "won't"), id: 'Tambahkan tanda apostrof pada "won\'t".', en: 'Add the missing apostrophe in "won\'t".' }
]

const ENGLISH_CLARITY_RULES = [
  { pattern: /\bin order to\b/gi, replacement: m => matchCase(m, 'to'), id: 'Frasa "in order to" dapat diringkas menjadi "to".', en: 'Replace wordy "in order to" with "to" for clarity.' },
  { pattern: /\bdue to the fact that\b/gi, replacement: m => matchCase(m, 'because'), id: 'Ganti frasa bertele-tele dengan "because".', en: 'Replace wordy "due to the fact that" with "because".' },
  { pattern: /\bat this point in time\b/gi, replacement: m => matchCase(m, 'now'), id: 'Ringkas menjadi "now" agar kalimat lebih langsung.', en: 'Simplify "at this point in time" to "now".' },
  { pattern: /\bvery unique\b/gi, replacement: m => matchCase(m, 'unique'), id: '"Unique" sudah bermakna tunggal; "very" tidak diperlukan.', en: '"Unique" is absolute and does not need "very".' }
]

function matchCase(source, target) {
  if (!source) return target
  if (source === source.toUpperCase()) return target.toUpperCase()
  if (source[0] === source[0].toUpperCase()) {
    return target[0].toUpperCase() + target.slice(1)
  }
  return target
}

function addRegexMatches(text, regex, type, makeReplacement, explanation, suggestions) {
  regex.lastIndex = 0
  let match
  while ((match = regex.exec(text)) !== null) {
    const original = match[0]
    const replacement = typeof makeReplacement === 'function' ? makeReplacement(...match) : makeReplacement
    if (!original || original === replacement) continue
    suggestions.push({
      type,
      original,
      replacement,
      explanation,
      startOffset: match.index,
      endOffset: match.index + original.length
    })
    if (suggestions.length >= 60) break
  }
}

function analyzeTone(text, language, targetTone, uiLanguage) {
  const lower = text.toLowerCase()
  const isIndonesian = language.startsWith('id')
  const contractions = (lower.match(/\b(don't|can't|won't|i'm|it's|we're|gak|nggak|banget|sih|nih|dong)\b/g) || []).length
  const formalMarkers = (lower.match(/\b(therefore|however|regarding|evaluation|furthermore|sehingga|demikian|berdasarkan|evaluasi|penyusunan|terdapat)\b/g) || []).length
  const exclamations = (text.match(/!/g) || []).length

  let detected = 'neutral'
  if (contractions > 0 || exclamations > 1) detected = 'conversational'
  else if (formalMarkers >= 2) detected = 'formal'

  const matchesTarget = targetTone === 'neutral' || targetTone === detected
  if (uiLanguage === 'en') {
    const label = detected === 'formal' ? 'Formal' : detected === 'conversational' ? 'Conversational' : 'Neutral'
    return {
      tone: detected,
      toneSummary: matchesTarget
        ? `${label} tone aligned with your selected "${targetTone}" preference.`
        : `Detected ${label.toLowerCase()} tone while your preference is set to "${targetTone}".`
    }
  }

  const labelId = detected === 'formal' ? 'Formal' : detected === 'conversational' ? 'Kasual' : 'Netral'
  return {
    tone: detected,
    toneSummary: matchesTarget
      ? `Nada tulisan terdeteksi ${labelId.toLowerCase()} dan selaras dengan preferensi "${targetTone}".`
      : `Nada tulisan terdeteksi ${labelId.toLowerCase()}, sementara preferensi Anda disetel ke "${targetTone}".`
  }
}

export async function analyzeWithLocalRules({ text, language = 'id-ID', tone = 'neutral', strictMode = false, uiLanguage = 'id' }) {
  const suggestions = []
  const msg = (idText, enText) => (uiLanguage === 'en' ? enText : idText)

  // Punctuation and spacing rules shared across languages.
  addRegexMatches(
    text,
    /\s+([,.;:!?])/g,
    'Punctuation',
    (_m, mark) => mark,
    msg('Hapus spasi sebelum tanda baca.', 'Remove the extra space before punctuation.'),
    suggestions
  )
  addRegexMatches(
    text,
    /([,.;:!?])([A-Za-z\u00C0-\u024F])/g,
    'Typography',
    (_m, mark, nextChar) => `${mark} ${nextChar}`,
    msg('Tambahkan spasi setelah tanda baca.', 'Add a space after punctuation.'),
    suggestions
  )
  addRegexMatches(
    text,
    / {2,}/g,
    'Typography',
    ' ',
    msg('Gunakan satu spasi antar kata.', 'Use a single space between words.'),
    suggestions
  )
  addRegexMatches(
    text,
    /\b([A-Za-z\u00C0-\u024F]{2,})\s+\1\b/gi,
    'Grammar',
    (_m, word) => word,
    msg('Kata berulang ditemukan; hapus salah satu jika tidak disengaja.', 'Repeated word detected; remove the duplicate.'),
    suggestions
  )
  addRegexMatches(
    text,
    /(?:^|[.!?]\s+)([a-z\u00E0-\u024F])/g,
    'Grammar',
    (full, ch) => full.slice(0, -1) + ch.toUpperCase(),
    msg('Awali kalimat dengan huruf kapital.', 'Capitalize the first letter of a sentence.'),
    suggestions
  )

  const isIndonesian = language.startsWith('id')
  const isEnglish = language.startsWith('en') || language === 'auto'

  if (isIndonesian || language === 'auto') {
    for (const rule of INDONESIAN_SPELLING_RULES) {
      addRegexMatches(text, rule.pattern, 'Spelling', rule.replacement, msg(rule.id, rule.en), suggestions)
    }
    for (const rule of INDONESIAN_CLARITY_RULES) {
      addRegexMatches(text, rule.pattern, 'Clarity', rule.replacement, msg(rule.id, rule.en), suggestions)
    }
  }

  if (isEnglish) {
    for (const rule of ENGLISH_SPELLING_RULES) {
      addRegexMatches(text, rule.pattern, 'Spelling', rule.replacement, msg(rule.id, rule.en), suggestions)
    }
    for (const rule of ENGLISH_CLARITY_RULES) {
      addRegexMatches(text, rule.pattern, 'Clarity', rule.replacement, msg(rule.id, rule.en), suggestions)
    }
    addRegexMatches(
      text,
      /\bi\b(?=['’]m|['’]ve|['’]ll|['’]d|\s)/g,
      'Grammar',
      'I',
      msg('Kata ganti orang pertama "I" dalam bahasa Inggris selalu huruf kapital.', 'Capitalize the pronoun "I".'),
      suggestions
    )
  }

  // Sentence length and structure checks (stricter threshold in strict mode).
  const wordLimit = strictMode ? 24 : 34
  const sentenceRegex = /[^.!?\n]+[.!?]?/g
  let sentenceMatch
  while ((sentenceMatch = sentenceRegex.exec(text)) !== null) {
    const rawSentence = sentenceMatch[0]
    const trimmed = rawSentence.trim()
    if (!trimmed) continue
    const wordsInSentence = countWords(trimmed)
    if (wordsInSentence > wordLimit) {
      const leadingSpaces = rawSentence.length - rawSentence.trimStart().length
      const startOffset = sentenceMatch.index + leadingSpaces
      suggestions.push({
        type: 'Structure',
        original: trimmed,
        replacement: trimmed,
        explanation: msg(
          `Kalimat ini berisi ${wordsInSentence} kata. Pertimbangkan memecahnya menjadi dua kalimat agar lebih mudah dipahami.`,
          `This sentence has ${wordsInSentence} words. Consider splitting it into two shorter sentences for readability.`
        ),
        startOffset,
        endOffset: startOffset + trimmed.length
      })
    }
  }

  // Tone mismatch check when user explicitly requests formal or academic style.
  if (tone === 'formal' || tone === 'academic') {
    addRegexMatches(
      text,
      /\b(gak|nggak|banget|kayak|btw|fyi|kinda|sorta|gonna|wanna)\b/gi,
      'Tone',
      match => match,
      msg(
        'Kata ini bernada percakapan santai; ganti dengan padanan formal.',
        'This word is informal; replace it with a more formal alternative.'
      ),
      suggestions
    )
  }

  // Deduplicate identical offset+type suggestions and sort deterministically.
  const seen = new Set()
  const uniqueSuggestions = suggestions
    .filter(item => {
      const key = `${item.startOffset}:${item.endOffset}:${item.type}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .sort((a, b) => (a.startOffset ?? 0) - (b.startOffset ?? 0))

  const normalized = applyNonOverlappingSuggestions(text, uniqueSuggestions)
  const safeSuggestions = normalized.suggestions
  const wordCount = countWords(text)
  const score = computeWritingScore(safeSuggestions, wordCount)
  const toneInfo = analyzeTone(text, language, tone, uiLanguage)

  return validateAnalysisResult({
    score,
    tone: toneInfo.tone,
    toneSummary: toneInfo.toneSummary,
    correctedText: normalized.correctedText,
    actualModel: 'local-rules-v1',
    suggestions: safeSuggestions
  })
}
