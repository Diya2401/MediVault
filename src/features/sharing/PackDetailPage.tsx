import { useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  Activity,
  ArrowLeft,
  BriefcaseMedical,
  Edit2,
  Eye,
  FileText,
  Share2,
  ShieldOff,
  Trash2,
} from 'lucide-react'
import { grantStatus } from '../../domain/models'
import { formatDayDisplay, formatInstantLocal } from '../../domain/dates'
import { REGION_MAP } from '../../domain/regions'
import {
  GLUCOSE_CONTEXT_LABELS,
  METRIC_META,
  formatReadingDisplay,
} from '../../domain/selectors'
import { UI_COPY } from '../../data/fixtures'
import { useClock } from '../../app/ClockContext'
import { useSession } from '../../app/SessionContext'
import { Badge, Button, ConfirmDialog, EmptyState } from '../../ui/primitives'
import { Pagination, usePagedList } from '../../ui/Pagination'
import { GrantModal } from './GrantModal'

export function PackDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { nowMs } = useClock()
  const {
    session,
    openPackModal,
    deletePack,
    openRecipientPreview,
    revokeGrant,
    pushToast,
  } = useSession()

  const [grantOpen, setGrantOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [revokeId, setRevokeId] = useState<string | null>(null)
  const docsRef = useRef<HTMLElement>(null)
  const readingsRef = useRef<HTMLElement>(null)
  const accessRef = useRef<HTMLElement>(null)

  const pack = id ? session.packs.find((p) => p.id === id) : undefined
  const docs = pack
    ? pack.documentIds
        .map((dId) => session.documents.find((d) => d.id === dId))
        .filter((d): d is NonNullable<typeof d> => Boolean(d))
    : []
  const readings = pack
    ? pack.readingIds
        .map((rId) => session.readings.find((r) => r.id === rId))
        .filter((r): r is NonNullable<typeof r> => Boolean(r))
    : []
  const packGrants = pack ? session.grants.filter((g) => g.packId === pack.id) : []

  const pagedDocs = usePagedList(docs, `pack-docs-${id ?? ''}`, 10, docsRef)
  const pagedReadings = usePagedList(readings, `pack-readings-${id ?? ''}`, 10, readingsRef)
  const pagedGrants = usePagedList(packGrants, `pack-grants-${id ?? ''}`, 10, accessRef)

  if (!pack) {
    return (
      <EmptyState
        icon={<BriefcaseMedical className="h-5 w-5" aria-hidden="true" />}
        title="Visit pack not found"
        description="This visit pack could not be found. It may have been removed."
        action={
          <Link to="/visit-pack">
            <Button variant="primary">Go to Visit Pack</Button>
          </Link>
        }
      />
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/visit-pack"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-2 text-sm font-medium text-[#43566C] hover:bg-[#EAF3FF] hover:text-[#132238]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Visit Pack
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => openPackModal({ editingPack: pack })}>
            <Edit2 className="h-4 w-4" aria-hidden="true" />
            Edit pack
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setDeleteOpen(true)}
            className="text-[#9A2237] hover:bg-[#FEECEF] hover:text-[#9A2237]"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Delete pack
          </Button>
          <Button variant="primary" size="sm" onClick={() => setGrantOpen(true)} className="min-h-10 px-4">
            <Share2 className="h-4 w-4" aria-hidden="true" />
            Let family or doctor view
          </Button>
        </div>
      </div>

      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#17283e] sm:text-[32px]">
          {pack.name}
        </h1>
        <p className="mt-1 text-sm text-[#58697e]">
          {docs.length} {docs.length === 1 ? 'report' : 'reports'} · {readings.length}{' '}
          {readings.length === 1 ? 'reading' : 'readings'} · Created {formatInstantLocal(pack.createdAt)}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section ref={docsRef} className="mv-card p-5">
          <h2 className="text-base font-bold text-[#17283e]">
            Reports ({docs.length})
          </h2>
          {docs.length === 0 ? (
            <p className="mt-3 text-sm text-[#58697e]">No reports added to this pack.</p>
          ) : (
            <>
              <ul className="mt-3 divide-y divide-[#EEF2F6]">
                {pagedDocs.pageItems.map((d) => (
                <li key={d.id} className="flex items-center gap-3 py-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#205EB5]">
                    <FileText className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/record/${d.id}`}
                      className="font-medium text-[#15263F] hover:text-[#205EB5] hover:underline"
                    >
                      {d.title}
                    </Link>
                    <p className="text-xs text-[#52657A]">
                      {d.regionIds.map((r) => REGION_MAP[r].label).join(', ')} · {d.categoryName} ·{' '}
                      {formatDayDisplay(d.documentDate)}
                    </p>
                  </div>
                </li>
              ))}
              </ul>
              <Pagination
                totalItems={pagedDocs.totalItems}
                currentPage={pagedDocs.currentPage}
                pageSize={pagedDocs.pageSize}
                itemLabel="reports"
                ariaLabel="Pack reports pagination"
                onPageChange={pagedDocs.setPage}
              />
            </>
          )}
        </section>

        <section ref={readingsRef} className="mv-card p-5">
          <h2 className="text-base font-bold text-[#17283e]">
            Readings ({readings.length})
          </h2>
          <p className="mt-0.5 text-xs text-[#58697e]">{UI_COPY.privateNotesHint}</p>
          {readings.length === 0 ? (
            <p className="mt-3 text-sm text-[#58697e]">
              No readings added to this pack.
            </p>
          ) : (
            <>
              <ul className="mt-3 divide-y divide-[#EEF2F6]">
                {pagedReadings.pageItems.map((r) => (
                <li key={r.id} className="flex items-center gap-3 py-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#205EB5]">
                    <Activity className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-[#15263F]">
                      {METRIC_META[r.metric].label}: {formatReadingDisplay(r)}
                      {r.metric === 'glucose' && r.context !== 'unspecified'
                        ? ` · ${GLUCOSE_CONTEXT_LABELS[r.context]}`
                        : ''}
                    </p>
                    <p className="text-xs text-[#52657A]">
                      {formatInstantLocal(r.measuredAt)}
                    </p>
                  </div>
                </li>
              ))}
              </ul>
              <Pagination
                totalItems={pagedReadings.totalItems}
                currentPage={pagedReadings.currentPage}
                pageSize={pagedReadings.pageSize}
                itemLabel="readings"
                ariaLabel="Pack readings pagination"
                onPageChange={pagedReadings.setPage}
              />
            </>
          )}
        </section>
      </div>

      {/* Who can view this pack */}
      <section ref={accessRef} className="mv-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#17283e]">
              Who can view this pack
            </h2>
            <p className="text-sm text-[#58697e]">
              People only see the items approved when you shared this pack.
            </p>
          </div>
          <Badge tone="neutral">{packGrants.length}</Badge>
        </div>

        {packGrants.length === 0 ? (
          <p className="mt-3 text-sm text-[#58697e]">
            Nobody has access yet. Click <strong>Let family or doctor view</strong> above.
          </p>
        ) : (
          <>
            <ul className="mt-3 divide-y divide-[#EEF2F6]">
              {pagedGrants.pageItems.map((g) => {
              const st = grantStatus(g, nowMs)
              return (
                <li
                  key={g.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[#15263F]">{g.recipient}</span>
                      <Badge tone="muted">{g.role}</Badge>
                      <Badge
                        tone={
                          st === 'active' ? 'blue' : st === 'revoked' ? 'danger' : 'warning'
                        }
                      >
                        {st === 'active' ? 'Active' : st === 'revoked' ? 'Stopped' : 'Expired'}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-[#43566C]">
                      {g.documentIds.length} {g.documentIds.length === 1 ? 'report' : 'reports'},{' '}
                      {g.readingIds.length}{' '}
                      {g.readingIds.length === 1 ? 'reading' : 'readings'} · Until{' '}
                      {formatInstantLocal(g.expiresAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => openRecipientPreview(g.id)}
                      className="min-h-10 px-4"
                    >
                      <Eye className="h-4 w-4" aria-hidden="true" />
                      Preview view
                    </Button>
                    {st === 'active' && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setRevokeId(g.id)}
                        className="min-h-10 text-[#9A2237] hover:bg-[#FEECEF] hover:text-[#9A2237]"
                      >
                        <ShieldOff className="h-4 w-4" aria-hidden="true" />
                        Stop access
                      </Button>
                    )}
                  </div>
                </li>
              )
            })}
            </ul>
            <Pagination
              totalItems={pagedGrants.totalItems}
              currentPage={pagedGrants.currentPage}
              pageSize={pagedGrants.pageSize}
              itemLabel="access entries"
              ariaLabel="Pack access pagination"
              onPageChange={pagedGrants.setPage}
            />
          </>
        )}
      </section>

      <GrantModal
        pack={pack}
        open={grantOpen}
        onClose={() => setGrantOpen(false)}
        onCreated={() => {}}
      />

      <ConfirmDialog
        open={Boolean(revokeId)}
        title="Stop access?"
        message={UI_COPY.revokeConfirm}
        confirmLabel="Stop access"
        tone="danger"
        onConfirm={() => {
          if (revokeId) {
            revokeGrant(revokeId)
            pushToast({ message: 'Access stopped.' })
          }
          setRevokeId(null)
        }}
        onCancel={() => setRevokeId(null)}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Delete visit pack?"
        message="This removes the pack only. Your saved documents and manual readings stay in the vault."
        confirmLabel="Delete pack"
        tone="danger"
        onConfirm={() => {
          const res = deletePack(pack.id)
          if (res.ok) {
            pushToast({ message: `Deleted visit pack “${pack.name}”.` })
            navigate('/visit-pack')
          }
          setDeleteOpen(false)
        }}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  )
}
