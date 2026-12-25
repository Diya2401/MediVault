import {
  grantStatus,
  type Activity,
  type DemoGrant,
  type DocumentRecord,
  type GrantDurationHours,
  type GrantStatus,
  type ID,
  type Instant,
  type PublicReading,
  type Reading,
  type RecipientRole,
  type Region,
  type Session,
  type VisitPack,
} from '../domain/models'
import { listByRegion as selectByRegion, stripReadingNote } from '../domain/selectors'
import {
  deduplicateRegions,
  resolveCategory,
  validateDocumentDraft,
  validateReadingDraft,
  validateUploadedFile,
  type DocumentDraft,
  type ReadingDraftInput,
  type ValidationErrors,
} from '../domain/validation'
import { FileStore } from './fileStore'
import { makeSession } from './fixtures'

export type RepoResult<T> =
  | { ok: true; session: Session; data: T }
  | { ok: false; session: Session; errors: ValidationErrors }

export interface OpenDocumentPayload {
  document: DocumentRecord
  previewUrl?: string
  fileName?: string
  mimeType?: string
  fileSize?: number
}

export interface OpenGrantPayload {
  grant: DemoGrant
  status: GrantStatus
  documents: DocumentRecord[]
  readings: PublicReading[]
}

const ALLOWED_DURATIONS = new Set<GrantDurationHours>([2, 24, 168])

function toInstant(nowMs: number): Instant {
  return new Date(nowMs).toISOString().replace(/\.\d{3}Z$/, 'Z')
}

function nextOpaqueId(prefix: string, usedIds: Set<ID>): ID {
  let n = 1
  while (usedIds.has(`${prefix}${n}`)) {
    n += 1
  }
  return `${prefix}${n}`
}

function appendActivity(
  activity: readonly Activity[],
  at: Instant,
  actor: Activity['actor'],
  action: Activity['action'],
  targetType: Activity['targetType'],
  targetId: ID,
): Activity[] {
  const used = new Set(activity.map((a) => a.id))
  const entry: Activity = {
    id: nextOpaqueId('a', used),
    at,
    actor,
    action,
    targetType,
    targetId,
  }
  return [entry, ...activity]
}

function revokeGrantsForItem(
  grants: readonly DemoGrant[],
  activity: readonly Activity[],
  kind: 'document' | 'reading',
  id: ID,
  nowMs: number,
): { grants: DemoGrant[]; activity: Activity[]; revokedIds: ID[] } {
  const nowIso = toInstant(nowMs)
  const revokedIds: ID[] = []
  let nextActivity = [...activity]

  const nextGrants = grants.map((g) => {
    const references =
      kind === 'document' ? g.documentIds.includes(id) : g.readingIds.includes(id)
    if (references && grantStatus(g, nowMs) === 'active') {
      revokedIds.push(g.id)
      nextActivity = appendActivity(nextActivity, nowIso, 'patient', 'revoke', 'grant', g.id)
      return { ...g, revokedAt: nowIso }
    }
    return g
  })

  return { grants: nextGrants, activity: nextActivity, revokedIds }
}

export function resetSession(mode: 'empty' | 'sample', fileStore: FileStore): Session {
  fileStore.clear()
  return makeSession(mode)
}

export function saveDocumentOp(
  session: Session,
  draft: DocumentDraft,
  fileStore: FileStore,
  nowMs: number,
  file?: File,
): RepoResult<DocumentRecord> {
  const errors = validateDocumentDraft(draft)
  if (file) {
    const fileErr = validateUploadedFile(file)
    if (fileErr) errors.file = fileErr
  }
  if (Object.keys(errors).length > 0) {
    return { ok: false, session, errors }
  }

  const usedDocIds = new Set(session.documents.map((d) => d.id))
  const usedCatIds = new Set(session.documents.map((d) => d.categoryId))
  const { categoryId, categoryName } = resolveCategory(
    draft.categoryName,
    session.documents,
    () => nextOpaqueId('c', usedCatIds),
  )

  const docId = nextOpaqueId('d', usedDocIds)
  let fileKey: ID | undefined
  if (file) {
    fileKey = `f-${docId}`
    fileStore.put(fileKey, file)
  }

  const record: DocumentRecord = {
    id: docId,
    title: draft.title.trim(),
    documentDate: draft.documentDate,
    type: draft.type,
    regionIds: deduplicateRegions(draft.regionIds),
    categoryId,
    categoryName,
    provider: draft.provider?.trim() || undefined,
    summary: draft.summary?.trim() || undefined,
    review: draft.review,
    source: file ? 'local-file' : draft.source ?? 'fixture',
    fileKey,
    createdAt: toInstant(nowMs),
  }

  return {
    ok: true,
    session: {
      ...session,
      documents: [...session.documents, record],
    },
    data: record,
  }
}

