import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, ChevronRight, Clock, Plus, Upload } from 'lucide-react'
import { formatDayDisplay, formatInstantLocal } from '../../domain/dates'
import { getDocumentIcon } from '../../domain/icons'
import { REGION_MAP } from '../../domain/regions'
import {
  GLUCOSE_CONTEXT_LABELS,
  METRIC_META,
  buildTimeline,
  countTimelineItems,
  formatReadingDisplay,
  type TimelineDayGroup,
  type TimelineFilter,
} from '../../domain/selectors'
import { useSession } from '../../app/SessionContext'
import { Badge, Button, EmptyState } from '../../ui/primitives'
import { Pagination, usePagedList } from '../../ui/Pagination'
import { DocumentSearch } from '../records/DocumentSearch'

export function TimelinePage() {
  const { session, openUploadModal, openReadingModal } = useSession()
  const [filter, setFilter] = useState<TimelineFilter>('all')
  const listRef = useRef<HTMLDivElement>(null)

  const allGroups = useMemo(
    () => buildTimeline(session.documents, session.readings, 'all'),
    [session.documents, session.readings],
  )
  const docGroups = useMemo(
    () => buildTimeline(session.documents, session.readings, 'documents'),
    [session.documents, session.readings],
  )
  const readingGroups = useMemo(
    () => buildTimeline(session.documents, session.readings, 'readings'),
    [session.documents, session.readings],
  )

  const counts = {
    all: countTimelineItems(allGroups),
    documents: countTimelineItems(docGroups),
    readings: countTimelineItems(readingGroups),
  }

  const activeGroups = filter === 'all' ? allGroups : filter === 'documents' ? docGroups : readingGroups
  const flatItems = useMemo(() => activeGroups.flatMap((g) => g.items), [activeGroups])

  const {
    pageItems,
    currentPage,
    totalItems,
    pageSize,
    setPage,
  } = usePagedList(flatItems, filter, 5, listRef)

  // Regroup ONLY the current page's items by day so each page cleanly holds up to 10 items
  const pagedGroups = useMemo<TimelineDayGroup[]>(() => {
    const out: TimelineDayGroup[] = []
    for (const item of pageItems) {
      const last = out[out.length - 1]
      if (last && last.day === item.day) {
        last.items.push(item)
      } else {
        out.push({ day: item.day, items: [item] })
      }
    }
    return out
  }, [pageItems])

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-[-0.03em] text-[#17283e] sm:text-[34px]">
            Timeline
          </h1>
          <p className="mt-0.5 text-[15px] text-[#58697e]">
            Your reports and readings in date order.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={() => openReadingModal()} className="min-h-11 px-4">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add reading
          </Button>
          <Button variant="primary" onClick={() => openUploadModal()} className="min-h-11 px-4">
            <Upload className="h-4 w-4" aria-hidden="true" />
            Upload report
          </Button>
        </div>
      </div>

      {/* Filter tabs + shared DocumentSearch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex rounded-xl border border-[#e0e7ed] bg-white p-1"
          role="group"
          aria-label="Filter timeline items"
        >
          {(
            [
              { id: 'all', label: `All (${counts.all})` },
              { id: 'documents', label: `Documents (${counts.documents})` },
              { id: 'readings', label: `Readings (${counts.readings})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`min-h-9 cursor-pointer rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                filter === tab.id
                  ? 'bg-[#205eb5] text-white'
                  : 'text-[#58697e] hover:bg-[#eaf3ff] hover:text-[#17283e]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="w-full sm:w-72">
          <DocumentSearch placeholder="Search reports..." />
        </div>
      </div>

      {pagedGroups.length === 0 ? (
        <EmptyState
          icon={<Clock className="h-5 w-5" aria-hidden="true" />}
          title="No timeline entries yet"
          description="Upload a report or add a reading to build your timeline."
          action={
            <>
              <Button variant="primary" onClick={() => openUploadModal()}>
                Upload report
              </Button>
              <Button variant="secondary" onClick={() => openReadingModal()}>
                Add reading
              </Button>
            </>
          }
        />
      ) : (
        <div ref={listRef} className="mv-card p-5 sm:p-6">
          <div className="flex flex-col gap-6">
            {pagedGroups.map((group) => (
              <section
                key={group.day}
                aria-label={`Timeline entries for ${formatDayDisplay(group.day)}`}
              >
                <div className="flex items-center justify-between border-b border-[#e3e9ef] pb-2">
                  <h2 className="text-sm font-bold text-[#205eb5]">
                    {formatDayDisplay(group.day)}
                  </h2>
                  <span className="text-xs text-[#58697e]">
                    {group.items.length} {group.items.length === 1 ? 'item' : 'items'}
                  </span>
                </div>

                <ul className="divide-y divide-[#eaf0f4]">
                  {group.items.map((item) => {
                    if (item.kind === 'document') {
                      const doc = item.document
                      const primaryMeta = REGION_MAP[doc.regionIds[0]] ?? REGION_MAP.general
                      const Icon = getDocumentIcon(doc)
                      return (
                        <li key={item.key}>
                          <Link
                            to={`/record/${doc.id}`}
                            className="-mx-2 flex min-h-[70px] items-center gap-3.5 rounded-xl px-2 py-3 hover:bg-[#f7fafd]"
                          >
                            <div
                              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px]"
                              style={{
                                backgroundColor: primaryMeta.accentTint,
                                color: primaryMeta.accent,
                              }}
                            >
                              <Icon className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[15px] font-bold text-[#17283e]">
                                  {doc.title}
                                </span>
                                <Badge tone="neutral">Report</Badge>
                                {doc.review === 'needs-review' && (
                                  <Badge tone="warning">Needs review</Badge>
                                )}
                              </div>
                              <p className="mt-0.5 text-sm text-[#58697e]">
                                {doc.regionIds.map((rid) => REGION_MAP[rid].label).join(', ')} ·{' '}
                                {doc.categoryName}
                              </p>
                            </div>
                            <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#9eb3c9]" aria-hidden="true" />
                          </Link>
                        </li>
                      )
                    }

                    const r = item.reading
                    return (
                      <li key={item.key}>
                        <Link
                          to="/tracking"
                          className="-mx-2 flex min-h-[68px] items-center gap-3.5 rounded-xl px-2 py-3 hover:bg-[#f7fafd]"
                        >
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] bg-[#eaf3ff] text-[#205eb5]">
                            <Activity className="h-5 w-5" aria-hidden="true" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[15px] font-bold text-[#17283e]">
                                {METRIC_META[r.metric].label}: {formatReadingDisplay(r)}
                              </span>
                              <Badge tone="blue">Reading</Badge>
                              {r.metric === 'glucose' && r.context !== 'unspecified' && (
                                <Badge tone="muted">{GLUCOSE_CONTEXT_LABELS[r.context]}</Badge>
                              )}
                            </div>
                            <p className="mt-0.5 text-sm text-[#58697e]">
                              {formatInstantLocal(r.measuredAt)}
                            </p>
                          </div>
                          <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#9eb3c9]" aria-hidden="true" />
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </section>
            ))}
          </div>

          <Pagination
            totalItems={totalItems}
            currentPage={currentPage}
            pageSize={pageSize}
            itemLabel={filter === 'documents' ? 'reports' : filter === 'readings' ? 'readings' : 'items'}
            ariaLabel="Timeline pagination"
            onPageChange={setPage}
          />
        </div>
      )}
    </div>
  )
}
