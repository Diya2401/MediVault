import { useMemo, useRef, useState } from 'react'
import { Edit2, Lock, Plus, Trash2 } from 'lucide-react'
import type { MetricKey, Reading } from '../../domain/models'
import {
  formatInstantLocal,
  formatInstantShortDate,
  type TimeWindow,
} from '../../domain/dates'
import {
  GLUCOSE_CONTEXT_LABELS,
  METRIC_META,
  METRIC_ORDER,
  filterReadingsByWindow,
  formatReadingDisplay,
  getAffectedPacksAndGrants,
  getLatestReadings,
} from '../../domain/selectors'
import { UI_COPY } from '../../data/fixtures'
import { useClock } from '../../app/ClockContext'
import { useSession } from '../../app/SessionContext'
import { Badge, Button, ConfirmDialog } from '../../ui/primitives'
import { Pagination, usePagedList } from '../../ui/Pagination'
import { TrendChart } from './TrendChart'

export function TrackingPage() {
  const { nowMs } = useClock()
  const { session, openReadingModal, removeItem, pushToast } = useSession()
  const [selectedMetric, setSelectedMetric] = useState<MetricKey>('bp')
  const [windowRange, setWindowRange] = useState<TimeWindow>('all')
  const [deletingReading, setDeletingReading] = useState<Reading | null>(null)
  const tableRef = useRef<HTMLElement>(null)

  const latest = useMemo(() => getLatestReadings(session.readings), [session.readings])

  const chartReadings = useMemo(
    () => filterReadingsByWindow(session.readings, selectedMetric, windowRange, nowMs, 'asc'),
    [session.readings, selectedMetric, windowRange, nowMs],
  )

  const tableReadings = useMemo(
    () => filterReadingsByWindow(session.readings, selectedMetric, windowRange, nowMs, 'desc'),
    [session.readings, selectedMetric, windowRange, nowMs],
  )

  const {
    pageItems: pagedReadings,
    currentPage: readingsPage,
    totalItems: readingsTotal,
    pageSize: readingsPageSize,
    setPage: setReadingsPage,
  } = usePagedList(tableReadings, `${selectedMetric}|${windowRange}`, 10, tableRef)

  const affectedForDelete = useMemo(() => {
    if (!deletingReading) return null
    return getAffectedPacksAndGrants(session, 'reading', deletingReading.id, nowMs)
  }, [deletingReading, session, nowMs])

  const meta = METRIC_META[selectedMetric]

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#132238] sm:text-[32px]">
            Readings
          </h1>
          <p className="mt-0.5 text-[15px] text-[#43566C]">{UI_COPY.trackingSubtitle}</p>
        </div>
        <Button variant="primary" onClick={() => openReadingModal({ metric: selectedMetric })} className="min-h-11 px-5 text-[15px]">
          <Plus className="h-4.5 w-4.5" aria-hidden="true" />
          Add reading
        </Button>
      </div>

      {/* Latest values per metric */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {METRIC_ORDER.map((metric) => {
          const m = METRIC_META[metric]
          const r = latest[metric]
          const isSelected = selectedMetric === metric
          return (
            <button
              key={metric}
              type="button"
              onClick={() => setSelectedMetric(metric)}
              aria-pressed={isSelected}
              className={`flex cursor-pointer flex-col items-start rounded-2xl border p-4 text-left transition-colors ${
                isSelected
                  ? 'border-[#205EB5] bg-[#EAF3FF]/60 ring-1 ring-[#205EB5]/20'
                  : 'border-[#DBE4EE] bg-white hover:border-[#BFD4F2] hover:bg-[#F8FAFD]'
              }`}
            >
              <span className="text-xs font-medium text-[#52657A]">{m.label}</span>
              {r ? (
                <>
                  <span className="mt-1.5 text-2xl font-bold tracking-tight text-[#15263F]">
                    {formatReadingDisplay(r)}
                  </span>
                  <span className="mt-1 text-xs text-[#52657A]">
                    Latest · {formatInstantShortDate(r.measuredAt)}
                    {r.metric === 'glucose' && r.context !== 'unspecified'
                      ? ` · ${GLUCOSE_CONTEXT_LABELS[r.context]}`
                      : ''}
                  </span>
                </>
              ) : (
                <>
                  <span className="mt-1.5 text-base font-semibold text-[#52657A]">
                    No entries yet
                  </span>
                  <span className="mt-1 text-xs text-[#52657A]">Unit: {m.unit}</span>
                </>
              )}
            </button>
          )
        })}
      </div>

      {/* Filter toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DBE4EE] bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Select metric">
          {METRIC_ORDER.map((metric) => (
            <button
              key={metric}
              type="button"
              aria-pressed={selectedMetric === metric}
              onClick={() => setSelectedMetric(metric)}
              className={`min-h-9 cursor-pointer rounded-xl px-3 py-1.5 text-sm font-medium transition-colors ${
                selectedMetric === metric
                  ? 'bg-[#205EB5] text-white'
                  : 'bg-[#F4F7FB] text-[#52657A] hover:bg-[#EAF3FF] hover:text-[#15263F]'
              }`}
            >
              {METRIC_META[metric].shortLabel}
            </button>
          ))}
        </div>

        <div
          className="inline-flex rounded-xl border border-[#DBE4EE] bg-[#F4F7FB] p-0.5"
          role="group"
          aria-label="Select date window"
        >
          {(
            [
              { id: '7d', label: '7 days' },
              { id: '30d', label: '30 days' },
              { id: 'all', label: 'All time' },
            ] as const
          ).map((w) => (
            <button
              key={w.id}
              type="button"
              aria-pressed={windowRange === w.id}
              onClick={() => setWindowRange(w.id)}
              className={`min-h-8 cursor-pointer rounded-[10px] px-3 py-1 text-xs font-medium transition-colors ${
                windowRange === w.id
                  ? 'bg-white text-[#15263F] shadow-xs ring-1 ring-[#DBE4EE]'
                  : 'text-[#52657A] hover:text-[#15263F]'
              }`}
            >
              {w.label}
            </button>
          ))}
        </div>
      </div>

      {/* Responsive trend chart */}
      <TrendChart
        metric={selectedMetric}
        readings={chartReadings}
        onAddReading={() => openReadingModal({ metric: selectedMetric })}
      />

      {/* Accessible history table */}
      <section
        ref={tableRef}
        aria-label={`${meta.label} history table`}
        className="overflow-hidden rounded-2xl border border-[#DBE4EE] bg-white"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DBE4EE] px-5 py-3.5">
          <div>
            <h2 className="text-base font-semibold text-[#15263F]">{meta.label} history</h2>
            <p className="text-xs text-[#52657A]">{UI_COPY.privateNotesHint}</p>
          </div>
          <Badge tone="neutral">{tableReadings.length} entries</Badge>
        </div>

        {tableReadings.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-[#52657A]">
            No {meta.label.toLowerCase()} readings recorded in this period.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                <thead className="bg-[#F8FAFD] text-xs font-semibold text-[#52657A]">
                  <tr>
                    <th className="px-5 py-3">Measured on (local)</th>
                    <th className="px-4 py-3">Value</th>
                    <th className="px-4 py-3">Unit</th>
                    {selectedMetric === 'glucose' && <th className="px-4 py-3">Context</th>}
                    <th className="px-4 py-3">Source</th>
                    <th className="px-4 py-3">Private note</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F6]">
                  {pagedReadings.map((r) => (
                    <tr key={r.id} className="hover:bg-[#F8FAFD]">
                      <td className="px-5 py-3 font-medium text-[#15263F]">
                        {formatInstantLocal(r.measuredAt)}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#15263F]">
                        {r.metric === 'bp' ? `${r.systolic}/${r.diastolic}` : r.value}
                      </td>
                      <td className="px-4 py-3 text-[#52657A]">{r.unit}</td>
                      {selectedMetric === 'glucose' && r.metric === 'glucose' && (
                        <td className="px-4 py-3 text-[#52657A]">
                          {GLUCOSE_CONTEXT_LABELS[r.context]}
                        </td>
                      )}
                      <td className="px-4 py-3">
                        <Badge tone="muted">Manual</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#52657A]">
                        {r.note ? (
                          <span className="inline-flex items-center gap-1" title={r.note}>
                            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span className="max-w-[200px] truncate">{r.note}</span>
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openReadingModal({ editing: r })}
                            aria-label={`Edit ${meta.label} reading from ${formatInstantLocal(r.measuredAt)}`}
                          >
                            <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeletingReading(r)}
                            aria-label={`Delete ${meta.label} reading from ${formatInstantLocal(r.measuredAt)}`}
                            className="text-[#9A2237] hover:bg-[#FEECEF] hover:text-[#9A2237]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {readingsTotal > readingsPageSize && (
              <div className="px-5 pb-4">
                <Pagination
                  totalItems={readingsTotal}
                  currentPage={readingsPage}
                  pageSize={readingsPageSize}
                  itemLabel="readings"
                  ariaLabel="Readings history pagination"
                  onPageChange={setReadingsPage}
                />
              </div>
            )}
          </>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deletingReading)}
        title="Delete reading?"
        message={
          deletingReading && (
            <div className="flex flex-col gap-2">
              <p>
                Delete <strong>{formatReadingDisplay(deletingReading)}</strong> recorded on{' '}
                {formatInstantLocal(deletingReading.measuredAt)}?
              </p>
              {affectedForDelete && affectedForDelete.packs.length > 0 && (
                <p className="rounded-xl bg-[#FEF4E6] p-2.5 text-xs text-[#6B3A05]">
                  This reading will be removed from visit pack(s):{' '}
                  <strong>{affectedForDelete.packs.map((p) => p.name).join(', ')}</strong>. Any pack
                  that becomes empty will be removed automatically.
                </p>
              )}
              {affectedForDelete && affectedForDelete.activeGrants.length > 0 && (
                <p className="rounded-xl bg-[#FEECEF] p-2.5 text-xs text-[#9A2237]">
                  Access for{' '}
                  <strong>{affectedForDelete.activeGrants.map((g) => g.recipient).join(', ')}</strong>{' '}
                  will be stopped right away.
                </p>
              )}
            </div>
          )
        }
        confirmLabel="Delete reading"
        tone="danger"
        onConfirm={() => {
          if (!deletingReading) return
          const res = removeItem('reading', deletingReading.id)
          if (res.ok) {
            pushToast({
              message:
                res.data.revokedGrantIds.length > 0
                  ? 'Reading deleted and active access stopped.'
                  : 'Reading deleted.',
            })
          }
          setDeletingReading(null)
        }}
        onCancel={() => setDeletingReading(null)}
      />
    </div>
  )
}
