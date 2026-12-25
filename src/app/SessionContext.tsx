import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  grantStatus,
  type DemoGrant,
  type DocumentRecord,
  type GrantDurationHours,
  type GrantStatus,
  type ID,
  type MetricKey,
  type Reading,
  type RecipientRole,
  type Region,
  type Session,
  type VisitPack,
} from '../domain/models'
import type { DocumentDraft, ReadingDraftInput, ValidationErrors } from '../domain/validation'
import { FileStore } from '../data/fileStore'
import { makeSessionForProfile } from '../data/familyFixtures'
import {
  deletePackOp,
  grantAccessOp,
  openDocumentOp,
  openGrantOp,
  removeItemOp,
  resetSession,
  revokeGrantOp,
  saveDocumentOp,
  savePackOp,
  saveReadingOp,
  updateDocumentOp,
  updateReadingOp,
  type OpenDocumentPayload,
  type OpenGrantPayload,
} from '../data/repository'
import { useClock } from './ClockContext'
import { ProfileContext } from './profileStore'

export type SessionMode = 'sample' | 'empty'

export interface ToastItem {
  id: string
  message: string
  tone?: 'info' | 'success' | 'warning'
  actionLabel?: string
  actionTo?: string
}

export interface UploadModalConfig {
  open: boolean
  preselectedRegions?: Region[]
  preselectedCategory?: string
  useSampleOnOpen?: boolean
}

export interface ReadingModalConfig {
  open: boolean
  metric?: MetricKey
  editing?: Reading
}

export interface PackModalConfig {
  open: boolean
  initialRegionId?: Region
  initialCategoryId?: ID
  initialDocumentIds?: ID[]
  editingPack?: VisitPack
}

export interface SessionContextValue {
  session: Session
  mode: SessionMode
  fileStore: FileStore
  toasts: ToastItem[]
  dismissToast: (id: string) => void
  pushToast: (toast: Omit<ToastItem, 'id'>) => void

  // Repository operations
  reset: (mode: SessionMode) => void
  saveDocument: (
    draft: DocumentDraft,
    file?: File,
  ) => { ok: true; data: DocumentRecord } | { ok: false; errors: ValidationErrors }
  updateDocument: (
    id: ID,
    draft: DocumentDraft,
    file?: File,
  ) =>
    | { ok: true; data: { document: DocumentRecord; revokedGrantIds: ID[] } }
    | { ok: false; errors: ValidationErrors }
  openDocument: (id: ID) => OpenDocumentPayload | null
  saveReading: (
    draft: ReadingDraftInput,
  ) => { ok: true; data: Reading } | { ok: false; errors: ValidationErrors }
  updateReading: (
    id: ID,
    draft: ReadingDraftInput,
  ) =>
    | { ok: true; data: { reading: Reading; revokedGrantIds: ID[] } }
    | { ok: false; errors: ValidationErrors }
  removeItem: (
    kind: 'document' | 'reading',
    id: ID,
  ) =>
    | { ok: true; data: { revokedGrantIds: ID[]; removedPackIds: ID[] } }
    | { ok: false; errors: ValidationErrors }
  savePack: (
    name: string,
    documentIds: readonly ID[],
    readingIds: readonly ID[],
    existingPackId?: ID,
  ) => { ok: true; data: VisitPack } | { ok: false; errors: ValidationErrors }
  deletePack: (packId: ID) => { ok: true; data: ID } | { ok: false; errors: ValidationErrors }
  grantAccess: (
    packId: ID,
    recipient: string,
    role: RecipientRole,
    durationHours: GrantDurationHours,
  ) => { ok: true; data: DemoGrant } | { ok: false; errors: ValidationErrors }
  openGrant: (
    grantId: ID,
  ) => { payload: OpenGrantPayload | null; denied: boolean; status: GrantStatus | 'missing' }
  revokeGrant: (grantId: ID) => { ok: true; data: DemoGrant } | { ok: false; errors: ValidationErrors }

  // Cross-screen dialog triggers
  uploadModal: UploadModalConfig
  openUploadModal: (opts?: Omit<UploadModalConfig, 'open'>) => void
  closeUploadModal: () => void

  readingModal: ReadingModalConfig
  openReadingModal: (opts?: Omit<ReadingModalConfig, 'open'>) => void
  closeReadingModal: () => void

