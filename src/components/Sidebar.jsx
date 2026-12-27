import { BarChart3, Check, FilePlus2, Files, History, PanelLeftClose, PanelLeftOpen, Settings } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useWorkspace } from '../context/WorkspaceContext'

export function getNavItems(t) {
  return [
    { key: 'new', to: '/', label: t.nav.newDoc, Icon: FilePlus2, end: true },
    { key: 'documents', to: '/documents', label: t.nav.documents, Icon: Files },
    { key: 'history', to: '/history', label: t.nav.history, Icon: History },
    { key: 'insights', to: '/insights', label: t.nav.insights, Icon: BarChart3 },
    { key: 'settings', to: '/settings', label: t.nav.settings, Icon: Settings }
  ]
}

export default function Sidebar({ collapsed, onToggleCollapse, onNewDocument }) {
  const { t } = useWorkspace()
  const items = getNavItems(t)

  return (
    <aside className={`sidebar ${collapsed ? 'is-collapsed' : ''}`} aria-label="Navigasi utama">
      <div className="sidebar-header">
        {!collapsed && (
          <NavLink to="/" className="sidebar-brand" onClick={onNewDocument}>
            <span className="brand-mark" aria-hidden="true">
              <Check size={16} strokeWidth={2.6} />
            </span>
            <span>{t.appName}</span>
          </NavLink>
        )}
        <button
          type="button"
          className="icon-btn"
          onClick={onToggleCollapse}
          aria-expanded={!collapsed}
          aria-label={collapsed ? t.nav.expandSidebar : t.nav.collapseSidebar}
          title={collapsed ? t.nav.expandSidebar : t.nav.collapseSidebar}
        >
          {collapsed ? <PanelLeftOpen size={18} aria-hidden="true" /> : <PanelLeftClose size={18} aria-hidden="true" />}
        </button>
      </div>

      <nav className="sidebar-nav">
        {items.map(({ key, to, label, Icon, end }) => (
          <NavLink
            key={key}
            to={to}
            end={end}
            onClick={key === 'new' ? onNewDocument : undefined}
            className={({ isActive }) => `sidebar-link ${isActive ? 'is-active' : ''}`}
            title={collapsed ? label : undefined}
          >
            <Icon size={18} aria-hidden="true" />
            {!collapsed && <span>{label}</span>}
            {collapsed && <span className="sr-only">{label}</span>}
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}