export function updateDocumentOp(
  session: Session,
  id: ID,
  draft: DocumentDraft,
  fileStore: FileStore,
  nowMs: number,
  replacementFile?: File,
): RepoResult<{ document: DocumentRecord; revokedGrantIds: ID[] }> {
  const existing = session.documents.find((d) => d.id === id)
  if (!existing) {
    return { ok: false, session, errors: { id: 'Document not found.' } }
  }
  const errors = validateDocumentDraft(draft)
  if (replacementFile) {
    const fileErr = validateUploadedFile(replacementFile)
    if (fileErr) errors.file = fileErr
  }
  if (Object.keys(errors).length > 0) {
    return { ok: false, session, errors }
  }

  const usedCatIds = new Set(session.documents.map((d) => d.categoryId))
  const { categoryId, categoryName } = resolveCategory(
    draft.categoryName,
    session.documents,
    () => nextOpaqueId('c', usedCatIds),
  )

  let fileKey = existing.fileKey
  let source = existing.source
  if (replacementFile) {
    if (existing.fileKey) fileStore.remove(existing.fileKey)
    fileKey = `f-${existing.id}-${nowMs}`
    fileStore.put(fileKey, replacementFile)
    source = 'local-file'
  }

  const updated: DocumentRecord = {
    ...existing,
    title: draft.title.trim(),
    documentDate: draft.documentDate,
    type: draft.type,
    regionIds: deduplicateRegions(draft.regionIds),
    categoryId,
    categoryName,
    provider: draft.provider?.trim() || undefined,
    summary: draft.summary?.trim() || undefined,
    review: draft.review,
    source,
    fileKey,
  }

  const { grants, activity, revokedIds } = revokeGrantsForItem(
    session.grants,
    session.activity,
    'document',
    id,
    nowMs,
  )

  return {
    ok: true,
    session: {
      ...session,
      documents: session.documents.map((d) => (d.id === id ? updated : d)),
      grants,
      activity,
    },
    data: { document: updated, revokedGrantIds: revokedIds },
  }
}

export function openDocumentOp(
  session: Session,
  id: ID,
  fileStore: FileStore,
  nowMs: number,
): { session: Session; payload: OpenDocumentPayload | null } {
  const doc = session.documents.find((d) => d.id === id)
  if (!doc) {
    return { session, payload: null }
  }
  const file = fileStore.getFile(doc.fileKey)
  const previewUrl = fileStore.getPreviewUrl(doc.fileKey)
  const activity = appendActivity(session.activity, toInstant(nowMs), 'patient', 'open', 'document', id)
  return {
    session: { ...session, activity },
    payload: {
      document: doc,
      previewUrl,
      fileName: file?.name,
      mimeType: file?.type,
      fileSize: file?.size,
    },
  }
}

export function listByRegionOp(
  session: Session,
  regionId: Region,
  categoryId?: ID,
): DocumentRecord[] {
  return selectByRegion(session.documents, regionId, categoryId)
}

export function saveReadingOp(
  session: Session,
  draft: ReadingDraftInput,
  nowMs: number,
): RepoResult<Reading> {
  const validated = validateReadingDraft(draft, nowMs)
  if (!validated.ok) {
    return { ok: false, session, errors: validated.errors }
  }
  const usedIds = new Set(session.readings.map((r) => r.id))
  const nowIso = toInstant(nowMs)
  const reading: Reading = {
    ...validated.data,
    id: nextOpaqueId('m', usedIds),
    source: 'manual',
    createdAt: nowIso,
  }
  return {
    ok: true,
    session: {
      ...session,
      readings: [...session.readings, reading],
    },
    data: reading,
  }
}

export function updateReadingOp(
  session: Session,
  id: ID,
  draft: ReadingDraftInput,
  nowMs: number,
): RepoResult<{ reading: Reading; revokedGrantIds: ID[] }> {
  const existing = session.readings.find((r) => r.id === id)
  if (!existing) {
    return { ok: false, session, errors: { id: 'Reading not found.' } }
  }
  const validated = validateReadingDraft(draft, nowMs)
  if (!validated.ok) {
    return { ok: false, session, errors: validated.errors }
  }

  // Keep original ID and createdAt on edits
  const updated: Reading = {
    ...validated.data,
    id: existing.id,
    source: 'manual',
    createdAt: existing.createdAt,
  }

  const { grants, activity, revokedIds } = revokeGrantsForItem(
    session.grants,
    session.activity,
    'reading',
    id,
    nowMs,
  )

  return {
    ok: true,
    session: {
      ...session,
      readings: session.readings.map((r) => (r.id === id ? updated : r)),
      grants,
      activity,
    },
    data: { reading: updated, revokedGrantIds: revokedIds },
  }
}

