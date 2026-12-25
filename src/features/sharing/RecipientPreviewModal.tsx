import { Activity, EyeOff, FileText, ShieldAlert, ShieldCheck } from 'lucide-react'
import { formatDayDisplay, formatInstantLocal } from '../../domain/dates'
import { REGION_MAP } from '../../domain/regions'
import { GLUCOSE_CONTEXT_LABELS, METRIC_META } from '../../domain/selectors'
import { UI_COPY } from '../../data/fixtures'
import { useSession } from '../../app/SessionContext'
import { Badge, Button, Modal } from '../../ui/primitives'

export function RecipientPreviewModal() {
  const {
    activePreviewGrantId,
    previewPayload,
    previewDeniedStatus,
    closeRecipientPreview,
    fileStore,
  } = useSession()

  const isOpen = Boolean(activePreviewGrantId)
  if (!isOpen) return null

  return (
    <Modal
      open={isOpen}
      title={
        previewPayload
          ? `Preview for ${previewPayload.grant.recipient} (${previewPayload.grant.role})`
          : 'Preview closed'
      }
      description="View-only preview. Nothing can be edited here."
      onClose={closeRecipientPreview}
      maxWidth="xl"
      footer={
        <Button variant="primary" onClick={closeRecipientPreview}>
          Close preview
        </Button>
      }
    >
      {previewDeniedStatus || !previewPayload ? (
        <div
          role="alert"
          className="flex flex-col items-center justify-center rounded-2xl border border-[#F5C5CE] bg-[#FEECEF] px-6 py-10 text-center"
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#9A2237]">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-lg font-semibold text-[#15263F]">
            {previewDeniedStatus === 'expired'
              ? UI_COPY.expiredPreview
              : previewDeniedStatus === 'revoked'
                ? 'Access stopped.'
                : 'Preview not found.'}
          </h3>
          <p className="mt-1 max-w-md text-sm text-[#43566C]">
            {previewDeniedStatus === 'expired'
              ? 'This preview time has ended.'
              : previewDeniedStatus === 'revoked'
                ? 'Access was stopped or one of the shared items changed.'
                : 'This link is no longer available.'}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C9DCF5] bg-[#EAF3FF] px-4 py-3 text-xs text-[#1355A8]">
            <span className="flex items-center gap-2 font-medium">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              Showing only the {previewPayload.documents.length}{' '}
              {previewPayload.documents.length === 1 ? 'report' : 'reports'} and{' '}
              {previewPayload.readings.length}{' '}
              {previewPayload.readings.length === 1 ? 'reading' : 'readings'} you approved for this
              view. {UI_COPY.simulatedSharingNotice}
            </span>
            <Badge tone="blue">
              Open until {formatInstantLocal(previewPayload.grant.expiresAt)}
            </Badge>
          </div>

          {/* Approved Reports */}
          <section aria-label="Shared documents">
            <h3 className="mb-2.5 text-sm font-semibold text-[#15263F]">
              Reports ({previewPayload.documents.length})
            </h3>
            {previewPayload.documents.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#CBD6E2] bg-[#F8FAFD] px-4 py-3 text-sm text-[#52657A]">
                No documents were included in this share.
              </p>
            ) : (
              <ul className="flex flex-col gap-3">
                {previewPayload.documents.map((doc) => {
                  const file = fileStore.getFile(doc.fileKey)
                  const previewUrl = fileStore.getPreviewUrl(doc.fileKey)
                  return (
                    <li
                      key={doc.id}
                      className="rounded-2xl border border-[#DBE4EE] bg-white p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-start gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#205EB5]">
                            <FileText className="h-4 w-4" aria-hidden="true" />
                          </div>
                          <div>
                            <p className="font-semibold text-[#15263F]">{doc.title}</p>
                            <p className="text-xs text-[#52657A]">
                              {doc.regionIds.map((r) => REGION_MAP[r].label).join(', ')} ·{' '}
                              {doc.categoryName} · {formatDayDisplay(doc.documentDate)}
                            </p>
                          </div>
                        </div>
                        <Badge tone="muted">{doc.type}</Badge>
                      </div>
                      {previewUrl && file && file.type.startsWith('image/') && (
                        <img
                          src={previewUrl}
                          alt={doc.title}
                          className="mt-3 max-h-56 w-full rounded-xl border border-[#DBE4EE] bg-[#F8FAFD] object-contain"
                        />
                      )}
                      {doc.summary && (
                        <p className="mt-2.5 text-sm text-[#15263F]">{doc.summary}</p>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          {/* Approved Readings — private notes omitted */}
          <section aria-label="Shared readings">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#15263F]">
                Readings ({previewPayload.readings.length})
              </h3>
              <span className="inline-flex items-center gap-1 text-xs text-[#52657A]">
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                Private notes omitted
              </span>
            </div>
            {previewPayload.readings.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#CBD6E2] bg-[#F8FAFD] px-4 py-3 text-sm text-[#52657A]">
                No readings were selected for this share.
              </p>
            ) : (
              <ul className="divide-y divide-[#EEF2F6] rounded-2xl border border-[#DBE4EE] bg-white">
                {previewPayload.readings.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#205EB5]">
                        <Activity className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div>
                        <p className="font-semibold text-[#15263F]">
                          {METRIC_META[r.metric].label}:{' '}
                          {r.metric === 'bp' ? `${r.systolic}/${r.diastolic}` : r.value} {r.unit}
                        </p>
                        <p className="text-xs text-[#52657A]">
                          {formatInstantLocal(r.measuredAt)} · Manual
                          {r.metric === 'glucose' ? ` · ${GLUCOSE_CONTEXT_LABELS[r.context]}` : ''}
                        </p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </Modal>
  )
}