  packModal: PackModalConfig
  openPackModal: (opts?: Omit<PackModalConfig, 'open'>) => void
  closePackModal: () => void

  activePreviewGrantId: ID | null
  openRecipientPreview: (grantId: ID) => void
  closeRecipientPreview: () => void
  previewPayload: OpenGrantPayload | null
  previewDeniedStatus: 'revoked' | 'expired' | 'missing' | null
}

const SessionContext = createContext<SessionContextValue | null>(null)

export interface SessionProviderProps {
  initialMode?: SessionMode
  children: ReactNode
}

export function SessionProvider({ initialMode = 'sample', children }: SessionProviderProps) {
  const { nowMs, resetClock } = useClock()
  const profileCtx = useContext(ProfileContext)
  const activeProfileId = profileCtx?.activeProfileId ?? 'aarav'
  const [fileStore] = useState<FileStore>(() => new FileStore())

  const [mode, setMode] = useState<SessionMode>(initialMode)
  const [sessionsByProfile, setSessionsByProfile] = useState<Record<string, Session>>(() => ({
    aarav: resetSession(initialMode, fileStore),
    meera: makeSessionForProfile('meera', initialMode),
    kantilal: makeSessionForProfile('kantilal', initialMode),
  }))

  const session = useMemo<Session>(
    () => sessionsByProfile[activeProfileId] ?? { documents: [], readings: [], packs: [], grants: [], activity: [] },
    [sessionsByProfile, activeProfileId],
  )
  const sessionRef = useRef<Session>(session)
  const activeProfileIdRef = useRef<string>(activeProfileId)

  useEffect(() => {
    sessionRef.current = session
    activeProfileIdRef.current = activeProfileId
  }, [session, activeProfileId])

  const [toasts, setToasts] = useState<ToastItem[]>([])
  const toastSeqRef = useRef(0)

  const [uploadModal, setUploadModal] = useState<UploadModalConfig>({ open: false })
  const [readingModal, setReadingModal] = useState<ReadingModalConfig>({ open: false })
  const [packModal, setPackModal] = useState<PackModalConfig>({ open: false })

  const [activePreviewGrantId, setActivePreviewGrantId] = useState<ID | null>(null)
  const [previewPayload, setPreviewPayload] = useState<OpenGrantPayload | null>(null)
  const [previewDeniedStatus, setPreviewDeniedStatus] = useState<
    'revoked' | 'expired' | 'missing' | null
  >(null)

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const pushToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    toastSeqRef.current += 1
    const id = `toast-${toastSeqRef.current}`
    setToasts((prev) => [...prev.slice(-1), { ...toast, id }])
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 4500)
  }, [])

  const closeRecipientPreview = useCallback(() => {
    setActivePreviewGrantId(null)
    setPreviewPayload(null)
    setPreviewDeniedStatus(null)
  }, [])

  // Cleanup all object URLs on unmount
  useEffect(() => {
    return () => {
      fileStore.clear()
    }
  }, [fileStore])

  // Immediately evaluate active recipient preview whenever clock moves, grants change, or tab regains focus
  useEffect(() => {
    if (!activePreviewGrantId) return
    const check = () => {
      const g = sessionRef.current.grants.find((item) => item.id === activePreviewGrantId)
      if (!g) {
        setPreviewPayload(null)
        setPreviewDeniedStatus('missing')
        return
      }
      const st = grantStatus(g, nowMs)
      if (st !== 'active') {
        setPreviewPayload(null)
        setPreviewDeniedStatus(st)
      }
    }
    check()

    const g = session.grants.find((item) => item.id === activePreviewGrantId)
    let timer: number | undefined
    if (g && grantStatus(g, nowMs) === 'active') {
      const remaining = Date.parse(g.expiresAt) - nowMs
      if (Number.isFinite(remaining) && remaining > 0 && remaining <= 2_147_483_647) {
        timer = window.setTimeout(() => {
          setPreviewPayload(null)
          setPreviewDeniedStatus('expired')
        }, remaining)
      }
    }

    const onFocus = () => check()
    const onVisibility = () => {
      if (document.visibilityState === 'visible') check()
    }
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      if (timer !== undefined) window.clearTimeout(timer)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [activePreviewGrantId, nowMs, session.grants])

  const commit = useCallback((next: Session) => {
    const pid = activeProfileIdRef.current
    sessionRef.current = next
    setSessionsByProfile((prev) => ({ ...prev, [pid]: next }))
  }, [])

  const reset = useCallback(
    (nextMode: SessionMode) => {
      const pid = activeProfileIdRef.current
      const next =
        pid === 'aarav'
          ? resetSession(nextMode, fileStore)
          : makeSessionForProfile(pid, nextMode)
      if (pid === 'aarav') {
        setSessionsByProfile({
          aarav: next,
          meera: makeSessionForProfile('meera', nextMode),
          kantilal: makeSessionForProfile('kantilal', nextMode),
        })
      } else {
        setSessionsByProfile((prev) => ({ ...prev, [pid]: next }))
      }
      sessionRef.current = next
      setMode(nextMode)
      resetClock()
      setUploadModal({ open: false })
      setReadingModal({ open: false })
      setPackModal({ open: false })
      closeRecipientPreview()
      setToasts([])
    },
    [fileStore, resetClock, closeRecipientPreview],
  )

  const saveDocument = useCallback(
    (draft: DocumentDraft, file?: File) => {
      const res = saveDocumentOp(sessionRef.current, draft, fileStore, nowMs, file)
      if (res.ok) {
        commit(res.session)
        return { ok: true as const, data: res.data }
      }
      return { ok: false as const, errors: res.errors }
    },
    [fileStore, nowMs, commit],
  )

  const updateDocument = useCallback(
    (id: ID, draft: DocumentDraft, file?: File) => {
      const res = updateDocumentOp(sessionRef.current, id, draft, fileStore, nowMs, file)
      if (res.ok) {
        commit(res.session)
        if (
          activePreviewGrantId &&
          res.data.revokedGrantIds.includes(activePreviewGrantId)
        ) {
          setPreviewPayload(null)
          setPreviewDeniedStatus('revoked')
        }
        return { ok: true as const, data: res.data }
      }
      return { ok: false as const, errors: res.errors }
    },
    [fileStore, nowMs, commit, activePreviewGrantId],
  )

  const openDocument = useCallback(
    (id: ID) => {
      const res = openDocumentOp(sessionRef.current, id, fileStore, nowMs)
      if (res.payload) {
        commit(res.session)
      }
      return res.payload
    },
    [fileStore, nowMs, commit],
  )

  const saveReading = useCallback(
    (draft: ReadingDraftInput) => {
      const res = saveReadingOp(sessionRef.current, draft, nowMs)
      if (res.ok) {
        commit(res.session)
        return { ok: true as const, data: res.data }
      }
      return { ok: false as const, errors: res.errors }
    },
    [nowMs, commit],
  )

  const updateReading = useCallback(
    (id: ID, draft: ReadingDraftInput) => {
      const res = updateReadingOp(sessionRef.current, id, draft, nowMs)
      if (res.ok) {
        commit(res.session)
        if (
          activePreviewGrantId &&
          res.data.revokedGrantIds.includes(activePreviewGrantId)
        ) {
          setPreviewPayload(null)
          setPreviewDeniedStatus('revoked')
        }
        return { ok: true as const, data: res.data }
      }
      return { ok: false as const, errors: res.errors }
    },
    [nowMs, commit, activePreviewGrantId],
  )

  const removeItem = useCallback(
    (kind: 'document' | 'reading', id: ID) => {
      const res = removeItemOp(sessionRef.current, kind, id, fileStore, nowMs)
      if (res.ok) {
        commit(res.session)
        if (
          activePreviewGrantId &&
          res.data.revokedGrantIds.includes(activePreviewGrantId)
        ) {
          setPreviewPayload(null)
          setPreviewDeniedStatus('revoked')
        }
        return { ok: true as const, data: res.data }
      }
      return { ok: false as const, errors: res.errors }
    },
    [fileStore, nowMs, commit, activePreviewGrantId],
  )

  const savePack = useCallback(
    (
      name: string,
      documentIds: readonly ID[],
      readingIds: readonly ID[],
      existingPackId?: ID,
    ) => {
      const res = savePackOp(sessionRef.current, name, documentIds, readingIds, nowMs, existingPackId)
      if (res.ok) {
        commit(res.session)
        return { ok: true as const, data: res.data }
      }
      return { ok: false as const, errors: res.errors }
    },
    [nowMs, commit],
  )

  const deletePack = useCallback(
    (packId: ID) => {
      const res = deletePackOp(sessionRef.current, packId)
      if (res.ok) {
        commit(res.session)
        return { ok: true as const, data: res.data }
      }
      return { ok: false as const, errors: res.errors }
    },
    [commit],
  )

  const grantAccess = useCallback(
    (packId: ID, recipient: string, role: RecipientRole, durationHours: GrantDurationHours) => {
      const res = grantAccessOp(sessionRef.current, packId, recipient, role, durationHours, nowMs)
      if (res.ok) {
        commit(res.session)
        return { ok: true as const, data: res.data }
      }
      return { ok: false as const, errors: res.errors }
    },
    [nowMs, commit],
  )

  const openGrant = useCallback(
    (grantId: ID) => {
      const res = openGrantOp(sessionRef.current, grantId, nowMs)
      commit(res.session)
      return { payload: res.payload, denied: res.denied, status: res.status }
    },
    [nowMs, commit],
  )

  const revokeGrant = useCallback(
    (grantId: ID) => {
      const res = revokeGrantOp(sessionRef.current, grantId, nowMs)
      if (res.ok) {
        commit(res.session)
        if (activePreviewGrantId === grantId) {
          setPreviewPayload(null)
          setPreviewDeniedStatus('revoked')
        }
        return { ok: true as const, data: res.data }
      }
      return { ok: false as const, errors: res.errors }
    },
    [nowMs, commit, activePreviewGrantId],
  )

  const openRecipientPreview = useCallback(
    (grantId: ID) => {
      const res = openGrantOp(sessionRef.current, grantId, nowMs)
      commit(res.session)
      setActivePreviewGrantId(grantId)
      if (res.payload && !res.denied) {
        setPreviewPayload(res.payload)
        setPreviewDeniedStatus(null)
      } else {
        setPreviewPayload(null)
        setPreviewDeniedStatus(
          res.status === 'expired' || res.status === 'revoked' ? res.status : 'missing',
        )
      }
    },
    [nowMs, commit],
  )

  const openUploadModal = useCallback((opts?: Omit<UploadModalConfig, 'open'>) => {
    setUploadModal({ open: true, ...opts })
  }, [])
  const closeUploadModal = useCallback(() => setUploadModal({ open: false }), [])

  const openReadingModal = useCallback((opts?: Omit<ReadingModalConfig, 'open'>) => {
    setReadingModal({ open: true, ...opts })
  }, [])
  const closeReadingModal = useCallback(() => setReadingModal({ open: false }), [])

  const openPackModal = useCallback((opts?: Omit<PackModalConfig, 'open'>) => {
    setPackModal({ open: true, ...opts })
  }, [])
  const closePackModal = useCallback(() => setPackModal({ open: false }), [])

  const value = useMemo<SessionContextValue>(
    () => ({
      session,
      mode,
      fileStore,
      toasts,
      dismissToast,
      pushToast,
      reset,
      saveDocument,
      updateDocument,
      openDocument,
      saveReading,
      updateReading,
      removeItem,
      savePack,
      deletePack,
      grantAccess,
      openGrant,
      revokeGrant,
      uploadModal,
      openUploadModal,
      closeUploadModal,
      readingModal,
      openReadingModal,
      closeReadingModal,
      packModal,
      openPackModal,
      closePackModal,
      activePreviewGrantId,
      openRecipientPreview,
      closeRecipientPreview,
      previewPayload,
      previewDeniedStatus,
    }),
    [
      session,
      mode,
      fileStore,
      toasts,
      dismissToast,
      pushToast,
      reset,
      saveDocument,
      updateDocument,
      openDocument,
      saveReading,
      updateReading,
      removeItem,
      savePack,
      deletePack,
      grantAccess,
      openGrant,
      revokeGrant,
      uploadModal,
      openUploadModal,
      closeUploadModal,
      readingModal,
      openReadingModal,
      closeReadingModal,
      packModal,
      openPackModal,
      closePackModal,
      activePreviewGrantId,
      openRecipientPreview,
      closeRecipientPreview,
      previewPayload,
      previewDeniedStatus,
    ],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext)
  if (!ctx) {
    throw new Error('useSession must be used inside SessionProvider')
  }
  return ctx
}
