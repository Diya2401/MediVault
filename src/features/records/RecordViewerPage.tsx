import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  BriefcaseMedical,
  Edit2,
  FileText,
  Trash2,
} from 'lucide-react'
import { formatDayDisplay } from '../../domain/dates'
import { REGION_MAP } from '../../domain/regions'
import { getAffectedPacksAndGrants, listExistingCategories } from '../../domain/selectors'
import { validateDocumentDraft, type DocumentDraft, type ValidationErrors } from '../../domain/validation'
import { useClock } from '../../app/ClockContext'
import { useSession } from '../../app/SessionContext'
import { Badge, Button, ConfirmDialog, EmptyState, Modal } from '../../ui/primitives'
import { RecordReviewForm } from './RecordReviewForm'

export function RecordViewerPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { nowMs } = useClock()
  const {
    session,
    fileStore,
    openDocument,
    updateDocument,
    removeItem,
    openPackModal,
    pushToast,
  } = useSession()

  const loggedOpenIdRef = useRef<string | null>(null)
  const doc = id ? session.documents.find((d) => d.id === id) : undefined

  // Log open event once when opening a valid document
  useEffect(() => {
    if (!id || !doc) return
    if (loggedOpenIdRef.current === id) return
    loggedOpenIdRef.current = id
    openDocument(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, Boolean(doc)])

  const previewInfo = useMemo(() => {
    if (!doc || !doc.fileKey) return null
    const file = fileStore.getFile(doc.fileKey)
    const previewUrl = fileStore.getPreviewUrl(doc.fileKey)
    return file ? { file, previewUrl } : null
  }, [doc, fileStore])

  const existingCategories = useMemo(
    () => listExistingCategories(session.documents),
    [session.documents],
  )

  const [editOpen, setEditOpen] = useState(false)
  const [editDraft, setEditDraft] = useState<DocumentDraft | null>(null)
  const [editErrors, setEditErrors] = useState<ValidationErrors>({})
  const [pendingEditGrantWarning, setPendingEditGrantWarning] = useState<string[] | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)

  if (!id || !doc) {
    return (
      <EmptyState
        icon={<FileText className="h-5 w-5" aria-hidden="true" />}
        title="Record not found"
        description="This record could not be found. It may have been removed."
        action={
          <>
            <Link to="/records">
              <Button variant="primary">Browse Records</Button>
            </Link>
            <Link to="/">
              <Button variant="secondary">Return to Overview</Button>
            </Link>
          </>
        }
      />
    )
  }

  const affected = getAffectedPacksAndGrants(session, 'document', doc.id, nowMs)
  const primaryRegion = doc.regionIds[0] ?? 'general'
  const primaryMeta = REGION_MAP[primaryRegion]

  const startEdit = () => {
    setEditDraft({
      title: doc.title,
      documentDate: doc.documentDate,
      type: doc.type,
      regionIds: [...doc.regionIds],
      categoryName: doc.categoryName,
      provider: doc.provider ?? '',
      summary: doc.summary ?? '',
      review: doc.review,
      source: doc.source,
    })
    setEditErrors({})
    setEditOpen(true)
  }

  const commitEdit = (draft: DocumentDraft) => {
    const res = updateDocument(doc.id, draft)
    if (!res.ok) {
      setEditErrors(res.errors)
      return
    }
    setEditOpen(false)
    setPendingEditGrantWarning(null)
    pushToast({
      message:
        res.data.revokedGrantIds.length > 0
          ? `Report updated. Access was stopped for ${res.data.revokedGrantIds.length} active ${res.data.revokedGrantIds.length === 1 ? 'preview' : 'previews'}.`
          : 'Report updated.',
    })
  }

  const handleSaveEdit = () => {
    if (!editDraft) return
    const errs = validateDocumentDraft(editDraft)
    if (Object.keys(errs).length > 0) {
      setEditErrors(errs)
      return
    }
    if (affected.activeGrants.length > 0) {
      setPendingEditGrantWarning(affected.activeGrants.map((g) => g.recipient))
      return
    }
    commitEdit(editDraft)
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={`/records/${primaryRegion}/${doc.categoryId}`}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-xl px-2 text-sm font-medium text-[#52657A] hover:bg-[#EAF3FF] hover:text-[#15263F]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to {primaryMeta.label} → {doc.categoryName}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => openPackModal({ initialDocumentIds: [doc.id] })}
          >
            <BriefcaseMedical className="h-4 w-4" aria-hidden="true" />
            Include in visit pack
          </Button>
          <Button variant="secondary" size="sm" onClick={startEdit}>
            <Edit2 className="h-4 w-4" aria-hidden="true" />
            Edit
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setDeleteOpen(true)}
            className="text-[#9A2237] hover:bg-[#FEECEF] hover:text-[#9A2237]"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Delete
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        {/* Document original / preview */}
        <section
          aria-label="Document preview"
          className="flex flex-col rounded-2xl border border-[#DBE4EE] bg-white p-5 lg:col-span-3"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#52657A]">Original preview</h2>
            <Badge tone="muted">
              {doc.source === 'fixture' ? 'Saved record' : 'Uploaded file'}
            </Badge>
          </div>

          {previewInfo && previewInfo.previewUrl && previewInfo.file.type.startsWith('image/') ? (
            <img
              src={previewInfo.previewUrl}
              alt={doc.title}
              className="max-h-[480px] w-full rounded-xl border border-[#DBE4EE] bg-[#F8FAFD] object-contain"
            />
          ) : previewInfo && previewInfo.previewUrl && previewInfo.file.type === 'application/pdf' ? (
            <iframe
              src={previewInfo.previewUrl}
              title={`Preview of ${doc.title}`}
              className="h-[460px] w-full rounded-xl border border-[#DBE4EE] bg-[#F8FAFD]"
            />
          ) : (
            <div className="flex min-h-[280px] flex-col items-center justify-center rounded-xl border border-[#DBE4EE] bg-[#F8FAFD] p-8 text-center">
              <div
                className="flex h-14 w-14 items-center justify-center rounded-2xl"
                style={{
                  backgroundColor: primaryMeta.accentTint,
                  color: primaryMeta.accentInk,
                }}
              >
                <FileText className="h-7 w-7" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-[#15263F]">{doc.title}</h3>
              <p className="mt-1 max-w-md text-sm text-[#52657A]">
                {doc.summary || 'No summary attached.'}
              </p>
              <p className="mt-4 text-xs text-[#52657A]">
                Document date: {formatDayDisplay(doc.documentDate)} · Type: {doc.type}
              </p>
            </div>
          )}
        </section>

        {/* Metadata & provenance */}
        <section
          aria-label="Document details"
          className="flex flex-col gap-4 rounded-2xl border border-[#DBE4EE] bg-white p-5 lg:col-span-2"
        >
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {doc.review === 'needs-review' && <Badge tone="warning">Needs review</Badge>}
              <Badge tone="neutral">{doc.type}</Badge>
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#15263F]">{doc.title}</h1>
            <p className="mt-1 text-sm text-[#52657A]">{formatDayDisplay(doc.documentDate)}</p>
          </div>

          <dl className="divide-y divide-[#EEF2F6] border-t border-[#EEF2F6] text-sm">
            <div className="py-3">
              <dt className="text-xs font-medium text-[#52657A]">Body regions</dt>
              <dd className="mt-1.5 flex flex-wrap gap-1.5">
                {doc.regionIds.map((rid) => (
                  <Link
                    key={rid}
                    to={`/records/${rid}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#DBE4EE] bg-[#F8FAFD] px-2.5 py-1 text-xs font-medium text-[#15263F] hover:bg-[#EAF3FF]"
                  >
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: REGION_MAP[rid].accent }}
                    />
                    {REGION_MAP[rid].label}
                  </Link>
                ))}
              </dd>
            </div>

            <div className="py-3">
              <dt className="text-xs font-medium text-[#52657A]">Condition / category</dt>
              <dd className="mt-1 font-medium text-[#15263F]">{doc.categoryName}</dd>
            </div>

            <div className="py-3">
              <dt className="text-xs font-medium text-[#52657A]">Provider</dt>
              <dd className="mt-1 text-[#15263F]">{doc.provider || 'Not recorded'}</dd>
            </div>

            <div className="py-3">
              <dt className="text-xs font-medium text-[#52657A]">Note / summary</dt>
              <dd className="mt-1 text-[#15263F]">
                {doc.summary || 'No summary or note recorded.'}
              </dd>
            </div>

            <div className="py-3">
              <dt className="text-xs font-medium text-[#52657A]">Provenance</dt>
              <dd className="mt-1 text-xs text-[#52657A]">
                {doc.source === 'fixture'
                  ? 'Vault record'
                  : `Uploaded file${previewInfo ? ` (${previewInfo.file.name})` : ''}`}
              </dd>
            </div>

            <div className="py-3">
              <dt className="text-xs font-medium text-[#52657A]">Review status</dt>
              <dd className="mt-1 text-xs text-[#52657A]">
                {doc.review === 'needs-review'
                  ? 'Needs review — edit to verify missing or unclear details.'
                  : 'Verified by you.'}
              </dd>
            </div>
          </dl>

          {affected.activeGrants.length > 0 && (
            <div className="rounded-xl border border-[#F6D6A8] bg-[#FEF4E6] p-3 text-xs text-[#6B3A05]">
              Currently open to{' '}
              <strong>{affected.activeGrants.map((g) => g.recipient).join(', ')}</strong>. Editing
              or deleting this report will stop their access right away.
            </div>
          )}
        </section>
      </div>

      {/* Edit modal */}
      <Modal
        open={editOpen && !pendingEditGrantWarning}
        title="Edit record"
        onClose={() => setEditOpen(false)}
        maxWidth="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSaveEdit}>
              Save changes
            </Button>
          </>
        }
      >
        {editDraft && (
          <RecordReviewForm
            draft={editDraft}
            errors={editErrors}
            existingCategories={existingCategories}
            onChange={(next) => {
              setEditDraft(next)
              if (Object.keys(editErrors).length > 0) setEditErrors({})
            }}
            onSubmit={handleSaveEdit}
            idPrefix="edit-doc"
          />
        )}
      </Modal>

      {/* Active access stop warning for Edit */}
      <ConfirmDialog
        open={Boolean(pendingEditGrantWarning)}
        title="Stop access to save changes?"
        message={
          <p>
            This report is currently open to{' '}
            <strong>{pendingEditGrantWarning?.join(', ')}</strong>. Saving changes will stop their
            access right away and close any open preview.
          </p>
        }
        confirmLabel="Stop access and save"
        tone="danger"
        onConfirm={() => {
          if (editDraft) commitEdit(editDraft)
        }}
        onCancel={() => setPendingEditGrantWarning(null)}
      />

      {/* Delete confirmation */}
      <ConfirmDialog
        open={deleteOpen}
        title="Delete record?"
        message={
          <div className="flex flex-col gap-2">
            <p>
              Delete <strong>{doc.title}</strong>? This updates the body map, folders and timeline
              immediately.
            </p>
            {affected.packs.length > 0 && (
              <p className="rounded-xl bg-[#FEF4E6] p-2.5 text-xs text-[#6B3A05]">
                Affected visit pack(s): <strong>{affected.packs.map((p) => p.name).join(', ')}</strong>.
                Empty packs will be removed automatically.
              </p>
            )}
            {affected.activeGrants.length > 0 && (
              <p className="rounded-xl bg-[#FEECEF] p-2.5 text-xs text-[#9A2237]">
                Access for{' '}
                <strong>{affected.activeGrants.map((g) => g.recipient).join(', ')}</strong> will be
                stopped right away.
              </p>
            )}
          </div>
        }
        confirmLabel="Delete record"
        tone="danger"
        onConfirm={() => {
          const res = removeItem('document', doc.id)
          if (res.ok) {
            pushToast({
              message:
                res.data.revokedGrantIds.length > 0
                  ? `Deleted “${doc.title}” and stopped active access.`
                  : `Deleted “${doc.title}”.`,
            })
            navigate('/records')
          }
          setDeleteOpen(false)
        }}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  )
}
