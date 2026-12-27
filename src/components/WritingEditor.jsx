import { Check, ClipboardPaste, Copy, Save, Trash2, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { useWorkspace } from '../context/WorkspaceContext'
import ConfirmationDialog from './ConfirmationDialog'
import { LanguageSelector, ModelSelector } from './Selectors'

function countWords(text) {
  return (text.trim().match(/\S+/g) || []).length
}

function InlineHighlightPreview({ text, suggestions }) {
  const { t } = useWorkspace()
  const active = [...suggestions]
    .filter(s => s.status !== 'dismissed' && Number.isInteger(s.startOffset) && Number.isInteger(s.endOffset) &&
      s.startOffset >= 0 && s.endOffset >= s.startOffset && s.endOffset <= text.length)
    .sort((a, b) => a.startOffset - b.startOffset)

  if (active.length === 0) return null

  const nodes = []
  let cursor = 0
  for (const item of active) {
    if (item.startOffset < cursor || item.endOffset > text.length) continue
    if (item.startOffset > cursor) {
      nodes.push(text.slice(cursor, item.startOffset))
    }
    const isStyle = item.type === 'Clarity' || item.type === 'Structure' || item.type === 'Tone'
    const className = [
      'mark-issue',
      isStyle ? 'is-style' : '',
      item.status === 'applied' ? 'is-applied' : ''
    ].filter(Boolean).join(' ')

    nodes.push(
      <mark key={item.id || `${item.startOffset}-${item.type}`} className={className} title={item.explanation}>
        {text.slice(item.startOffset, item.endOffset)}
      </mark>
    )
    cursor = item.endOffset
  }
  if (cursor < text.length) {
    nodes.push(text.slice(cursor))
  }

  return (
    <div className="inline-highlight-box">
      <div className="inline-highlight-label">{t.editor.highlightHeading}</div>
      <div className="inline-highlight-text">{nodes}</div>
    </div>
  )
}

export default function WritingEditor({
  editorRef,
  draft,
  onFieldChange,
  onSave,
  onCheck,
  onUndo,
  onClear,
  canUndo,
  checking,
  saving,
  analysis,
  isStale
}) {
  const { t, notify } = useWorkspace()
  const [confirmClear, setConfirmClear] = useState(false)

  const words = countWords(draft.content)
  const chars = draft.content.length

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(draft.content)
      notify(t.editor.copied)
    } catch {
      notify(t.editor.copyError, 'error')
    }
  }

  async function handlePaste() {
    try {
      const clip = await navigator.clipboard.readText()
      if (!clip) return
      const spacer = draft.content && !draft.content.endsWith('\n') && !draft.content.endsWith(' ') ? '\n' : ''
      onFieldChange({ content: draft.content + spacer + clip }, true)
      notify(t.editor.pasted)
    } catch {
      notify(t.editor.pasteError, 'error')
    }
  }

  function handleKeyDown(e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault()
      onSave()
    } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault()
      if (!checking && draft.content.trim()) onCheck()
    }
  }

  return (
    <section className="editor-pane" onKeyDown={handleKeyDown}>
      <div className="editor-toolbar">
        <div className="toolbar-group">
          <LanguageSelector
            compact
            value={draft.language}
            onChange={language => onFieldChange({ language }, false)}
          />

          <select
            aria-label={t.editor.toneLabel}
            className="field-select field-select-inline"
            value={draft.tone}
            onChange={e => onFieldChange({ tone: e.target.value }, false)}
          >
            {Object.entries(t.editor.tones).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>

          <ModelSelector
            compact
            value={draft.model}
            onChange={model => onFieldChange({ model }, false)}
          />

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.84rem', padding: '0 4px' }}>
            <input
              type="checkbox"
              checked={draft.strictMode}
              onChange={e => onFieldChange({ strictMode: e.target.checked }, false)}
            />
            <span>{t.editor.strictMode}</span>
          </label>
        </div>

        <div className="toolbar-group">
          <button
            type="button"
            className="btn btn-compact"
            onClick={() => onSave()}
            disabled={saving}
          >
            <Save size={15} aria-hidden="true" />
            <span>{t.editor.saveAction}</span>
          </button>

          <button
            type="button"
            className="btn btn-primary btn-compact"
            onClick={onCheck}
            disabled={checking || !draft.content.trim()}
          >
            <Check size={15} aria-hidden="true" />
            <span>{checking ? t.editor.checkingAction : t.editor.checkAction}</span>
          </button>
        </div>
      </div>

      <div className="editor-scroll">
        <div className="editor-sheet">
          <label htmlFor="doc-title" className="sr-only">{t.editor.titlePlaceholder}</label>
          <input
            id="doc-title"
            className="doc-title-input"
            value={draft.title}
            placeholder={t.editor.titlePlaceholder}
            onChange={e => onFieldChange({ title: e.target.value }, false)}
          />

          <label htmlFor="doc-body" className="sr-only">{t.editor.bodyAria}</label>
          <textarea
            id="doc-body"
            ref={editorRef}
            className="doc-textarea"
            value={draft.content}
            disabled={checking}
            placeholder={t.editor.bodyPlaceholder}
            onChange={e => onFieldChange({ content: e.target.value }, true)}
          />

          <div className="editor-footer">
            <div className="word-counter">
              {words} {t.editor.words}, {chars} {t.editor.chars}
              <span style={{ marginLeft: '12px', opacity: 0.8 }}>{t.editor.shortcutHint}</span>
            </div>

            <div className="toolbar-group">
              {canUndo && (
                <button type="button" className="btn btn-compact" onClick={onUndo}>
                  <Undo2 size={14} aria-hidden="true" />
                  <span>{t.editor.undoAction}</span>
                </button>
              )}
              <button type="button" className="btn btn-compact" onClick={handlePaste} disabled={checking}>
                <ClipboardPaste size={14} aria-hidden="true" />
                <span>{t.editor.pasteAction}</span>
              </button>
              <button type="button" className="btn btn-compact" onClick={handleCopy} disabled={!draft.content}>
                <Copy size={14} aria-hidden="true" />
                <span>{t.editor.copyAction}</span>
              </button>
              <button
                type="button"
                className="btn btn-compact"
                onClick={() => {
                  if (draft.content.trim().length > 20) setConfirmClear(true)
                  else onClear()
                }}
                disabled={!draft.content && !draft.title}
              >
                <Trash2 size={14} aria-hidden="true" />
                <span>{t.editor.clearAction}</span>
              </button>
            </div>
          </div>

          {!isStale && analysis?.suggestions?.length > 0 && (
            <InlineHighlightPreview text={draft.content} suggestions={analysis.suggestions} />
          )}
        </div>
      </div>

      <ConfirmationDialog
        open={confirmClear}
        title={t.editor.clearAction}
        description={t.documents.confirmDeleteDesc}
        confirmLabel={t.editor.clearAction}
        cancelLabel={t.documents.cancel}
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          setConfirmClear(false)
          onClear()
        }}
      />
    </section>
  )
}
