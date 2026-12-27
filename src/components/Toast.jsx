export default function Toast({ toast }) {
  if (!toast) return null
  return (
    <div
      className={`toast ${toast.variant === 'error' ? 'is-error' : ''}`}
      role="status"
      aria-live="polite"
    >
      {toast.message}
    </div>
  )
}
