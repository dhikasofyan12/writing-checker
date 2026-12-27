import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { TRANSLATIONS } from '../i18n/translations'
import { api, getAuthToken, setAuthToken } from '../services/apiClient'

const LOCAL_PREFS_KEY = 'wc-prefs-v2'
const DEFAULT_PREFS = {
  name: '',
  uiLanguage: 'id',
  checkLanguage: 'id-ID',
  writingTone: 'neutral',
  theme: 'light',
  editorFontSize: 17,
  preferredModel: 'local-rules-v1',
  strictMode: false
}

function readLocalPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem(LOCAL_PREFS_KEY))
    return raw ? { ...DEFAULT_PREFS, ...raw } : DEFAULT_PREFS
  } catch {
    return DEFAULT_PREFS
  }
}

const WorkspaceContext = createContext(null)

export function WorkspaceProvider({ children }) {
  const [prefs, setPrefs] = useState(readLocalPrefs)
  const [user, setUser] = useState(null)
  const [models, setModels] = useState([])
  const [languages, setLanguages] = useState([])
  const [languagesLoading, setLanguagesLoading] = useState(true)
  const [backendStatus, setBackendStatus] = useState('connecting') // 'ready' | 'db_unavailable' | 'offline' | 'connecting'
  const [toast, setToast] = useState(null)

  const notify = useCallback((message, variant = 'info') => {
    setToast({ id: Date.now(), message, variant })
  }, [])

  useEffect(() => {
    if (!toast) return undefined
    const timer = setTimeout(() => setToast(null), 3500)
    return () => clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    function handleAuthExpired() {
      setAuthToken('')
      setUser(null)
      notify('Sesi berakhir. Silakan buka akun untuk masuk kembali.', 'error')
    }
    window.addEventListener('wc:auth-expired', handleAuthExpired)
    return () => window.removeEventListener('wc:auth-expired', handleAuthExpired)
  }, [notify])

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(prefs))
    } catch {
      // Ignore storage errors.
    }
    const resolvedTheme = prefs.theme === 'system'
      ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : prefs.theme
    document.documentElement.dataset.theme = resolvedTheme
    document.documentElement.lang = prefs.uiLanguage === 'en' ? 'en' : 'id'
    document.documentElement.style.setProperty('--editor-size', `${prefs.editorFontSize}px`)
  }, [prefs])

  const loadMetadata = useCallback(async () => {
    setLanguagesLoading(true)
    const [modelsRes, langsRes] = await Promise.allSettled([api.models(), api.languages()])
    if (modelsRes.status === 'fulfilled' && Array.isArray(modelsRes.value?.models)) {
      setModels(modelsRes.value.models)
    } else {
      setModels([{ id: 'local-rules-v1', name: 'Editorial Rules (Offline)', kind: 'rule-engine', languages: ['id-ID', 'en-US', 'en-GB', 'auto'] }])
    }

    if (langsRes.status === 'fulfilled' && Array.isArray(langsRes.value?.languages)) {
      setLanguages(langsRes.value.languages)
    } else {
      setLanguages([
        { name: 'Bahasa Indonesia', longCode: 'id-ID' },
        { name: 'English (US)', longCode: 'en-US' },
        { name: 'English (UK)', longCode: 'en-GB' }
      ])
    }
    setLanguagesLoading(false)
  }, [])

  const applyServerSession = useCallback(payload => {
    if (payload?.token) setAuthToken(payload.token)
    if (payload?.user) setUser(payload.user)
    if (payload?.settings) {
      setPrefs(prev => ({
        ...prev,
        name: payload.user?.name ?? prev.name,
        uiLanguage: payload.settings.uiLanguage || prev.uiLanguage,
        checkLanguage: payload.settings.checkLanguage || prev.checkLanguage,
        writingTone: payload.settings.writingTone || prev.writingTone,
        theme: payload.settings.theme || prev.theme,
        editorFontSize: payload.settings.editorFontSize || prev.editorFontSize,
        preferredModel: payload.settings.preferredModel || prev.preferredModel,
        strictMode: Boolean(payload.settings.strictMode)
      }))
    }
    setBackendStatus('ready')
  }, [])

  const initSession = useCallback(async () => {
    setBackendStatus('connecting')
    await loadMetadata()

    try {
      const existingToken = getAuthToken()
      if (existingToken) {
        try {
          const data = await api.me()
          applyServerSession(data)
          return
        } catch (err) {
          if (err.status === 401) {
            setAuthToken('')
          } else {
            throw err
          }
        }
      }
      const created = await api.createWorkspace()
      applyServerSession(created)
    } catch (err) {
      if (err?.code === 'DATABASE_UNAVAILABLE' || err?.status === 503) {
        setBackendStatus('db_unavailable')
      } else {
        setBackendStatus('offline')
      }
    }
  }, [applyServerSession, loadMetadata])

  useEffect(() => {
    initSession()
  }, [initSession])

  const updatePrefs = useCallback(async patch => {
    setPrefs(prev => ({ ...prev, ...patch }))
    if (backendStatus !== 'ready' || !getAuthToken()) return { ok: true, localOnly: true }
    try {
      const updated = await api.updateSettings(patch)
      if (updated?.user) setUser(updated.user)
      return { ok: true }
    } catch (err) {
      return { ok: false, error: err.message }
    }
  }, [backendStatus])

  const login = useCallback(async credentials => {
    const data = await api.login(credentials)
    applyServerSession(data)
    return data
  }, [applyServerSession])

  const loginDemo = useCallback(async () => {
    const result = await api.demoLogin()
    applyServerSession(result)
    return result
  }, [applyServerSession])

  const register = useCallback(async credentials => {
    const data = await api.register(credentials)
    applyServerSession(data)
    return data
  }, [applyServerSession])

  const switchToNewWorkspace = useCallback(async () => {
    setAuthToken('')
    setUser(null)
    const created = await api.createWorkspace()
    applyServerSession(created)
    return created
  }, [applyServerSession])

  const t = useMemo(() => TRANSLATIONS[prefs.uiLanguage === 'en' ? 'en' : 'id'], [prefs.uiLanguage])

  const value = useMemo(() => ({
    prefs,
    updatePrefs,
    user,
    models,
    languages,
    languagesLoading,
    backendStatus,
    retryConnection: initSession,
    login,
    loginDemo,
    register,
    switchToNewWorkspace,
    t,
    toast,
    notify
  }), [
    prefs,
    updatePrefs,
    user,
    models,
    languages,
    languagesLoading,
    backendStatus,
    initSession,
    login,
    loginDemo,
    register,
    switchToNewWorkspace,
    t,
    toast,
    notify
  ])

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext)
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider')
  return ctx
}
