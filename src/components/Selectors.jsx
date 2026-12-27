import { useWorkspace } from '../context/WorkspaceContext'

export function LanguageSelector({ value, onChange, compact = false, id }) {
  const { languages, languagesLoading, prefs, t } = useWorkspace()

  return (
    <select
      id={id}
      aria-label={t.editor.languageLabel}
      className={compact ? 'field-select field-select-inline' : 'field-select'}
      value={value}
      disabled={languagesLoading && languages.length === 0}
      onChange={e => onChange(e.target.value)}
    >
      <option value="id-ID">Bahasa Indonesia</option>
      <option value="en-US">English (US)</option>
      <option value="en-GB">English (UK)</option>
      <option value="auto">{prefs.uiLanguage === 'en' ? 'Auto-detect' : 'Deteksi otomatis'}</option>
      {languages
        .filter(l => !['id-ID', 'en-US', 'en-GB'].includes(l.longCode))
        .map(lang => (
          <option key={lang.longCode} value={lang.longCode}>
            {lang.name}
          </option>
        ))}
    </select>
  )
}

export function ModelSelector({ value, onChange, compact = false, id }) {
  const { models, t } = useWorkspace()

  return (
    <select
      id={id}
      aria-label={t.editor.modelLabel}
      className={compact ? 'field-select field-select-inline' : 'field-select'}
      value={value}
      onChange={e => onChange(e.target.value)}
    >
      {models.map(model => (
        <option key={model.id} value={model.id}>
          {model.name}
        </option>
      ))}
    </select>
  )
}
