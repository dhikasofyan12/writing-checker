import { useEffect, useState } from 'react'
import AppShell from '../components/AppShell'
import { LanguageSelector, ModelSelector } from '../components/Selectors'
import { useWorkspace } from '../context/WorkspaceContext'

export default function SettingsPage({ onStartNew }) {
  const { prefs, updatePrefs, t, notify } = useWorkspace()
  const [form, setForm] = useState({
    name: prefs.name || '',
    uiLanguage: prefs.uiLanguage || 'id',
    checkLanguage: prefs.checkLanguage || 'id-ID',
    writingTone: prefs.writingTone || 'neutral',
    theme: prefs.theme || 'light',
    editorFontSize: prefs.editorFontSize || 17,
    preferredModel: prefs.preferredModel || 'local-rules-v1',
    strictMode: Boolean(prefs.strictMode)
  })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setForm({
      name: prefs.name || '',
      uiLanguage: prefs.uiLanguage || 'id',
      checkLanguage: prefs.checkLanguage || 'id-ID',
      writingTone: prefs.writingTone || 'neutral',
      theme: prefs.theme || 'light',
      editorFontSize: prefs.editorFontSize || 17,
      preferredModel: prefs.preferredModel || 'local-rules-v1',
      strictMode: Boolean(prefs.strictMode)
    })
  }, [prefs])

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    const res = await updatePrefs(form)
    setSaving(false)
    if (res.ok) notify(t.settings.savedMsg)
    else notify(res.error || t.settings.saveError, 'error')
  }

  return (
    <AppShell pageTitle={t.settings.title} onNewDocument={onStartNew}>
      <div className="page-container">
        <div className="page-header">
          <div>
            <h1 className="page-title">{t.settings.title}</h1>
            <p className="page-subtitle">{t.settings.subtitle}</p>
          </div>
        </div>

        <form className="settings-form" onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="pref-name" className="form-label">{t.settings.displayName}</label>
            <input
              id="pref-name"
              className="field-input"
              value={form.name}
              placeholder={t.settings.displayNamePlaceholder}
              onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))}
            />
          </div>

          <div className="form-field">
            <label htmlFor="pref-ui-lang" className="form-label">{t.settings.uiLanguage}</label>
            <select
              id="pref-ui-lang"
              className="field-select"
              value={form.uiLanguage}
              onChange={e => setForm(prev => ({ ...prev, uiLanguage: e.target.value }))}
            >
              <option value="id">Bahasa Indonesia</option>
              <option value="en">English</option>
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="pref-check-lang" className="form-label">{t.settings.checkLanguage}</label>
            <LanguageSelector
              id="pref-check-lang"
              value={form.checkLanguage}
              onChange={checkLanguage => setForm(prev => ({ ...prev, checkLanguage }))}
            />
          </div>

          <div className="form-field">
            <label htmlFor="pref-tone" className="form-label">{t.settings.writingTone}</label>
            <select
              id="pref-tone"
              className="field-select"
              value={form.writingTone}
              onChange={e => setForm(prev => ({ ...prev, writingTone: e.target.value }))}
            >
              {Object.entries(t.editor.tones).map(([val, label]) => (
                <option key={val} value={val}>{label}</option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="pref-theme" className="form-label">{t.settings.theme}</label>
            <select
              id="pref-theme"
              className="field-select"
              value={form.theme}
              onChange={e => setForm(prev => ({ ...prev, theme: e.target.value }))}
            >
              <option value="light">{t.settings.themeLight}</option>
              <option value="dark">{t.settings.themeDark}</option>
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="pref-font-size" className="form-label">
              {t.settings.editorFontSize}: {form.editorFontSize}px
            </label>
            <input
              id="pref-font-size"
              type="range"
              min="15"
              max="22"
              value={form.editorFontSize}
              onChange={e => setForm(prev => ({ ...prev, editorFontSize: Number(e.target.value) }))}
            />
          </div>

          <div className="form-field">
            <label htmlFor="pref-model" className="form-label">{t.settings.preferredModel}</label>
            <ModelSelector
              id="pref-model"
              value={form.preferredModel}
              onChange={preferredModel => setForm(prev => ({ ...prev, preferredModel }))}
            />
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem' }}>
            <input
              type="checkbox"
              checked={form.strictMode}
              onChange={e => setForm(prev => ({ ...prev, strictMode: e.target.checked }))}
            />
            <span>{t.settings.strictMode}</span>
          </label>

          <div>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {t.settings.saveBtn}
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  )
}
