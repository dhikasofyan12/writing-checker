import { useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import AnalysisPanel from '../components/AnalysisPanel'
import AppShell from '../components/AppShell'
import { ErrorState, LoadingState } from '../components/StatusStates'
import WritingEditor from '../components/WritingEditor'
import { useWorkspace } from '../context/WorkspaceContext'
import { useDocumentEditor } from '../hooks/useDocumentEditor'

export default function WorkspacePage({ editorState: sharedEditorState = null }) {
  const { id } = useParams()
  const { t } = useWorkspace()
  const localEditorState = useDocumentEditor(sharedEditorState ? null : id)
  const editor = sharedEditorState || localEditorState
  const editorRef = useRef(null)
  const [analysisOpenMobile, setAnalysisOpenMobile] = useState(true)

  const focusEditor = () => {
    editorRef.current?.focus()
  }

  return (
    <AppShell
      pageTitle={editor.draft.title || t.topbar.untitled}
      saveStatus={editor.saveStatus}
      showAnalysisToggle
      analysisOpen={analysisOpenMobile}
      onToggleAnalysis={() => setAnalysisOpenMobile(v => !v)}
      onNewDocument={editor.resetToNew}
    >
      {editor.loadingDoc ? (
        <LoadingState label={t.analysis.loadingLabel} />
      ) : editor.docLoadError ? (
        <div className="page-container">
          <ErrorState
            message={editor.docLoadError}
            retryLabel={t.analysis.retry}
            onRetry={editor.reloadDocument}
          />
        </div>
      ) : (
        <div className="workspace">
          <h1 className="sr-only">{editor.draft.title || t.topbar.untitled}</h1>
          <WritingEditor
            editorRef={editorRef}
            draft={editor.draft}
            onFieldChange={editor.updateField}
            onSave={editor.saveDocument}
            onCheck={editor.runCheck}
            onUndo={editor.undoLastApply}
            onClear={editor.resetToNew}
            canUndo={editor.canUndo}
            checking={editor.checkStatus === 'loading'}
            saving={editor.saveStatus === 'saving'}
            analysis={editor.analysis}
            isStale={editor.isStale}
          />

          <div className={`analysis-drawer ${analysisOpenMobile ? 'is-open' : ''}`}>
            <AnalysisPanel
              analysis={editor.analysis}
              currentText={editor.draft.content}
              status={editor.checkStatus}
              error={editor.checkError}
              isStale={editor.isStale}
              onCheck={editor.runCheck}
              onFocusEditor={focusEditor}
              onApplySuggestion={editor.applySuggestion}
              onDismissSuggestion={editor.dismissSuggestion}
              onApplyAllCorrected={editor.applyAllCorrected}
            />
          </div>
        </div>
      )}
    </AppShell>
  )
}
