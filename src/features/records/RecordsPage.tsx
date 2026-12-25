import { useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  BriefcaseMedical,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderPlus,
  Plus,
  Upload,
} from 'lucide-react'
import { formatDayDisplay } from '../../domain/dates'
import { getDocumentIcon } from '../../domain/icons'
import { REGIONS, REGION_MAP, isValidRegion } from '../../domain/regions'
import {
  getRegionCounts,
  listByRegion,
  listCategoriesInRegion,
  searchDocuments,
} from '../../domain/selectors'
import { UI_COPY } from '../../data/fixtures'
import { useSession } from '../../app/SessionContext'
import { Badge, Button, EmptyState } from '../../ui/primitives'
import { Pagination, usePagedList } from '../../ui/Pagination'
import { DocumentSearch } from './DocumentSearch'

export function RecordsPage() {
  const { regionId, categoryId } = useParams<{ regionId?: string; categoryId?: string }>()
  const { session, openUploadModal, openPackModal } = useSession()
  const [query, setQuery] = useState('')
  const [showEmptyRegions, setShowEmptyRegions] = useState(false)
  const listSectionRef = useRef<HTMLElement>(null)

  const scopeKey = `${regionId ?? ''}|${categoryId ?? ''}|${query.trim().toLowerCase()}`

  const counts = useMemo(() => getRegionCounts(session.documents), [session.documents])

  const validRegion = regionId ? isValidRegion(regionId) : true
  const activeRegion = regionId && isValidRegion(regionId) ? regionId : undefined

  const categories = useMemo(
    () => (activeRegion ? listCategoriesInRegion(session.documents, activeRegion) : []),
    [session.documents, activeRegion],
  )

  const activeCategoryMeta = useMemo(() => {
    if (!activeRegion || !categoryId) return undefined
    return categories.find((c) => c.categoryId === categoryId)
  }, [activeRegion, categoryId, categories])

  const invalidCategory = Boolean(activeRegion && categoryId && !activeCategoryMeta)

  const visibleDocuments = useMemo(() => {
    if (activeRegion) {
      return listByRegion(session.documents, activeRegion, categoryId)
    }
    return searchDocuments(session.documents, query)
  }, [session.documents, activeRegion, categoryId, query])

  const {
    pageItems: pagedDocuments,
    currentPage,
    totalItems,
    pageSize,
    setPage: goToPage,
  } = usePagedList(visibleDocuments, scopeKey, 5, listSectionRef)

  const activeRegions = useMemo(
    () => REGIONS.filter((r) => (counts[r.id] ?? 0) > 0),
    [counts],
  )
  const emptyRegions = useMemo(
    () => REGIONS.filter((r) => (counts[r.id] ?? 0) === 0),
    [counts],
  )

  if (!validRegion || invalidCategory) {
    return (
      <EmptyState
        icon={<Folder className="h-5 w-5" aria-hidden="true" />}
        title="Folder not found"
        description="That folder is not available right now. Go back to see your saved reports."
        action={
          <Link to="/records">
            <Button variant="primary">Back to Records</Button>
          </Link>
        }
      />
    )
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Top bar: title/breadcrumb + search + Upload */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          {activeRegion ? (
            <nav
              aria-label="Breadcrumb"
              className="flex flex-wrap items-center gap-2 text-lg font-bold text-[#17283e]"
            >
              <Link to="/records" className="text-[#205eb5] hover:underline">
                All folders
              </Link>
              <ChevronRight className="h-4.5 w-4.5 text-[#9eb3c9]" aria-hidden="true" />
              {activeCategoryMeta ? (
                <>
                  <Link to={`/records/${activeRegion}`} className="text-[#205eb5] hover:underline">
                    {REGION_MAP[activeRegion].label}
                  </Link>
                  <ChevronRight className="h-4.5 w-4.5 text-[#9eb3c9]" aria-hidden="true" />
                  <span>{activeCategoryMeta.categoryName}</span>
                </>
              ) : (
                <span>{REGION_MAP[activeRegion].label}</span>
              )}
            </nav>
          ) : (
            <h1 className="text-[28px] font-bold tracking-[-0.03em] text-[#17283e] sm:text-[34px]">
              Records
            </h1>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!activeRegion && (
            <div className="w-full sm:w-[260px]">
              <DocumentSearch
                value={query}
                onQueryChange={setQuery}
                inlineOnly
                placeholder="Search reports"
              />
            </div>
          )}
          {activeRegion && (
            <Button
              variant="secondary"
              onClick={() =>
                openPackModal({
                  initialRegionId: activeRegion,
                  initialCategoryId: activeCategoryMeta?.categoryId,
                })
              }
              className="min-h-[45px] rounded-[11px] px-4"
            >
              <BriefcaseMedical className="h-4 w-4" aria-hidden="true" />
              Create visit pack
            </Button>
          )}
          <Button
            variant="primary"
            onClick={() =>
              openUploadModal({
                preselectedRegions: activeRegion ? [activeRegion] : undefined,
                preselectedCategory: activeCategoryMeta?.categoryName,
              })
            }
            className="min-h-[45px] rounded-[11px] px-5"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Upload report
          </Button>
        </div>
      </div>

      {/* Single calm padded white panel matching reference structure */}
      <div className="mv-card flex flex-col gap-7 p-6 sm:p-7">
        {/* Top level: Active tactile folder cards */}
        {!activeRegion && !query.trim() && (
          <section aria-label="Active folders">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-[#17283e]">Body regions</h2>
              <span className="text-sm text-[#58697e]">
                {activeRegions.length} active {activeRegions.length === 1 ? 'folder' : 'folders'}
              </span>
            </div>

            {activeRegions.length > 0 && (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {activeRegions.map((region) => {
                  const c = counts[region.id] ?? 0
                  return (
                    <Link
                      key={region.id}
                      to={`/records/${region.id}`}
                      className="group flex min-h-[82px] items-center gap-3.5 rounded-[14px] border border-[#e3e9ef] bg-white px-4 py-4 transition-all hover:border-[#bfd4f2] hover:bg-[#fafcff]"
                    >
                      <div
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[13px]"
                        style={{
                          backgroundColor: region.accentTint,
                          color: region.accent,
                        }}
                      >
                        <Folder
                          className="h-6 w-6"
                          fill="currentColor"
                          fillOpacity={0.28}
                          aria-hidden="true"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[16px] font-bold text-[#17283e] group-hover:text-[#205eb5]">
                          {region.label}
                        </p>
                        <p className="truncate text-sm text-[#58697e]">
                          {c} {c === 1 ? 'report' : 'reports'} · {region.folderHint}
                        </p>
                      </div>
                      <ChevronRight
                        className="h-4.5 w-4.5 shrink-0 text-[#9eb3c9] group-hover:text-[#205eb5]"
                        aria-hidden="true"
                      />
                    </Link>
                  )
                })}
              </div>
            )}

            {/* Empty body parts tucked cleanly underneath (includes Upper back, Lower back, etc.) */}
            {emptyRegions.length > 0 && (
              <div className="mt-4">
                <button
                  type="button"
                  aria-expanded={showEmptyRegions}
                  onClick={() => setShowEmptyRegions((prev) => !prev)}
                  className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-2 text-sm font-semibold text-[#205eb5] hover:bg-[#eaf3ff]"
                >
                  <FolderPlus className="h-4 w-4" aria-hidden="true" />
                  Add a report to another body part ({emptyRegions.length})
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${showEmptyRegions ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>

                {showEmptyRegions && (
                  <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
                    {emptyRegions.map((region) => (
                      <button
                        key={region.id}
                        type="button"
                        onClick={() => openUploadModal({ preselectedRegions: [region.id] })}
                        className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-xl border border-dashed border-[#cbd6e2] bg-[#f8fafc] px-3.5 py-2 text-left text-sm font-medium text-[#475569] hover:border-[#205eb5] hover:bg-[#eaf3ff] hover:text-[#17283e]"
                      >
                        <span className="truncate">{region.label}</span>
                        <Plus className="h-4 w-4 shrink-0 text-[#205eb5]" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* Region level: condition/category folders */}
        {activeRegion && !activeCategoryMeta && categories.length > 0 && (
          <section aria-label="Category folders">
            <h2 className="mb-3.5 text-lg font-bold text-[#17283e]">Folders</h2>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((cat) => (
                <Link
                  key={cat.categoryId}
                  to={`/records/${activeRegion}/${cat.categoryId}`}
                  className="group flex min-h-[78px] items-center gap-3.5 rounded-[14px] border border-[#e3e9ef] bg-white px-4 py-4 hover:border-[#bfd4f2] hover:bg-[#fafcff]"
                >
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px]"
                    style={{
                      backgroundColor: REGION_MAP[activeRegion].accentTint,
                      color: REGION_MAP[activeRegion].accent,
                    }}
                  >
                    <Folder
                      className="h-6 w-6"
                      fill="currentColor"
                      fillOpacity={0.28}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-bold text-[#17283e] group-hover:text-[#205eb5]">
                      {cat.categoryName}
                    </p>
                    <p className="text-sm text-[#58697e]">
                      {cat.count} {cat.count === 1 ? 'report' : 'reports'}
                    </p>
                  </div>
                  <ChevronRight
                    className="h-4.5 w-4.5 text-[#9eb3c9] group-hover:text-[#205eb5]"
                    aria-hidden="true"
                  />
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Records list inside same calm panel */}
        <section ref={listSectionRef} aria-label="Documents list">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-[#17283e]">
              {activeCategoryMeta
                ? `${activeCategoryMeta.categoryName} reports`
                : activeRegion
                  ? `All reports in ${REGION_MAP[activeRegion].label}`
                  : query.trim()
                    ? `Search results (${visibleDocuments.length})`
                    : 'All reports'}
            </h2>
            {!activeRegion && !query.trim() && (
              <button
                type="button"
                onClick={() => openPackModal()}
                className="cursor-pointer text-sm font-semibold text-[#205eb5] hover:underline"
              >
                Create visit pack
              </button>
            )}
            {query.trim() && (
              <Button variant="ghost" size="sm" onClick={() => setQuery('')}>
                Clear search
              </Button>
            )}
          </div>

          {visibleDocuments.length === 0 ? (
            <EmptyState
              className="mt-2 border-0 bg-[#f8fafd]"
              title={
                query.trim()
                  ? 'No matching reports'
                  : session.documents.length === 0
                    ? UI_COPY.emptyVaultPrompt
                    : 'No reports here yet'
              }
              description={
                query.trim()
                  ? `Nothing matched “${query.trim()}”.`
                  : 'Upload a PDF or photo to add it to this body part.'
              }
              action={
                query.trim() ? (
                  <Button variant="secondary" onClick={() => setQuery('')}>
                    Clear search
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    onClick={() =>
                      openUploadModal({
                        preselectedRegions: activeRegion ? [activeRegion] : undefined,
                        preselectedCategory: activeCategoryMeta?.categoryName,
                      })
                    }
                  >
                    Upload report
                  </Button>
                )
              }
            />
          ) : (
            <>
              <ul className="divide-y divide-[#eaf0f4]">
                {pagedDocuments.map((doc) => {
                  const primary = REGION_MAP[doc.regionIds[0]] ?? REGION_MAP.general
                  const Icon = getDocumentIcon(doc)
                  return (
                    <li key={doc.id}>
                      <Link
                        to={`/record/${doc.id}`}
                        className="group -mx-2 flex min-h-[72px] items-center gap-3.5 rounded-xl px-2 py-3 hover:bg-[#f7fafd]"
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
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[15px] font-bold text-[#17283e] group-hover:text-[#205eb5]">
                              {doc.title}
                            </span>
                            {doc.review === 'needs-review' && (
                              <Badge tone="warning">Needs review</Badge>
                            )}
                          </div>
                          <p className="mt-0.5 text-sm text-[#58697e]">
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

              <Pagination
                totalItems={totalItems}
                currentPage={currentPage}
                pageSize={pageSize}
                itemLabel="reports"
                ariaLabel="Reports pagination"
                onPageChange={goToPage}
              />
            </>
          )}
        </section>
      </div>
    </div>
  )
}
