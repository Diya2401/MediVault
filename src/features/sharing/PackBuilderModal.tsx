import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Activity, FileText, X } from 'lucide-react'
import type { ID } from '../../domain/models'
import { formatDayDisplay, formatInstantLocal } from '../../domain/dates'
import { REGIONS, REGION_MAP, isValidRegion } from '../../domain/regions'
import {
  GLUCOSE_CONTEXT_LABELS,
  METRIC_META,
  formatReadingDisplay,
  listByRegion,
  sortDocumentsNewestFirst,
  sortReadingsByMeasured,
} from '../../domain/selectors'
import { UI_COPY } from '../../data/fixtures'
import { useSession, type PackModalConfig } from '../../app/SessionContext'
import { Badge, Button, FormField, INPUT_CLASS, Modal } from '../../ui/primitives'

export function PackBuilderModal() {
  const { packModal } = useSession()
  if (!packModal.open) return null
  const key = packModal.editingPack
    ? `edit-${packModal.editingPack.id}`
    : `new-${packModal.initialRegionId ?? ''}-${packModal.initialCategoryId ?? ''}-${packModal.initialDocumentIds?.join(',') ?? ''}`
  return <PackBuilderModalInner key={key} packModal={packModal} />
}

function PackBuilderModalInner({ packModal }: { packModal: PackModalConfig }) {
  const navigate = useNavigate()
  const { session, closePackModal, savePack, pushToast } = useSession()

  const editing = packModal.editingPack

  const [initialState] = useState(() => {
    if (editing) {
      return {
        name: editing.name,
        docIds: [...editing.documentIds],
        readingIds: [...editing.readingIds],
        suggestionNote: null as string | null,
      }
    }
    // New packs ALWAYS start with zero readings selected
    if (packModal.initialDocumentIds && packModal.initialDocumentIds.length > 0) {
      return {
        name: 'Visit pack',
        docIds: Array.from(new Set(packModal.initialDocumentIds)),
        readingIds: [] as ID[],
        suggestionNote: `Preselected ${packModal.initialDocumentIds.length} record from the page you opened. Readings start unchecked.`,
      }
    }
    if (packModal.initialRegionId) {
      const suggested = listByRegion(
        session.documents,
        packModal.initialRegionId,
        packModal.initialCategoryId,
      )
      const uniqueIds = Array.from(new Set(suggested.map((d) => d.id)))
      const regionLabel = REGION_MAP[packModal.initialRegionId].label
      const catLabel =
        packModal.initialCategoryId && suggested[0]?.categoryName
          ? suggested[0].categoryName
          : undefined
      const totalInRegion = listByRegion(session.documents, packModal.initialRegionId).length
      const excludedCount = Math.max(0, totalInRegion - uniqueIds.length)
      const note = catLabel
        ? `Suggested ${uniqueIds.length} ${uniqueIds.length === 1 ? 'document' : 'documents'} from ${regionLabel} → ${catLabel}${excludedCount > 0 ? `. ${excludedCount} other ${excludedCount === 1 ? 'document' : 'documents'} in ${regionLabel} ${excludedCount === 1 ? 'was' : 'were'} not preselected.` : '.'} Readings start unchecked.`
        : `Suggested ${uniqueIds.length} ${uniqueIds.length === 1 ? 'document' : 'documents'} tagged to ${regionLabel}. Readings start unchecked.`
      return {
        name: catLabel ? `${catLabel} visit pack` : `${regionLabel} visit pack`,
        docIds: uniqueIds,
        readingIds: [] as ID[],
        suggestionNote: note,
      }
    }
    return {
      name: 'Cardiology follow-up',
      docIds: [] as ID[],
      readingIds: [] as ID[],
      suggestionNote: 'Choose the exact documents and readings to include. Readings start unchecked.',
    }
  })

  const [name, setName] = useState(initialState.name)
  const [selectedDocIds, setSelectedDocIds] = useState<ID[]>(initialState.docIds)
  const [selectedReadingIds, setSelectedReadingIds] = useState<ID[]>(initialState.readingIds)
  const suggestionNote = initialState.suggestionNote
  const [error, setError] = useState<string | null>(null)

  const allDocs = useMemo(
    () => sortDocumentsNewestFirst(session.documents),
    [session.documents],
  )
  const allReadings = useMemo(
    () => sortReadingsByMeasured(session.readings, 'desc'),
    [session.readings],
  )

  const docMap = useMemo(
    () => new Map(session.documents.map((d) => [d.id, d])),
    [session.documents],
  )

  const toggleDoc = (id: ID) => {
    setSelectedDocIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
    setError(null)
  }

  const toggleReading = (id: ID) => {
    setSelectedReadingIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
    setError(null)
  }

  const totalCount = selectedDocIds.length + selectedReadingIds.length
  const unselectedDocs = allDocs.filter((d) => !selectedDocIds.includes(d.id))

  const handleSave = () => {
    const res = savePack(name, selectedDocIds, selectedReadingIds, editing?.id)
    if (!res.ok) {
      const firstErr = Object.values(res.errors)[0] ?? 'Please check the visit pack selection.'
      setError(firstErr)
      return
    }
    pushToast({
      message: editing
        ? `Updated visit pack “${res.data.name}”. Earlier shares remain unchanged.`
        : `Created visit pack “${res.data.name}”.`,
      tone: 'success',
      actionLabel: 'Open pack',
      actionTo: `/pack/${res.data.id}`,
    })
    closePackModal()
    if (!editing) {
      navigate(`/pack/${res.data.id}`)
    }
  }

  return (
    <Modal
      open={true}
      title={editing ? 'Edit visit pack' : 'Create visit pack'}
      description={UI_COPY.visitPackPrompt}
      onClose={closePackModal}
      maxWidth="lg"
      footer={
        <>
          <div className="mr-auto text-xs font-medium text-[#52657A]">
            {selectedDocIds.length} {selectedDocIds.length === 1 ? 'document' : 'documents'} ·{' '}
            {selectedReadingIds.length} {selectedReadingIds.length === 1 ? 'reading' : 'readings'}
          </div>
          <Button variant="secondary" onClick={closePackModal}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={totalCount === 0 || !name.trim()}
            onClick={handleSave}
          >
            {editing ? 'Save pack changes' : 'Save visit pack'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <FormField label="Visit pack name" htmlFor="pack-name" required>
          <input
            id="pack-name"
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              setError(null)
            }}
            placeholder="e.g. Cardiology follow-up"
            className={INPUT_CLASS}
          />
        </FormField>

        {!editing && (
          <FormField
            label="Suggest reports by body part"
            htmlFor="pack-suggest-region"
            hint="Quickly selects reports from one folder. Readings always stay unchecked until you pick them."
          >
            <select
              id="pack-suggest-region"
              defaultValue={packModal.initialRegionId ?? ''}
              onChange={(e) => {
                const rid = e.target.value
                if (!rid || !isValidRegion(rid)) return
                const suggested = listByRegion(session.documents, rid)
                setSelectedDocIds(Array.from(new Set(suggested.map((d) => d.id))))
                setError(null)
              }}
              className={INPUT_CLASS}
            >
              <option value="">Choose a body part...</option>
              {REGIONS.filter((r) => listByRegion(session.documents, r.id).length > 0).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label} ({listByRegion(session.documents, r.id).length})
                </option>
              ))}
            </select>
          </FormField>
        )}

        {editing && (
          <p className="rounded-xl border border-[#C9DCF5] bg-[#EAF3FF] px-3 py-2 text-xs text-[#1355A8]">
            Changes update this pack only. People who already have access keep seeing only what
            you first approved.
          </p>
        )}

        {suggestionNote && (
          <p className="rounded-xl border border-[#DBE4EE] bg-[#F8FAFD] px-3 py-2 text-xs text-[#52657A]">
            {suggestionNote}
          </p>
        )}

        {/* Selected documents first */}
        <section aria-label="Selected documents">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#15263F]">
              Selected documents ({selectedDocIds.length})
            </h3>
          </div>

          {selectedDocIds.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#CBD6E2] bg-[#F8FAFD] px-3 py-3 text-xs text-[#52657A]">
              No reports selected. You can save a readings-only pack or add reports below.
            </p>
          ) : (
            <ul className="divide-y divide-[#EEF2F6] rounded-xl border border-[#DBE4EE] bg-white">
              {selectedDocIds.map((docId) => {
                const d = docMap.get(docId)
                if (!d) return null
                return (
                  <li key={d.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FileText className="h-4 w-4 shrink-0 text-[#205EB5]" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#15263F]">{d.title}</p>
                        <p className="truncate text-xs text-[#52657A]">
                          {d.regionIds.map((r) => REGION_MAP[r].label).join(', ')} ·{' '}
                          {d.categoryName} · {formatDayDisplay(d.documentDate)}
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Remove ${d.title} from pack`}
                      onClick={() => toggleDoc(d.id)}
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                      Remove
                    </Button>
                  </li>
                )
              })}
            </ul>
          )}

          {unselectedDocs.length > 0 && (
            <div className="mt-3">
              <p className="mb-1.5 text-xs font-medium text-[#52657A]">Add other saved documents</p>
              <ul className="divide-y divide-[#EEF2F6] rounded-xl border border-[#DBE4EE] bg-[#F8FAFD]">
                {unselectedDocs.map((d) => (
                  <li key={d.id}>
                    <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-[#EAF3FF]/50">
                      <input
                        type="checkbox"
                        checked={false}
                        onChange={() => toggleDoc(d.id)}
                        className="h-4 w-4 rounded border-[#CBD6E2] accent-[#205EB5]"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-[#15263F]">{d.title}</span>
                        <span className="block truncate text-xs text-[#52657A]">
                          {d.regionIds.map((r) => REGION_MAP[r].label).join(', ')} ·{' '}
                          {d.categoryName} · {formatDayDisplay(d.documentDate)}
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Add readings — explicitly opt-in, initially empty */}
        <section aria-label="Add readings">
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#15263F]">
              Add readings ({selectedReadingIds.length} selected)
            </h3>
            <Badge tone="blue">Opt-in only</Badge>
          </div>
          <p className="mb-2 text-xs text-[#52657A]">
            {UI_COPY.privateNotesHint} Later readings stay private automatically.
          </p>

          {allReadings.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#CBD6E2] bg-[#F8FAFD] px-3 py-3 text-xs text-[#52657A]">
              No readings added yet.
            </p>
          ) : (
            <ul className="divide-y divide-[#EEF2F6] rounded-xl border border-[#DBE4EE] bg-white">
              {allReadings.map((r) => {
                const checked = selectedReadingIds.includes(r.id)
                return (
                  <li key={r.id}>
                    <label className="flex cursor-pointer items-start gap-3 px-3 py-2.5 hover:bg-[#F8FAFD]">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleReading(r.id)}
                        className="mt-0.5 h-4 w-4 rounded border-[#CBD6E2] accent-[#205EB5]"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2 text-sm">
                          <Activity className="h-3.5 w-3.5 text-[#205EB5]" aria-hidden="true" />
                          <strong className="font-semibold text-[#15263F]">
                            {METRIC_META[r.metric].label}: {formatReadingDisplay(r)}
                          </strong>
                          {r.metric === 'glucose' && (
                            <Badge tone="muted">{GLUCOSE_CONTEXT_LABELS[r.context]}</Badge>
                          )}
                        </span>
                        <span className="mt-0.5 block text-xs text-[#52657A]">
                          {formatInstantLocal(r.measuredAt)} · Manual
                          {r.note ? ' · Has private note (excluded from preview)' : ''}
                        </span>
                      </span>
                    </label>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        {error && (
          <p role="alert" className="text-sm font-medium text-[#9A2237]">
            {error}
          </p>
        )}
      </div>
    </Modal>
  )
}
