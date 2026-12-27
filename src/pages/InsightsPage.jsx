import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AppShell from '../components/AppShell'
import { EmptyState, ErrorState, LoadingState } from '../components/StatusStates'
import { useWorkspace } from '../context/WorkspaceContext'
import { api } from '../services/apiClient'

export default function InsightsPage({ onStartNew }) {
  const { backendStatus, prefs, t } = useWorkspace()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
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
      const res = await api.analytics()
      setData(res)
    } catch (err) {
      setError(err.message || 'Gagal memuat wawasan.')
    } finally {
      setLoading(false)
    }
  }, [backendStatus])

  useEffect(() => {
    load()
  }, [load])

  const locale = prefs.uiLanguage === 'en' ? 'en-US' : 'id-ID'
  const maxCatCount = Math.max(1, ...(data?.categoryBreakdown?.map(c => c.count) || [1]))

  return (
    <AppShell pageTitle={t.insights.title} onNewDocument={onStartNew}>
      <div className="page-container">
        <div className="page-header">
          <div>
            <h1 className="page-title">{t.insights.title}</h1>
            <p className="page-subtitle">{t.insights.subtitle}</p>
          </div>
        </div>

        {loading ? (
          <LoadingState label={t.analysis.loadingLabel} />
        ) : error ? (
          <ErrorState message={error} retryLabel={t.analysis.retry} onRetry={load} />
        ) : !data?.hasData ? (
          <EmptyState
            title={t.insights.emptyTitle}
            description={t.insights.emptyDesc}
            actionLabel={t.insights.startWriting}
            onAction={() => navigate('/')}
          />
        ) : (
          <>
            <div className="insights-summary">
              <div className="metric-block">
                <div className="metric-label">{t.insights.totalDocs}</div>
                <div className="metric-value">{data.summary.documentCount}</div>
              </div>
              <div className="metric-block">
                <div className="metric-label">{t.insights.totalChecks}</div>
                <div className="metric-value">{data.summary.totalChecks}</div>
              </div>
              <div className="metric-block">
                <div className="metric-label">{t.insights.avgScore}</div>
                <div className="metric-value">{data.summary.averageScore}</div>
              </div>
              <div className="metric-block">
                <div className="metric-label">{t.insights.latestScore}</div>
                <div className="metric-value">{data.summary.latestScore}</div>
              </div>
            </div>

            <div className="insights-columns">
              <section>
                <h2 className="section-heading">{t.insights.categoryHeading}</h2>
                {data.categoryBreakdown.map(item => (
                  <div key={item.type} className="bar-row">
                    <span>{t.analysis.categories[item.type] || item.type}</span>
                    <div className="bar-track" aria-hidden="true">
                      <div className="bar-fill" style={{ width: `${(item.count / maxCatCount) * 100}%` }} />
                    </div>
                    <span className="score-meta" style={{ textAlign: 'right' }}>{item.count}</span>
                  </div>
                ))}
              </section>

              <section>
                <h2 className="section-heading">{t.insights.trendHeading}</h2>
                <ul className="record-list">
                  {data.recentScores.map(item => (
                    <li key={item.id} className="record-row">
                      <div style={{ minWidth: 0 }}>
                        <div className="record-title" style={{ fontSize: '0.98rem' }}>{item.title}</div>
                        <div className="record-meta">
                          {new Date(item.createdAt).toLocaleDateString(locale, { dateStyle: 'medium' })} · {item.issueCount} {t.history.issuesLabel}
                        </div>
                      </div>
                      <span className="score-value" style={{ fontSize: '1.25rem' }}>{item.score}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </>
        )}
      </div>
    </AppShell>
  )
}
