import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { BriefcaseMedical, ChevronRight, Eye, Plus, ShieldOff } from 'lucide-react'
import { grantStatus, type VisitPack } from '../../domain/models'
import { formatInstantLocal } from '../../domain/dates'
import { UI_COPY } from '../../data/fixtures'
import { useClock } from '../../app/ClockContext'
import { useSession } from '../../app/SessionContext'
import { Badge, Button, ConfirmDialog, EmptyState } from '../../ui/primitives'
import { Pagination, usePagedList } from '../../ui/Pagination'
import { GrantModal } from './GrantModal'

export function SharingPage() {
  const { nowMs } = useClock()
  const {
    session,
    openPackModal,
    openRecipientPreview,
    revokeGrant,
    pushToast,
  } = useSession()

  const [sharingPack, setSharingPack] = useState<VisitPack | null>(null)
  const [revokeId, setRevokeId] = useState<string | null>(null)
  const packsRef = useRef<HTMLElement>(null)
  const grantsRef = useRef<HTMLElement>(null)

  const pagedPacks = usePagedList(session.packs, 'packs', 10, packsRef)
  const pagedGrants = usePagedList(session.grants, 'grants', 10, grantsRef)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#132238] sm:text-[32px]">
            Visit Pack
          </h1>
          <p className="mt-0.5 text-[15px] text-[#43566C]">
            Pick exact reports and readings to share for a doctor visit or with family.
          </p>
        </div>
        <Button variant="primary" onClick={() => openPackModal()} className="min-h-11 px-5 text-[15px]">
          <Plus className="h-4.5 w-4.5" aria-hidden="true" />
          New visit pack
        </Button>
      </div>

      {/* Saved visit packs */}
      <section ref={packsRef} aria-label="Visit packs" className="flex flex-col gap-3">
        {session.packs.length === 0 ? (
          <EmptyState
            icon={<BriefcaseMedical className="h-6 w-6" aria-hidden="true" />}
            title="No visit packs yet"
            description="Group the exact reports and readings you want to bring to your next appointment."
            action={
              <Button variant="primary" onClick={() => openPackModal()} className="min-h-11 px-5">
                Create visit pack
              </Button>
            }
          />
        ) : (
          <>
            <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {pagedPacks.pageItems.map((pack) => (
                <li
                  key={pack.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-[#DAE3EE] bg-white p-5 shadow-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <Link
                        to={`/pack/${pack.id}`}
                        className="text-lg font-bold text-[#132238] hover:text-[#205EB5] hover:underline"
                      >
                        {pack.name}
                      </Link>
                      <Badge tone="blue">
                        {pack.documentIds.length} {pack.documentIds.length === 1 ? 'report' : 'reports'} ·{' '}
                        {pack.readingIds.length}{' '}
                        {pack.readingIds.length === 1 ? 'reading' : 'readings'}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm text-[#43566C]">
                      Created {formatInstantLocal(pack.createdAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link to={`/pack/${pack.id}`}>
                      <Button variant="secondary" size="sm" className="min-h-10 px-4">
                        Open pack
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </Link>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => setSharingPack(pack)}
                      className="min-h-10 px-4"
                    >
                      Share pack
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
            <Pagination
              totalItems={pagedPacks.totalItems}
              currentPage={pagedPacks.currentPage}
              pageSize={pagedPacks.pageSize}
              itemLabel="visit packs"
              ariaLabel="Visit packs pagination"
              onPageChange={pagedPacks.setPage}
            />
          </>
        )}
      </section>

      {/* Active & past shared access */}
      {session.grants.length > 0 && (
        <section ref={grantsRef} aria-label="Shared with" className="flex flex-col gap-3">
          <h2 className="text-lg font-bold text-[#132238]">Shared with</h2>

          <ul className="divide-y divide-[#EEF2F6] overflow-hidden rounded-2xl border border-[#DAE3EE] bg-white shadow-xs">
            {pagedGrants.pageItems.map((g) => {
              const st = grantStatus(g, nowMs)
              return (
                <li
                  key={g.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[15px] font-bold text-[#132238]">{g.recipient}</span>
                      <Badge tone="muted">{g.role}</Badge>
                      <Badge
                        tone={
                          st === 'active' ? 'blue' : st === 'revoked' ? 'danger' : 'warning'
                        }
                      >
                        {st === 'active' ? 'Active' : st === 'revoked' ? 'Stopped' : 'Expired'}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm text-[#43566C]">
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
                      Preview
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
            itemLabel="shares"
            ariaLabel="Access list pagination"
            onPageChange={pagedGrants.setPage}
          />
        </section>
      )}

      <GrantModal
        pack={sharingPack}
        open={Boolean(sharingPack)}
        onClose={() => setSharingPack(null)}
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
    </div>
  )
}
