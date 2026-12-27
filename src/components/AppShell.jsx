import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { useWorkspace } from '../context/WorkspaceContext'
import AuthDialog from './AuthDialog'
import Sidebar, { getNavItems } from './Sidebar'
import Toast from './Toast'
import Topbar from './Topbar'

export default function AppShell({
  pageTitle,
  saveStatus,
  showAnalysisToggle = false,
  analysisOpen = false,
  onToggleAnalysis,
  onNewDocument,
  children
}) {
  const { t, toast, backendStatus, retryConnection } = useWorkspace()
  const [collapsed, setCollapsed] = useState(false)
  const [authOpen, setAuthOpen] = useState(false)
  const navItems = getNavItems(t)

  const handleNewDocument = () => {
    if (onNewDocument) onNewDocument()
  }

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed(v => !v)}
        onNewDocument={handleNewDocument}
      />

      <div className="app-main-wrap">
        <Topbar
          pageTitle={pageTitle}
          saveStatus={saveStatus}
          showAnalysisToggle={showAnalysisToggle}
          analysisOpen={analysisOpen}
          onToggleAnalysis={onToggleAnalysis}
          onOpenAuth={() => setAuthOpen(true)}
        />

        {(backendStatus === 'offline' || backendStatus === 'db_unavailable') && (
          <div
            role="status"
            style={{
              padding: '8px 16px',
              background: 'var(--warning-subtle)',
              color: 'var(--warning)',
              borderBottom: '1px solid var(--border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexWrap: 'wrap',
              fontSize: '0.84rem'
            }}
          >
            <span>
              {backendStatus === 'db_unavailable'
                ? 'PostgreSQL belum terhubung. Draf tetap aman di perangkat ini dan akan tersimpan lokal.'
                : 'Server backend belum berjalan. Jalankan npm run dev:server agar penyimpanan database aktif.'}
            </span>
            <button type="button" className="btn btn-compact" onClick={retryConnection}>
              {t.analysis.retry}
            </button>
          </div>
        )}

        <main id="main-content" className="app-content">
          {children}
        </main>
      </div>

      <nav className="mobile-nav" aria-label="Navigasi ponsel">
        {navItems.map(({ key, to, label, Icon, end }) => (
          <NavLink
            key={key}
            to={to}
            end={end}
            onClick={key === 'new' ? handleNewDocument : undefined}
            className={({ isActive }) => `mobile-nav-link ${isActive ? 'is-active' : ''}`}
          >
            <Icon size={18} aria-hidden="true" />
            <span>{label.split(' ')[0]}</span>
          </NavLink>
        ))}
      </nav>

      <AuthDialog open={authOpen} onClose={() => setAuthOpen(false)} />
      <Toast toast={toast} />
    </div>
  )
}
