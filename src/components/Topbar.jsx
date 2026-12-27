import { Check, Moon, PanelRight, Sun, User } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useWorkspace } from '../context/WorkspaceContext'

export function SaveIndicator({ status }) {
  const { t } = useWorkspace()
  const labelMap = {
    saved: t.save.saved,
    saving: t.save.saving,
    unsaved: t.save.unsaved,
    local: t.save.localOnly,
    error: t.save.error
  }
  const label = labelMap[status] || t.save.saved
  return (
    <span className={`save-indicator ${status === 'error' ? 'is-error' : ''}`} role="status" aria-live="polite">
      {label}
    </span>
  )
}

export default function Topbar({
  pageTitle,
  saveStatus,
  showAnalysisToggle = false,
  analysisOpen = false,
  onToggleAnalysis,
  onOpenAuth
}) {
  const { prefs, updatePrefs, user, t } = useWorkspace()

  const isDark = prefs.theme === 'dark' ||
    (prefs.theme === 'system' && typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches)

  const toggleTheme = () => {
    updatePrefs({ theme: isDark ? 'light' : 'dark' })
  }

  const toggleUiLang = () => {
    updatePrefs({ uiLanguage: prefs.uiLanguage === 'en' ? 'id' : 'en' })
  }

  const profileLabel = user && !user.isGuest ? (user.name || user.email) : t.topbar.guestLabel

  return (
    <header className="topbar">
      <div className="topbar-left">
        <Link to="/" className="topbar-brand-mobile">
          <span className="brand-mark" aria-hidden="true">
            <Check size={15} strokeWidth={2.6} />
          </span>
        </Link>
        <span className="topbar-crumb">{pageTitle || t.topbar.untitled}</span>
        {saveStatus && <SaveIndicator status={saveStatus} />}
      </div>

      <div className="topbar-actions">
        {showAnalysisToggle && (
          <button
            type="button"
            className="btn btn-compact analysis-mobile-toggle"
            onClick={onToggleAnalysis}
            aria-expanded={analysisOpen}
          >
            <PanelRight size={15} aria-hidden="true" />
            <span>{t.topbar.toggleAnalysis}</span>
          </button>
        )}

        <button
          type="button"
          className="btn btn-compact"
          onClick={toggleUiLang}
          aria-label="Ubah bahasa antarmuka"
        >
          {prefs.uiLanguage === 'en' ? 'EN' : 'ID'}
        </button>

        <button
          type="button"
          className="icon-btn"
          onClick={toggleTheme}
          aria-label={isDark ? t.topbar.themeDark : t.topbar.themeLight}
          title={isDark ? t.topbar.themeDark : t.topbar.themeLight}
        >
          {isDark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
        </button>

        <button
          type="button"
          className="btn btn-compact"
          onClick={onOpenAuth}
          aria-label={t.topbar.account}
        >
          <User size={15} aria-hidden="true" />
          <span style={{ maxWidth: '110px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {profileLabel}
          </span>
        </button>
      </div>
    </header>
  )
}
