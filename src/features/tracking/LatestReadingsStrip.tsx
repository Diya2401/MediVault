import { Link } from 'react-router-dom'
import { Activity, ArrowRight, Plus } from 'lucide-react'
import { useSession } from '../../app/SessionContext'
import { formatInstantShortDate } from '../../domain/dates'
import {
  GLUCOSE_CONTEXT_LABELS,
  METRIC_META,
  METRIC_ORDER,
  formatReadingDisplay,
  getLatestReadings,
} from '../../domain/selectors'
import { Button } from '../../ui/primitives'

export function LatestReadingsStrip() {
  const { session, openReadingModal } = useSession()
  const latest = getLatestReadings(session.readings)

  return (
    <section
      aria-label="Latest readings"
      className="rounded-2xl border border-[#DAE3EE] bg-white p-5 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#205EB5]">
            <Activity className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-bold text-[#132238]">Latest readings</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => openReadingModal()} className="min-h-10 px-3.5">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add reading
          </Button>
          <Link
            to="/tracking"
            className="inline-flex min-h-10 items-center gap-1 rounded-xl px-3 text-sm font-semibold text-[#205EB5] hover:bg-[#EAF3FF]"
          >
            See all
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {METRIC_ORDER.map((metric) => {
          const meta = METRIC_META[metric]
          const reading = latest[metric]
          return (
            <button
              key={metric}
              type="button"
              onClick={() => openReadingModal({ metric })}
              className="flex cursor-pointer flex-col items-start rounded-xl border border-[#DAE3EE] bg-[#F8FAFD] p-4 text-left hover:border-[#BFD4F2] hover:bg-[#EAF3FF]/45"
            >
              <span className="text-sm font-medium text-[#43566C]">{meta.label}</span>
              {reading ? (
                <>
                  <span className="mt-1 text-xl font-bold tracking-tight text-[#132238]">
                    {formatReadingDisplay(reading)}
                  </span>
                  <span className="mt-0.5 text-xs text-[#43566C]">
                    {formatInstantShortDate(reading.measuredAt)}
                    {reading.metric === 'glucose' && reading.context !== 'unspecified'
                      ? ` · ${GLUCOSE_CONTEXT_LABELS[reading.context]}`
                      : ''}
                  </span>
                </>
              ) : (
                <span className="mt-1.5 text-sm font-semibold text-[#205EB5]">
                  + Add reading
                </span>
              )}
            </button>
          )
        })}
      </div>
    </section>
  )
}
