import { Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AppShell from '../components/AppShell'
import { EmptyState, ErrorState, LoadingState } from '../components/StatusStates'
import { useWorkspace } from '../context/WorkspaceContext'
import { api } from '../services/apiClient'

export default function HistoryPage({ onOpenHistory, onStartNew }) {
  const { backendStatus, prefs, t, notify } = useWorkspace()
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    if (backendStatus !== 'ready') {
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const data = await api.listHistory()
      setItems(data.items || [])
    } catch (err) {
      setError(err.message || 'Gagal memuat riwayat.')
    } finally {
      setLoading(false)
    }
  }, [backendStatus])

  useEffect(() => {
    load()
  }, [load])

  async function handleDelete(id) {
    try {
      await api.deleteHistory(id)
      setItems(prev => prev.filter(item => item.id !== id))
      notify('Riwayat dihapus.')
    } catch (err) {
      notify(err.message || 'Gagal menghapus riwayat.', 'error')
    }
  }

  function handleOpen(item) {
    if (item.documentId) {
      navigate(`/documents/${item.documentId}`)
      return
    }
    if (onOpenHistory) onOpenHistory(item)
    navigate('/')
  }

  const locale = prefs.uiLanguage === 'en' ? 'en-US' : 'id-ID'

  return (
    <AppShell pageTitle={t.history.title} onNewDocument={onStartNew}>
      <div className="page-container">
        <div className="page-header">
          <div>
            <h1 className="page-title">{t.history.title}</h1>
            <p className="page-subtitle">{t.history.subtitle}</p>
          </div>
        </div>

        {loading ? (
          <LoadingState label={t.analysis.loadingLabel} />
        ) : error ? (
          <ErrorState message={error} retryLabel={t.analysis.retry} onRetry={load} />
        ) : items.length === 0 ? (
          <EmptyState
            title={t.history.emptyTitle}
            description={t.history.emptyDesc}
            actionLabel={t.insights.startWriting}
            onAction={() => navigate('/')}
          />
        ) : (
          <ul className="record-list">
            {items.map(item => (
              <li key={item.id} className="record-row">
                <button
                  type="button"
                  className="record-main"
                  onClick={() => handleOpen(item)}
                >
                  <span className="record-title">
                    {item.document?.title || item.checkedText.slice(0, 52)}
                  </span>
                  <span className="record-meta">
                    {new Date(item.createdAt).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' })} ·{' '}
                    {t.history.scorePrefix} {item.score}/100 · {item.issueCount} {t.history.issuesLabel} · {item.wordCount} {t.editor.words}
                  </span>
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`${t.history.deleteAction} ${item.document?.title || ''}`}
                  onClick={() => handleDelete(item.id)}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  )
}