export function removeItemOp(
  session: Session,
  kind: 'document' | 'reading',
  id: ID,
  fileStore: FileStore,
  nowMs: number,
): RepoResult<{ revokedGrantIds: ID[]; removedPackIds: ID[] }> {
  if (kind === 'document') {
    const doc = session.documents.find((d) => d.id === id)
    if (!doc) return { ok: false, session, errors: { id: 'Document not found.' } }
    if (doc.fileKey) fileStore.remove(doc.fileKey)
  } else {
    const reading = session.readings.find((r) => r.id === id)
    if (!reading) return { ok: false, session, errors: { id: 'Reading not found.' } }
  }

  const { grants, activity, revokedIds } = revokeGrantsForItem(
    session.grants,
    session.activity,
    kind,
    id,
    nowMs,
  )

  const removedPackIds: ID[] = []
  const packs: VisitPack[] = []
  for (const pack of session.packs) {
    const nextDocIds =
      kind === 'document' ? pack.documentIds.filter((dId) => dId !== id) : pack.documentIds
    const nextReadingIds =
      kind === 'reading' ? pack.readingIds.filter((rId) => rId !== id) : pack.readingIds
    if (nextDocIds.length === 0 && nextReadingIds.length === 0) {
      removedPackIds.push(pack.id)
    } else {
      packs.push({ ...pack, documentIds: nextDocIds, readingIds: nextReadingIds })
    }
  }

  return {
    ok: true,
    session: {
      ...session,
      documents: kind === 'document' ? session.documents.filter((d) => d.id !== id) : session.documents,
      readings: kind === 'reading' ? session.readings.filter((r) => r.id !== id) : session.readings,
      packs,
      grants,
      activity,
    },
    data: { revokedGrantIds: revokedIds, removedPackIds },
  }
}

export function savePackOp(
  session: Session,
  name: string,
  documentIds: readonly ID[],
  readingIds: readonly ID[],
  nowMs: number,
  existingPackId?: ID,
): RepoResult<VisitPack> {
  const errors: ValidationErrors = {}
  const trimmedName = name.trim()
  if (!trimmedName) errors.name = 'Enter a name for this visit pack.'

  const validDocSet = new Set(session.documents.map((d) => d.id))
  const validReadingSet = new Set(session.readings.map((r) => r.id))

  const dedupDocs = Array.from(new Set(documentIds))
  const dedupReadings = Array.from(new Set(readingIds))

  if (dedupDocs.some((id) => !validDocSet.has(id))) {
    errors.documentIds = 'One or more selected documents no longer exist.'
  }
  if (dedupReadings.some((id) => !validReadingSet.has(id))) {
    errors.readingIds = 'One or more selected readings no longer exist.'
  }
  if (dedupDocs.length === 0 && dedupReadings.length === 0) {
    errors.items = 'Select at least one document or reading before saving.'
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, session, errors }
  }

  if (existingPackId) {
    const existing = session.packs.find((p) => p.id === existingPackId)
    if (!existing) {
      return { ok: false, session, errors: { id: 'Visit pack not found.' } }
    }
    const updated: VisitPack = {
      ...existing,
      name: trimmedName,
      documentIds: dedupDocs,
      readingIds: dedupReadings,
    }
    // Note: existing grants hold copied ID snapshots and are never expanded or altered here
    return {
      ok: true,
      session: {
        ...session,
        packs: session.packs.map((p) => (p.id === existingPackId ? updated : p)),
      },
      data: updated,
    }
  }

  const usedIds = new Set(session.packs.map((p) => p.id))
  const pack: VisitPack = {
    id: nextOpaqueId('p', usedIds),
    name: trimmedName,
    documentIds: dedupDocs,
    readingIds: dedupReadings,
    createdAt: toInstant(nowMs),
  }

  return {
    ok: true,
    session: {
      ...session,
      packs: [pack, ...session.packs],
    },
    data: pack,
  }
}

