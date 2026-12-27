import { useEffect, useState } from 'react'
import { useWorkspace } from '../context/WorkspaceContext'

export default function AuthDialog({ open, onClose }) {
  const { user, login, loginDemo, register, switchToNewWorkspace, t, notify } = useWorkspace()
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return undefined
    setError('')
    function onKey(e) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (mode === 'login') {
        await login({ email, password })
      } else {
        await register({ email, password, name })
      }
      onClose()
      notify(mode === 'login' ? 'Berhasil masuk ke akun.' : 'Akun berhasil dibuat.')
    } catch (err) {
      setError(err.message || 'Gagal memproses autentikasi.')
    } finally {
      setBusy(false)
    }
  }

  async function handleDemo() {
    setError('')
    setBusy(true)
    try {
      await loginDemo()
      onClose()
      notify('Masuk ke akun demo.')
    } catch (err) {
      setError(err.message || 'Akun demo belum tersedia. Jalankan prisma seed terlebih dahulu.')
    } finally {
      setBusy(false)
    }
  }

  async function handleNewWorkspace() {
    setError('')
    setBusy(true)
    try {
      await switchToNewWorkspace()
      onClose()
      notify('Sesi lokal baru dimulai.')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="dialog-backdrop" role="presentation" onClick={onClose}>
      <div
        className="dialog-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-dialog-title"
        onClick={e => e.stopPropagation()}
      >
        <h2 id="auth-dialog-title" className="dialog-title">{t.auth.title}</h2>
        <p className="page-subtitle" style={{ marginBottom: '16px' }}>
          {user && !user.isGuest ? `${t.auth.subtitleSignedIn} ${user.email}` : t.auth.subtitleGuest}
        </p>

        <div className="tab-strip" style={{ marginBottom: '16px' }}>
          <button
            type="button"
            className={`tab-btn ${mode === 'login' ? 'is-active' : ''}`}
            onClick={() => { setMode('login'); setError('') }}
          >
            {t.auth.tabLogin}
          </button>
          <button
            type="button"
            className={`tab-btn ${mode === 'register' ? 'is-active' : ''}`}
            onClick={() => { setMode('register'); setError('') }}
          >
            {t.auth.tabRegister}
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {mode === 'register' && (
            <div className="form-field">
              <label htmlFor="auth-name" className="form-label">{t.auth.nameLabel}</label>
              <input
                id="auth-name"
                className="field-input"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder={t.settings.displayNamePlaceholder}
              />
            </div>
          )}

          <div className="form-field">
            <label htmlFor="auth-email" className="form-label">{t.auth.emailLabel}</label>
            <input
              id="auth-email"
              type="email"
              required
              className="field-input"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="nama@domain.com"
            />
          </div>

          <div className="form-field">
            <label htmlFor="auth-password" className="form-label">{t.auth.passwordLabel}</label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={mode === 'register' ? 8 : 1}
              className="field-input"
              value={password}
              onChange={e => setPassword(e.target.value)}
            />
          </div>

          {error && (
            <div className="state-error" role="alert">
              <span>{error}</span>
            </div>
          )}

          <button type="submit" className="btn btn-primary" disabled={busy}>
            {mode === 'login' ? t.auth.loginBtn : t.auth.registerBtn}
          </button>
        </form>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--border)' }}>
          {import.meta.env.DEV && (
            <button type="button" className="btn btn-compact" onClick={handleDemo} disabled={busy}>
              {t.auth.demoBtn}
            </button>
          )}
          {user && !user.isGuest && (
            <button type="button" className="btn btn-compact" onClick={handleNewWorkspace} disabled={busy}>
              {t.auth.logoutBtn}
            </button>
          )}
          <button type="button" className="btn btn-compact btn-ghost" style={{ marginLeft: 'auto' }} onClick={onClose}>
            {t.auth.closeBtn}
          </button>
        </div>
      </div>
    </div>
  )
}
