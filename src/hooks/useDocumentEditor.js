import { useCallback, useEffect, useRef, useState } from 'react'
import { useWorkspace } from '../context/WorkspaceContext'
import { api } from '../services/apiClient'

const DRAFT_STORAGE_KEY = 'wc-unsaved-draft-v2'
const draftKey = id => `${DRAFT_STORAGE_KEY}:${id || 'new'}`

function createBlankDraft(prefs) {
  return {
    id: null,
    title: '',
    content: '',
    language: prefs.checkLanguage || 'id-ID',
    tone: prefs.writingTone || 'neutral',
    model: prefs.preferredModel || 'local-rules-v1',
    strictMode: Boolean(prefs.strictMode)
  }
}

export function useDocumentEditor(documentIdFromRoute = null) {
  const { prefs, backendStatus, notify } = useWorkspace()
  const [draft, setDraft] = useState(() => {
    if (documentIdFromRoute) return createBlankDraft(prefs)
    try {
      const saved = JSON.parse(localStorage.getItem(draftKey(null)) || localStorage.getItem(DRAFT_STORAGE_KEY))
      if (saved && typeof saved.content === 'string') {
        return { ...createBlankDraft(prefs), ...saved }
      }
    } catch {
      // Ignore invalid local storage draft.
    }
    return createBlankDraft(prefs)
  })

  const [saveStatus, setSaveStatus] = useState('saved') // 'saved' | 'saving' | 'unsaved' | 'local' | 'error'
  const [loadingDoc, setLoadingDoc] = useState(Boolean(documentIdFromRoute))
  const [docLoadError, setDocLoadError] = useState('')

  const [checkStatus, setCheckStatus] = useState('empty') // 'empty' | 'loading' | 'success' | 'error'
  const [checkError, setCheckError] = useState('')
  const [analysis, setAnalysis] = useState(null)
  const [isStale, setIsStale] = useState(false)
  const [undoStack, setUndoStack] = useState([])

  const abortRef = useRef(null)
  const loadAbortRef = useRef(null)
  const dirtyRef = useRef(Boolean(draft.dirty))
  const revisionRef = useRef(0)
  const loadSequenceRef = useRef(0)
  const checkSequenceRef = useRef(0)
  const savePromiseRef = useRef(null)
  const saveAgainRef = useRef(false)
  const sessionRef = useRef(0)
  const draftRef = useRef(draft)
  draftRef.current = draft

  useEffect(() => () => {
    loadSequenceRef.current++
    checkSequenceRef.current++
    loadAbortRef.current?.abort()
    abortRef.current?.abort()
  }, [])

  // Keep local fallback draft synced so user text is never lost on refresh or offline mode.
  useEffect(() => {
    try {
      localStorage.setItem(draftKey(draft.id), JSON.stringify({ ...draft, dirty: dirtyRef.current }))
    } catch {
      // Ignore quota errors.
    }
  }, [draft])

  const loadDocumentById = useCallback(async id => {
    if (!id) return
    sessionRef.current++
    revisionRef.current++
    checkSequenceRef.current++
    abortRef.current?.abort()
    loadAbortRef.current?.abort()
    const loadController = new AbortController()
    loadAbortRef.current = loadController
    const sequence = ++loadSequenceRef.current
    setLoadingDoc(true)
    setDocLoadError('')
    try {
      const data = await api.getDocument(id, loadController.signal)
      if (sequence !== loadSequenceRef.current) return
      const doc = data.document
      let nextDraft = {
        id: doc.id,
        title: doc.title || '',
        content: doc.content || '',
        language: doc.language || prefs.checkLanguage,
        tone: doc.tone || prefs.writingTone,
        model: prefs.preferredModel || 'local-rules-v1',
        strictMode: Boolean(prefs.strictMode)
      }
      let recoveredDirtyDraft = false
      try {
        const local = JSON.parse(localStorage.getItem(draftKey(doc.id)) || localStorage.getItem(DRAFT_STORAGE_KEY))
        if (local?.dirty && local.id === doc.id && typeof local.content === 'string') {
          nextDraft = local
          recoveredDirtyDraft = true
        }
      } catch {
        // Ignore invalid local recovery data.
      }
      setDraft(nextDraft)
      const latestCheck = doc.checkResults?.[0] || null
      if (latestCheck) {
        setAnalysis(latestCheck)
        setCheckStatus('success')
        setIsStale(latestCheck.checkedText !== nextDraft.content)
      } else {
        setAnalysis(null)
        setCheckStatus('empty')
        setIsStale(false)
      }
      setUndoStack([])
      dirtyRef.current = recoveredDirtyDraft
      setSaveStatus(recoveredDirtyDraft ? 'unsaved' : 'saved')
    } catch (err) {
      if (sequence !== loadSequenceRef.current) return
      setDocLoadError(err.message || 'Gagal memuat dokumen.')
    } finally {
      if (sequence === loadSequenceRef.current) setLoadingDoc(false)
    }
  }, [prefs.checkLanguage, prefs.preferredModel, prefs.strictMode, prefs.writingTone])

  useEffect(() => {
    if (documentIdFromRoute && backendStatus === 'ready') {
      loadDocumentById(documentIdFromRoute)
    } else if (!documentIdFromRoute) {
      loadAbortRef.current?.abort()
      loadSequenceRef.current++
      setLoadingDoc(false)
      setDocLoadError('')
    } else if (backendStatus === 'offline' || backendStatus === 'db_unavailable') {
      setLoadingDoc(false)
      setDocLoadError('Dokumen tidak dapat dimuat saat server atau database tidak tersedia.')
    }
  }, [documentIdFromRoute, backendStatus, loadDocumentById])

  const updateField = useCallback((patch, markContentChanged = false) => {
    revisionRef.current++
    setDraft(prev => ({ ...prev, ...patch }))
    dirtyRef.current = true
    setSaveStatus(backendStatus === 'ready' ? 'unsaved' : 'local')
    if (markContentChanged) {
      setIsStale(prev => (analysis ? true : prev))
    }
  }, [analysis, backendStatus])

  const saveDocument = useCallback(async (silent = false) => {
    if (backendStatus !== 'ready') {
      setSaveStatus('local')
      if (!silent) notify('Tersimpan lokal karena server database belum terhubung.')
      return null
    }

    if (savePromiseRef.current) {
      saveAgainRef.current = true
      return savePromiseRef.current
    }

    setSaveStatus('saving')
    const session = sessionRef.current
    const task = (async () => {
      try {
        const snapshot = draftRef.current
        const revision = revisionRef.current
        const payload = { title: snapshot.title, content: snapshot.content, language: snapshot.language, tone: snapshot.tone }
        const res = snapshot.id
          ? await api.updateDocument(snapshot.id, payload)
          : await api.createDocument(payload)

        const saved = res.document
        if (session === sessionRef.current) {
          draftRef.current = {
            ...draftRef.current,
            id: saved.id,
            ...(revisionRef.current === revision ? { title: saved.title } : {})
          }
          setDraft(prev => prev.id && prev.id !== saved.id ? prev : ({ ...prev, id: saved.id, ...(revisionRef.current === revision ? { title: saved.title } : {}) }))
          if (revisionRef.current === revision) {
            dirtyRef.current = false
            setSaveStatus('saved')
            if (!silent) notify('Dokumen disimpan.')
          } else {
            dirtyRef.current = true
            setSaveStatus('unsaved')
            saveAgainRef.current = true
          }
        }
        return saved
      } catch (err) {
        if (session === sessionRef.current) setSaveStatus('error')
        if (!silent) notify(err.message || 'Gagal menyimpan dokumen.', 'error')
        return null
      }
    })()
    savePromiseRef.current = task
    try {
      return await task
    } finally {
      savePromiseRef.current = null
      if (saveAgainRef.current) {
        saveAgainRef.current = false
        queueMicrotask(() => saveDocument(true))
      }
    }
  }, [backendStatus, draft.content, draft.id, draft.language, draft.title, draft.tone, notify])

  // Debounced autosave when connected to PostgreSQL and document already exists or has meaningful text.
  useEffect(() => {
    if (!dirtyRef.current || backendStatus !== 'ready') return undefined
    if (!draft.id && draft.content.trim().length < 12) return undefined
    const timer = setTimeout(() => {
      saveDocument(true)
    }, 1800)
    return () => clearTimeout(timer)
  }, [draft.content, draft.title, draft.language, draft.tone, draft.id, backendStatus, saveDocument])

  const runCheck = useCallback(async () => {
    if (!draft.content.trim()) {
      setCheckStatus('error')
      setCheckError('Teks masih kosong. Tulis atau tempel naskah terlebih dahulu.')
      return
    }

    if (abortRef.current) abortRef.current.abort()
    const controller = new AbortController()
    abortRef.current = controller
    const sequence = ++checkSequenceRef.current
    const checkedText = draft.content

    setCheckStatus('loading')
    setCheckError('')

    try {
      const res = await api.checkWriting(
        {
          documentId: draft.id,
          title: draft.title,
          text: draft.content,
          language: draft.language,
          tone: draft.tone,
          model: draft.model,
          strictMode: draft.strictMode,
          uiLanguage: prefs.uiLanguage
        },
        controller.signal
      )

      const result = res.checkResult
      if (sequence !== checkSequenceRef.current || draftRef.current.content !== checkedText) return
      if (result?.documentId && !draft.id) {
        setDraft(prev => ({ ...prev, id: result.documentId }))
      }
      setAnalysis(result)
      setCheckStatus('success')
      setIsStale(false)
      setUndoStack([])
      if (res.persisted) {
        dirtyRef.current = false
        setSaveStatus('saved')
      }
    } catch (err) {
      if (sequence !== checkSequenceRef.current) return
      if (err?.code === 'ABORTED') return
      setCheckStatus('error')
      setCheckError(err.message || 'Gagal memeriksa tulisan.')
    }
  }, [draft.content, draft.id, draft.language, draft.model, draft.strictMode, draft.title, draft.tone, prefs.uiLanguage])

  const applySuggestion = useCallback(async suggestion => {
    if (isStale || !analysis) return
    const start = suggestion.startOffset
    const end = suggestion.endOffset
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start || end > draft.content.length) return
    if (draft.content.slice(start, end) !== suggestion.originalText) {
      setIsStale(true)
      return
    }

    const previousContent = draft.content
    const previousAnalysis = analysis
    const shift = suggestion.replacementText.length - (end - start)
    const nextContent =
      draft.content.slice(0, start) + suggestion.replacementText + draft.content.slice(end)

    const nextSuggestions = analysis.suggestions.map(item => {
      if (item.id === suggestion.id) {
        return { ...item, status: 'applied' }
      }
      if (typeof item.startOffset === 'number' && item.startOffset >= end) {
        return {
          ...item,
          startOffset: item.startOffset + shift,
          endOffset: item.endOffset + shift
        }
      }
      return item
    })

    setUndoStack(prev => [...prev.slice(-14), { content: previousContent, analysis: previousAnalysis }])
    revisionRef.current++
    setDraft(prev => ({ ...prev, content: nextContent }))
    setAnalysis({ ...analysis, suggestions: nextSuggestions, checkedText: nextContent })
    dirtyRef.current = true
    setSaveStatus(backendStatus === 'ready' ? 'unsaved' : 'local')

    if (backendStatus === 'ready' && suggestion.id && !String(suggestion.id).startsWith('transient-')) {
      api.updateSuggestion(suggestion.id, 'applied').catch(err => {
        notify(err.message || 'Saran diterapkan lokal, tetapi statusnya gagal disimpan.', 'error')
      })
    }
  }, [analysis, backendStatus, draft.content, isStale, notify])

  const dismissSuggestion = useCallback(async suggestion => {
    if (!analysis) return
    setAnalysis(prev => ({
      ...prev,
      suggestions: prev.suggestions.map(s => (s.id === suggestion.id ? { ...s, status: 'dismissed' } : s))
    }))
    if (backendStatus === 'ready' && suggestion.id && !String(suggestion.id).startsWith('transient-')) {
      api.updateSuggestion(suggestion.id, 'dismissed').catch(err => {
        notify(err.message || 'Saran disembunyikan lokal, tetapi statusnya gagal disimpan.', 'error')
      })
    }
  }, [analysis, backendStatus, notify])

  const applyAllCorrected = useCallback(() => {
    if (!analysis?.correctedText || isStale) return
    revisionRef.current++
    setUndoStack(prev => [...prev.slice(-14), { content: draft.content, analysis }])
    setDraft(prev => ({ ...prev, content: analysis.correctedText }))
    setAnalysis(prev => ({
      ...prev,
      checkedText: prev.correctedText,
      suggestions: prev.suggestions.map(s => (s.status === 'open' ? { ...s, status: 'applied' } : s))
    }))
    dirtyRef.current = true
    setSaveStatus(backendStatus === 'ready' ? 'unsaved' : 'local')
  }, [analysis, backendStatus, draft.content, isStale])

  const undoLastApply = useCallback(() => {
    if (undoStack.length === 0) return
    revisionRef.current++
    dirtyRef.current = true
    setSaveStatus(backendStatus === 'ready' ? 'unsaved' : 'local')
    const last = undoStack[undoStack.length - 1]
    setUndoStack(prev => prev.slice(0, -1))
    setDraft(prev => ({ ...prev, content: last.content }))
    setAnalysis(last.analysis)
    setIsStale(false)
  }, [backendStatus, undoStack])

  const resetToNew = useCallback(() => {
    sessionRef.current++
    revisionRef.current++
    loadSequenceRef.current++
    checkSequenceRef.current++
    if (abortRef.current) abortRef.current.abort()
    const blank = createBlankDraft(prefs)
    setDraft(blank)
    setAnalysis(null)
    setCheckStatus('empty')
    setCheckError('')
    setIsStale(false)
    setUndoStack([])
    dirtyRef.current = false
    setSaveStatus('saved')
    try {
      localStorage.removeItem(draftKey(null))
    } catch {
      // Ignore storage errors.
    }
  }, [prefs])

  const loadFromHistoryItem = useCallback(item => {
    sessionRef.current++
    revisionRef.current++
    checkSequenceRef.current++
    abortRef.current?.abort()
    setDraft({
      id: item.documentId || null,
      title: item.document?.title || '',
      content: item.checkedText || '',
      language: item.language || prefs.checkLanguage,
      tone: item.tone || prefs.writingTone,
      model: item.requestedModel || prefs.preferredModel,
      strictMode: Boolean(prefs.strictMode)
    })
    setAnalysis(item)
    setCheckStatus('success')
    setCheckError('')
    setIsStale(false)
    setUndoStack([])
    dirtyRef.current = false
    setSaveStatus('saved')
  }, [prefs.checkLanguage, prefs.preferredModel, prefs.strictMode, prefs.writingTone])

  return {
    draft,
    updateField,
    saveDocument,
    saveStatus,
    loadingDoc,
    docLoadError,
    checkStatus,
    checkError,
    analysis,
    isStale,
    canUndo: undoStack.length > 0,
    runCheck,
    applySuggestion,
    dismissSuggestion,
    applyAllCorrected,
    undoLastApply,
    resetToNew,
    loadFromHistoryItem,
    reloadDocument: () => loadDocumentById(documentIdFromRoute)
  }
}