export function deletePackOp(session: Session, packId: ID): RepoResult<ID> {
  if (!session.packs.some((p) => p.id === packId)) {
    return { ok: false, session, errors: { id: 'Visit pack not found.' } }
  }
  return {
    ok: true,
    session: {
      ...session,
      packs: session.packs.filter((p) => p.id !== packId),
    },
    data: packId,
  }
}

export function grantAccessOp(
  session: Session,
  packId: ID,
  recipient: string,
  role: RecipientRole,
  durationHours: GrantDurationHours,
  nowMs: number,
): RepoResult<DemoGrant> {
  const errors: ValidationErrors = {}
  const pack = session.packs.find((p) => p.id === packId)
  if (!pack) errors.packId = 'Visit pack not found.'
  const trimmedRecipient = recipient.trim()
  if (!trimmedRecipient) errors.recipient = 'Enter a fictional recipient name.'
  if (!ALLOWED_DURATIONS.has(durationHours)) {
    errors.durationHours = 'Choose 2 hours, 1 day or 7 days.'
  }
  if (pack && pack.documentIds.length === 0 && pack.readingIds.length === 0) {
    errors.items = 'Cannot share an empty visit pack.'
  }
  if (Object.keys(errors).length > 0 || !pack) {
    return { ok: false, session, errors }
  }

  const usedIds = new Set(session.grants.map((g) => g.id))
  const createdAt = toInstant(nowMs)
  const expiresAt = toInstant(nowMs + durationHours * 3_600_000)
  const grant: DemoGrant = {
    id: nextOpaqueId('g', usedIds),
    packId: pack.id,
    recipient: trimmedRecipient,
    role,
    // Copy approved ID arrays so future pack edits never widen this grant
    documentIds: [...pack.documentIds],
    readingIds: [...pack.readingIds],
    createdAt,
    expiresAt,
  }

  const activity = appendActivity(session.activity, createdAt, 'patient', 'grant', 'grant', grant.id)

  return {
    ok: true,
    session: {
      ...session,
      grants: [grant, ...session.grants],
      activity,
    },
    data: grant,
  }
}

export function openGrantOp(
  session: Session,
  grantId: ID,
  nowMs: number,
): { session: Session; payload: OpenGrantPayload | null; denied: boolean; status: GrantStatus | 'missing' } {
  const nowIso = toInstant(nowMs)
  const grant = session.grants.find((g) => g.id === grantId)
  if (!grant) {
    const activity = appendActivity(
      session.activity,
      nowIso,
      'demo-recipient',
      'deny',
      'grant',
      grantId,
    )
    return { session: { ...session, activity }, payload: null, denied: true, status: 'missing' }
  }

  const status = grantStatus(grant, nowMs)
  if (status !== 'active') {
    const activity = appendActivity(
      session.activity,
      nowIso,
      'demo-recipient',
      'deny',
      'grant',
      grant.id,
    )
    return { session: { ...session, activity }, payload: null, denied: true, status }
  }

  const docMap = new Map(session.documents.map((d) => [d.id, d]))
  const readingMap = new Map(session.readings.map((r) => [r.id, r]))

  const documents: DocumentRecord[] = []
  for (const id of grant.documentIds) {
    const d = docMap.get(id)
    if (d) documents.push(d)
  }

  // Strictly omit private reading notes from recipient payload
  const readings: PublicReading[] = []
  for (const id of grant.readingIds) {
    const r = readingMap.get(id)
    if (r) readings.push(stripReadingNote(r))
  }

  const activity = appendActivity(
    session.activity,
    nowIso,
    'demo-recipient',
    'open',
    'grant',
    grant.id,
  )

  return {
    session: { ...session, activity },
    payload: { grant, status, documents, readings },
    denied: false,
    status: 'active',
  }
}

export function revokeGrantOp(
  session: Session,
  grantId: ID,
  nowMs: number,
): RepoResult<DemoGrant> {
  const grant = session.grants.find((g) => g.id === grantId)
  if (!grant) {
    return { ok: false, session, errors: { id: 'Share grant not found.' } }
  }
  if (grant.revokedAt) {
    // Idempotent: keep original revocation time and log only once
    return { ok: true, session, data: grant }
  }
  const nowIso = toInstant(nowMs)
  const updated: DemoGrant = { ...grant, revokedAt: nowIso }
  const activity = appendActivity(session.activity, nowIso, 'patient', 'revoke', 'grant', grant.id)
  return {
    ok: true,
    session: {
      ...session,
      grants: session.grants.map((g) => (g.id === grantId ? updated : g)),
      activity,
    },
    data: updated,
  }
}
