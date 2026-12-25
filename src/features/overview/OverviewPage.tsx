import { useContext, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  BriefcaseMedical,
  ChevronRight,
  Plus,
  Sparkles,
  Upload,
} from 'lucide-react'
import { formatDayDisplay } from '../../domain/dates'
import { getDocumentIcon } from '../../domain/icons'
import { REGION_MAP } from '../../domain/regions'
import {
  GLUCOSE_CONTEXT_LABELS,
  METRIC_META,
  METRIC_ORDER,
  formatReadingDisplay,
  getLatestReadings,
  getRegionCounts,
  sortDocumentsNewestFirst,
} from '../../domain/selectors'
import { UI_COPY } from '../../data/fixtures'
import { useSession } from '../../app/SessionContext'
import { ProfileContext } from '../../app/profileStore'
import { Button } from '../../ui/primitives'
import { BodyMap } from '../map/BodyMap'
import { DocumentSearch } from '../records/DocumentSearch'

export function OverviewPage() {
  const navigate = useNavigate()
  const profileCtx = useContext(ProfileContext)
  const activeProfile = profileCtx?.activeProfile
  const { session, openUploadModal, openReadingModal, openPackModal } = useSession()

  const regionCounts = useMemo(() => getRegionCounts(session.documents), [session.documents])
  const recentDocs = useMemo(
    () => sortDocumentsNewestFirst(session.documents).slice(0, 4),
    [session.documents],
  )
  const latest = useMemo(() => getLatestReadings(session.readings), [session.readings])

  return (
    <div className="flex flex-col gap-6">
      {/* Calm heading + 45px Search + Upload CTA row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[28px] font-bold tracking-[-0.03em] text-[#17283e] sm:text-[34px]">
            {activeProfile && activeProfile.relation !== 'Self'
              ? `${activeProfile.name}’s health records`
              : 'My health records'}
          </h1>
          {activeProfile && activeProfile.relation !== 'Self' && (
            <p className="mt-0.5 text-sm font-medium text-[#58697E]">
              {activeProfile.relation}
              {activeProfile.age ? ` · ${activeProfile.age} yrs` : ''}
            </p>
          )}
        </div>
        <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:items-center">
          <div className="w-full sm:w-[260px]">
            <DocumentSearch placeholder="Search records" enableSlashShortcut />
          </div>
          <Button
            variant="primary"
            onClick={() => openUploadModal()}
            className="min-h-[45px] rounded-[11px] px-5 text-[15px] shadow-[0_2px_4px_rgba(32,94,181,0.16)]"
          >
            <Upload className="h-4.5 w-4.5" aria-hidden="true" />
            Upload report
          </Button>
        </div>
      </div>

      {/* Empty-vault prompt */}
      {session.documents.length === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#c9dcf5] bg-[#eaf3ff] px-5 py-4">
          <p className="text-[15px] font-medium text-[#17283e]">{UI_COPY.emptyVaultPrompt}</p>
          <Button
            variant="primary"
            onClick={() => openUploadModal({ useSampleOnOpen: true, preselectedRegions: ['lk'] })}
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Add a report
          </Button>
        </div>
      )}

      {/* Reference 1.23fr / 1fr split with Latest Readings brought above the fold */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.22fr_1fr] lg:items-start">
        <BodyMap
          counts={regionCounts}
          onSelectEmptyRegion={(region) =>
            openUploadModal({ preselectedRegions: [region] })
          }
          onSelectGeneral={() => navigate('/records/general')}
        />

        <div className="flex flex-col gap-5">
          {/* Compact 2x2 Latest readings above the fold */}
          <section aria-label="Latest readings" className="mv-card p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="h-4.5 w-4.5 text-[#205eb5]" aria-hidden="true" />
                <h2 className="text-lg font-bold tracking-tight text-[#17283e]">
                  Latest readings
                </h2>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => openReadingModal()}
                  className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[#205eb5] hover:bg-[#eaf3ff]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add
                </button>
                <Link
                  to="/tracking"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-[#205eb5] hover:underline"
                >
                  See all
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="mt-3.5 grid grid-cols-2 gap-2.5">
              {METRIC_ORDER.map((metric) => {
                const meta = METRIC_META[metric]
                const reading = latest[metric]
                return (
                  <button
                    key={metric}
                    type="button"
                    onClick={() => openReadingModal({ metric })}
                    className="flex cursor-pointer flex-col items-start rounded-xl bg-[#f5f8fa] px-3.5 py-3 text-left transition-colors hover:bg-[#eaf3ff]"
                  >
                    <span className="text-xs font-medium text-[#58697e]">{meta.shortLabel}</span>
                    {reading ? (
                      <>
                        <span className="mt-0.5 text-[17px] font-bold tracking-tight text-[#17283e]">
                          {formatReadingDisplay(reading)}
                        </span>
                        {reading.metric === 'glucose' && reading.context !== 'unspecified' && (
                          <span className="text-[11px] text-[#58697e]">
                            {GLUCOSE_CONTEXT_LABELS[reading.context]}
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="mt-1 text-xs font-semibold text-[#205eb5]">
                        + Add
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </section>

          {/* Recent reports with distinct medical icons matching reference */}
          <section aria-label="Recent records" className="mv-card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-bold tracking-tight text-[#17283e]">
                Recent reports
              </h2>
              <Link
                to="/records"
                className="text-sm font-semibold text-[#205eb5] hover:underline"
              >
                View all
              </Link>
            </div>

            {recentDocs.length === 0 ? (
              <p className="mt-4 py-6 text-center text-sm text-[#58697e]">
                No reports yet. Tap any body part to add your first report.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-[#eaf0f4]">
                {recentDocs.map((doc) => {
                  const primary = REGION_MAP[doc.regionIds[0]] ?? REGION_MAP.general
                  const Icon = getDocumentIcon(doc)
                  return (
                    <li key={doc.id}>
                      <Link
                        to={`/record/${doc.id}`}
                        className="group -mx-2 flex min-h-[70px] items-center gap-3.5 rounded-xl px-2 py-3 hover:bg-[#f7fafd]"
                      >
                        <div
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px]"
                          style={{
                            backgroundColor: primary.accentTint,
                            color: primary.accent,
                          }}
                        >
                          <Icon className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[15px] font-bold text-[#17283e] group-hover:text-[#205eb5]">
                            {doc.title}
                          </p>
                          <p className="truncate text-sm text-[#58697e]">
                            {doc.regionIds.map((r) => REGION_MAP[r].label).join(', ')} ·{' '}
                            {doc.categoryName}
                          </p>
                        </div>
                        <span className="hidden shrink-0 text-sm text-[#58697e] sm:inline">
                          {formatDayDisplay(doc.documentDate)}
                        </span>
                        <ChevronRight
                          className="h-4.5 w-4.5 shrink-0 text-[#9eb3c9] group-hover:text-[#205eb5]"
                          aria-hidden="true"
                        />
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          {/* Compact calm Prepare for a visit bar (blue brand tint) */}
          <section
            aria-label="Prepare for a visit"
            className="flex items-center justify-between gap-4 rounded-[21px] border border-[#cfe0f5] bg-gradient-to-br from-[#eaf3ff] to-[#dfeeff] px-5 py-4"
          >
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-bold text-[#17283e]">Prepare for a doctor visit</h2>
              <p className="mt-0.5 text-sm text-[#58697e]">
                Pick only the reports and readings to bring.
              </p>
            </div>
            <Button
              variant="primary"
              onClick={() => openPackModal()}
              className="min-h-11 shrink-0 rounded-[11px] bg-[#17283e] px-4 text-sm text-white hover:bg-[#0f1d30]"
            >
              <BriefcaseMedical className="h-4 w-4" aria-hidden="true" />
              Create pack
            </Button>
          </section>
        </div>
      </div>
    </div>
  )
}
