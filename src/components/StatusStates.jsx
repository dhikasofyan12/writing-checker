import { AlertCircle, FileText, RotateCw } from 'lucide-react'

export function EmptyState({ title, description, actionLabel, onAction }) {
  return (
    <div className="state-box">
      <FileText size={24} aria-hidden="true" />
      <p className="state-title">{title}</p>
      {description && <p className="state-desc">{description}</p>}
      {actionLabel && onAction && (
        <button type="button" className="btn btn-compact" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  )
}

export function LoadingState({ label }) {
  return (
    <div className="state-box" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <p className="state-desc">{label}</p>
    </div>
  )
}

export function ErrorState({ message, safeHint, retryLabel, onRetry }) {
  return (
    <div className="state-error" role="alert">
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}>
        <AlertCircle size={18} aria-hidden="true" />
        <span>{message}</span>
      </div>
      {safeHint && <span style={{ fontSize: '0.84rem' }}>{safeHint}</span>}
      {onRetry && (
        <button type="button" className="btn btn-compact" onClick={onRetry}>
          <RotateCw size={14} aria-hidden="true" />
          <span>{retryLabel}</span>
        </button>
      )}
    </div>
  )
}
