import { Plus, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AppShell from '../components/AppShell'
import ConfirmationDialog from '../components/ConfirmationDialog'
import { EmptyState, ErrorState, LoadingState } from '../components/StatusStates'
import { useWorkspace } from '../context/WorkspaceContext'
import { api } from '../services/apiClient'

export default function DocumentsPage({ onStartNew }) {
  const { backendStatus, prefs, t, notify } = useWorkspace()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [pendingDelete, setPendingDelete] = useState(null)

  const load = useCallback(async (search = '') => {
    if (backendStatus !== 'ready') {
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const data = await api.listDocuments({ q: search })
      setItems(data.items || [])
    } catch (err) {
      setError(err.message || 'Gagal memuat dokumen.')
    } finally {
      setLoading(false)
    }
  }, [backendStatus])

  useEffect(() => {
    const timer = setTimeout(() => {
      load(query)
    }, 200)
    return () => clearTimeout(timer)
  }, [query, load])

  async function handleDelete() {
    if (!pendingDelete) return
    const target = pendingDelete
    setPendingDelete(null)
    try {
      await api.deleteDocument(target.id)
      setItems(prev => prev.filter(doc => doc.id !== target.id))
      notify('Dokumen dihapus.')
    } catch (err) {
      notify(err.message || 'Gagal menghapus dokumen.', 'error')
    }
  }

  function handleNew() {
    if (onStartNew) onStartNew()
    navigate('/')
  }

  const locale = prefs.uiLanguage === 'en' ? 'en-US' : 'id-ID'

  return (
    <AppShell pageTitle={t.documents.title} onNewDocument={onStartNew}>
      <div className="page-container">
        <div className="page-header">
          <div>
            <h1 className="page-title">{t.documents.title}</h1>
            <p className="page-subtitle">{t.documents.subtitle}</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={handleNew}>
            <Plus size={16} aria-hidden="true" />
            <span>{t.documents.newBtn}</span>
          </button>
        </div>

        <div style={{ marginBottom: '20px' }}>
          <label htmlFor="doc-search" className="sr-only">{t.documents.searchPlaceholder}</label>
          <input
            id="doc-search"
            type="search"
            className="field-input"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder={t.documents.searchPlaceholder}
          />
        </div>

        {loading ? (
          <LoadingState label={t.analysis.loadingLabel} />
        ) : error ? (
          <ErrorState message={error} retryLabel={t.analysis.retry} onRetry={() => load(query)} />
        ) : items.length === 0 ? (
          <EmptyState
            title={query ? t.documents.emptyFilteredTitle : t.documents.emptyTitle}
            description={query ? t.documents.emptyFilteredDesc : t.documents.emptyDesc}
            actionLabel={query ? undefined : t.documents.newBtn}
            onAction={query ? undefined : handleNew}
          />
        ) : (
          <ul className="record-list">
            {items.map(doc => (
              <li key={doc.id} className="record-row">
                <button
                  type="button"
                  className="record-main"
                  onClick={() => navigate(`/documents/${doc.id}`)}
                >
                  <span className="record-title">{doc.title}</span>
                  <span className="record-meta">
                    {new Date(doc.updatedAt).toLocaleDateString(locale, { dateStyle: 'medium' })} · {doc.wordCount} {t.editor.words} ·{' '}
                    {doc.latestScore !== null && doc.latestScore !== undefined
                      ? `${t.history.scorePrefix} ${doc.latestScore}`
                      : t.documents.noScore}
                  </span>
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`${t.documents.deleteAction} ${doc.title}`}
                  onClick={() => setPendingDelete(doc)}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmationDialog
        open={Boolean(pendingDelete)}
        title={t.documents.confirmDeleteTitle}
        description={t.documents.confirmDeleteDesc}
        confirmLabel={t.documents.confirm}
        cancelLabel={t.documents.cancel}
        danger
        onCancel={() => setPendingDelete(null)}
        onConfirm={handleDelete}
      />
    </AppShell>
  )
}
