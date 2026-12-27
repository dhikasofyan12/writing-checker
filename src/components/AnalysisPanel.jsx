import { Check, Copy, RotateCw, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useWorkspace } from '../context/WorkspaceContext'
import { EmptyState, ErrorState, LoadingState } from './StatusStates'

export default function AnalysisPanel({
  analysis,
  currentText = '',
  status,
  error,
  isStale,
  onCheck,
  onFocusEditor,
  onApplySuggestion,
  onDismissSuggestion,
  onApplyAllCorrected
}) {
  const { t, prefs, notify } = useWorkspace()
  const [activeTab, setActiveTab] = useState('suggestions')
  const [categoryFilter, setCategoryFilter] = useState('All')

  const suggestions = analysis?.suggestions || []

  const categories = useMemo(() => {
    const counts = new Map()
    for (const s of suggestions) {
      counts.set(s.type, (counts.get(s.type) || 0) + 1)
    }
    return [...counts.entries()]
  }, [suggestions])

  const filteredSuggestions = useMemo(() => {
    if (categoryFilter === 'All') return suggestions
    return suggestions.filter(s => s.type === categoryFilter)
  }, [categoryFilter, suggestions])

  async function copyCorrected() {
    if (!analysis?.correctedText) return
    try {
      await navigator.clipboard.writeText(analysis.correctedText)
      notify(t.editor.copied)
    } catch {
      notify(t.editor.copyError, 'error')
    }
  }

  if (status === 'loading') {
    return (
      <aside className="analysis-pane" aria-label={t.analysis.title}>
        <LoadingState label={t.analysis.loadingLabel} />
      </aside>
    )
  }

  if (status === 'error') {
    return (
      <aside className="analysis-pane" aria-label={t.analysis.title}>
        <ErrorState
          message={error}
          safeHint={t.analysis.errorSafe}
          retryLabel={t.analysis.retry}
          onRetry={onCheck}
        />
      </aside>
    )
  }

  if (!analysis || status === 'empty') {
    return (
      <aside className="analysis-pane" aria-label={t.analysis.title}>
        <EmptyState
          title={t.analysis.emptyTitle}
          description={t.analysis.emptyDesc}
          actionLabel={t.analysis.emptyAction}
          onAction={onFocusEditor}
        />
      </aside>
    )
  }

  return (
    <aside className="analysis-pane" aria-label={t.analysis.title}>
      <div className="score-header">
        <div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>
            {t.analysis.scoreLabel}
          </div>
          <div className="score-value">{analysis.score}<span style={{ fontSize: '1rem', color: 'var(--text-secondary)' }}>/100</span></div>
          <p className="score-meta">{t.analysis.scoreMethod}</p>
        </div>

        <div style={{ textAlign: 'right' }}>
          <button type="button" className="btn btn-compact" onClick={onCheck}>
            <RotateCw size={14} aria-hidden="true" />
            <span>{t.analysis.recheck}</span>
          </button>
          <div className="score-meta" style={{ marginTop: '6px' }}>
            {t.analysis.engineUsed}: {analysis.actualModel || analysis.requestedModel}
          </div>
        </div>
      </div>

      {isStale && (
        <div
          role="status"
          style={{
            padding: '8px 12px',
            borderRadius: '6px',
            background: 'var(--warning-subtle)',
            color: 'var(--warning)',
            fontSize: '0.82rem'
          }}
        >
          {t.analysis.staleNotice}
        </div>
      )}

      {analysis.requestedModel && analysis.actualModel && analysis.requestedModel !== analysis.actualModel && (
        <div className="state-error" role="status">
          {prefs.uiLanguage === 'en'
            ? 'The selected service was unavailable. Local rules produced this analysis.'
            : 'Layanan yang dipilih tidak tersedia. Analisis ini menggunakan aturan lokal.'}
        </div>
      )}

      <div className="tab-strip" role="tablist" aria-label={t.analysis.title}>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'suggestions'}
          className={`tab-btn ${activeTab === 'suggestions' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('suggestions')}
        >
          {t.analysis.tabs.suggestions} ({suggestions.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'tone'}
          className={`tab-btn ${activeTab === 'tone' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('tone')}
        >
          {t.analysis.tabs.tone}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'corrected'}
          className={`tab-btn ${activeTab === 'corrected' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('corrected')}
        >
          {t.analysis.tabs.corrected}
        </button>
      </div>

      {activeTab === 'suggestions' && (
        <>
          {suggestions.length === 0 ? (
            <EmptyState title={t.analysis.cleanTitle} description={t.analysis.cleanDesc} />
          ) : (
            <>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                <button
                  type="button"
                  className={`tab-btn ${categoryFilter === 'All' ? 'is-active' : ''}`}
                  onClick={() => setCategoryFilter('All')}
                >
                  {t.analysis.categories.All} ({suggestions.length})
                </button>
                {categories.map(([cat, count]) => (
                  <button
                    key={cat}
                    type="button"
                    className={`tab-btn ${categoryFilter === cat ? 'is-active' : ''}`}
                    onClick={() => setCategoryFilter(cat)}
                  >
                    {t.analysis.categories[cat] || cat} ({count})
                  </button>
                ))}
              </div>

              <ul className="suggestion-list">
                {filteredSuggestions.map(item => {
                  const isStyle = item.type === 'Clarity' || item.type === 'Structure' || item.type === 'Tone'
                  const canReplace =
                    !isStale &&
                    item.status === 'open' &&
                    item.replacementText !== undefined &&
                    item.replacementText !== item.originalText &&
                    Number.isInteger(item.startOffset) &&
                    Number.isInteger(item.endOffset) &&
                    item.startOffset >= 0 &&
                    item.endOffset > item.startOffset &&
                    item.endOffset <= currentText.length &&
                    currentText.slice(item.startOffset, item.endOffset) === item.originalText

                  return (
                    <li key={item.id} className="suggestion-item">
                      <div className="suggestion-head">
                        <span className={`suggestion-type ${isStyle ? 'is-clarity' : ''}`}>
                          {t.analysis.categories[item.type] || item.type}
                        </span>
                        {item.status !== 'open' && (
                          <span className="score-meta">
                            {item.status === 'applied' ? t.analysis.appliedBadge : t.analysis.dismissedBadge}
                          </span>
                        )}
                      </div>

                      <div className="suggestion-diff">
                        {item.originalText && (
                          <span className="suggestion-original">{item.originalText}</span>
                        )}
                        {item.replacementText !== item.originalText && (
                          <span className="suggestion-replacement">{item.replacementText}</span>
                        )}
                      </div>

                      <p className="suggestion-explanation">{item.explanation}</p>

                      {item.status === 'open' && (
                        <div className="suggestion-actions">
                          {canReplace && (
                            <button
                              type="button"
                              className="btn btn-compact"
                              onClick={() => onApplySuggestion(item)}
                            >
                              <Check size={14} aria-hidden="true" />
                              <span>{t.analysis.apply}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-compact btn-ghost"
                            onClick={() => onDismissSuggestion(item)}
                          >
                            <X size={14} aria-hidden="true" />
                            <span>{t.analysis.dismiss}</span>
                          </button>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </>
      )}

      {activeTab === 'tone' && (
        <div className="tone-block">
          <div className="tone-label">{t.analysis.toneDetected}</div>
          <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.25rem', marginBottom: '6px', textTransform: 'capitalize' }}>
            {t.editor.tones[analysis.tone] || analysis.tone}
          </div>
          <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
            {analysis.toneSummary}
          </p>
        </div>
      )}

      {activeTab === 'corrected' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="corrected-box">
            {analysis.correctedText || t.analysis.noCorrectionsNeeded}
          </div>
          <div className="suggestion-actions">
            <button
              type="button"
              className="btn btn-compact"
              onClick={copyCorrected}
              disabled={!analysis.correctedText}
            >
              <Copy size={14} aria-hidden="true" />
              <span>{t.analysis.copyCorrected}</span>
            </button>
            <button
              type="button"
              className="btn btn-primary btn-compact"
              onClick={onApplyAllCorrected}
              disabled={isStale || !analysis.correctedText || analysis.correctedText === analysis.checkedText}
            >
              <Check size={14} aria-hidden="true" />
              <span>{t.analysis.applyAllCorrected}</span>
            </button>
          </div>
        </div>
      )}
    </aside>
  )
}
