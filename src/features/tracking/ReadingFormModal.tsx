import { useRef, useState } from 'react'
import type { GlucoseContext, MetricKey, Reading } from '../../domain/models'
import {
  formatInstantLocal,
  localDateTimeInputToInstant,
  toLocalDateTimeInput,
} from '../../domain/dates'
import {
  METRIC_META,
  METRIC_ORDER,
  formatReadingDisplay,
  getAffectedPacksAndGrants,
} from '../../domain/selectors'
import {
  findDuplicateReading,
  validateReadingDraft,
  type ReadingDraftInput,
  type ValidationErrors,
} from '../../domain/validation'
import { UI_COPY } from '../../data/fixtures'
import { useClock } from '../../app/ClockContext'
import { useSession, type ReadingModalConfig } from '../../app/SessionContext'
import { Button, ConfirmDialog, FormField, INPUT_CLASS, Modal } from '../../ui/primitives'

export function ReadingFormModal() {
  const { readingModal } = useSession()
  if (!readingModal.open) return null
  const key = readingModal.editing
    ? `edit-${readingModal.editing.id}`
    : `new-${readingModal.metric ?? 'bp'}`
  return <ReadingFormModalInner key={key} readingModal={readingModal} />
}

function ReadingFormModalInner({ readingModal }: { readingModal: ReadingModalConfig }) {
  const { nowMs } = useClock()
  const { session, closeReadingModal, saveReading, updateReading, pushToast, openReadingModal } =
    useSession()

  const editing = readingModal.editing
  const [metric, setMetric] = useState<MetricKey>(editing?.metric ?? readingModal.metric ?? 'bp')
  const [systolic, setSystolic] = useState(editing?.metric === 'bp' ? String(editing.systolic) : '')
  const [diastolic, setDiastolic] = useState(
    editing?.metric === 'bp' ? String(editing.diastolic) : '',
  )
  const [value, setValue] = useState(editing && editing.metric !== 'bp' ? String(editing.value) : '')
  const [context, setContext] = useState<GlucoseContext>(
    editing?.metric === 'glucose' ? editing.context : 'unspecified',
  )
  const [measuredInput, setMeasuredInput] = useState(() =>
    editing ? toLocalDateTimeInput(editing.measuredAt) : toLocalDateTimeInput(nowMs),
  )
  const [note, setNote] = useState(editing?.note ?? '')
  const [errors, setErrors] = useState<ValidationErrors>({})
  const [duplicateMatch, setDuplicateMatch] = useState<Reading | null>(null)
  const [pendingGrantWarning, setPendingGrantWarning] = useState<{
    draft: ReadingDraftInput
    grantRecipients: string[]
  } | null>(null)
  const savingRef = useRef(false)

  const commitDraft = (draft: ReadingDraftInput) => {
    if (savingRef.current) return
    savingRef.current = true
    try {
      if (editing) {
        const res = updateReading(editing.id, draft)
        if (!res.ok) {
          setErrors(res.errors)
          return
        }
        pushToast({
          message:
            res.data.revokedGrantIds.length > 0
              ? `Reading updated. Access was stopped for ${res.data.revokedGrantIds.length} active ${res.data.revokedGrantIds.length === 1 ? 'preview' : 'previews'}.`
              : 'Reading updated.',
        })
      } else {
        const res = saveReading(draft)
        if (!res.ok) {
          setErrors(res.errors)
          return
        }
        pushToast({ message: `${METRIC_META[metric].label} reading saved.` })
      }
      closeReadingModal()
    } finally {
      savingRef.current = false
    }
  }

  const buildDraft = (): { ok: true; draft: ReadingDraftInput } | { ok: false } => {
    const measuredAt = localDateTimeInputToInstant(measuredInput)
    if (!measuredAt) {
      setErrors({ measuredAt: 'Enter a valid local date and time.' })
      return { ok: false }
    }
    const draft: ReadingDraftInput = {
      metric,
      systolic: metric === 'bp' ? systolic : undefined,
      diastolic: metric === 'bp' ? diastolic : undefined,
      value: metric === 'bp' ? undefined : value,
      context: metric === 'glucose' ? context : undefined,
      measuredAt,
      note,
    }
    const validation = validateReadingDraft(draft, nowMs)
    if (!validation.ok) {
      setErrors(validation.errors)
      return { ok: false }
    }
    setErrors({})
    return { ok: true, draft }
  }

  const handleSubmit = (skipDuplicateCheck = false) => {
    if (savingRef.current) return
    const built = buildDraft()
    if (!built.ok) return

    if (!skipDuplicateCheck) {
      const dup = findDuplicateReading(
        session.readings,
        built.draft.metric,
        built.draft.measuredAt,
        editing?.id,
      )
      if (dup) {
        setDuplicateMatch(dup)
        return
      }
    }

    if (editing) {
      const refs = getAffectedPacksAndGrants(session, 'reading', editing.id, nowMs)
      if (refs.activeGrants.length > 0) {
        setPendingGrantWarning({
          draft: built.draft,
          grantRecipients: refs.activeGrants.map((g) => g.recipient),
        })
        return
      }
    }

    commitDraft(built.draft)
  }

  return (
    <>
      <Modal
        open={!pendingGrantWarning}
        title={editing ? 'Edit reading' : 'Add reading'}
        description="Source: Manual. Values are stored as entered with no automated health interpretation."
        onClose={closeReadingModal}
        maxWidth="md"
        footer={
          <>
            <Button variant="secondary" onClick={closeReadingModal}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => handleSubmit(false)}>
              {editing ? 'Save changes' : 'Save reading'}
            </Button>
          </>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            handleSubmit(false)
          }}
          noValidate
          className="flex flex-col gap-4"
        >
          <FormField label="Metric" htmlFor="reading-metric" required>
            <select
              id="reading-metric"
              value={metric}
              disabled={Boolean(editing)}
              onChange={(e) => {
                setMetric(e.target.value as MetricKey)
                setErrors({})
                setDuplicateMatch(null)
              }}
              className={INPUT_CLASS}
            >
              {METRIC_ORDER.map((m) => (
                <option key={m} value={m}>
                  {METRIC_META[m].label} ({METRIC_META[m].unit})
                </option>
              ))}
            </select>
          </FormField>

          {metric === 'bp' ? (
            <div className="flex flex-col gap-1.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FormField label="Systolic (mmHg)" htmlFor="reading-systolic" required>
                  <div className="flex items-center gap-2">
                    <input
                      id="reading-systolic"
                      type="text"
                      inputMode="numeric"
                      value={systolic}
                      onChange={(e) => {
                        setSystolic(e.target.value)
                        if (errors.bp) setErrors((prev) => ({ ...prev, bp: '' }))
                      }}
                      placeholder="e.g. 121"
                      className={INPUT_CLASS}
                    />
                    <span className="shrink-0 text-xs font-medium text-[#52657A]">mmHg</span>
                  </div>
                </FormField>
                <FormField label="Diastolic (mmHg)" htmlFor="reading-diastolic" required>
                  <div className="flex items-center gap-2">
                    <input
                      id="reading-diastolic"
                      type="text"
                      inputMode="numeric"
                      value={diastolic}
                      onChange={(e) => {
                        setDiastolic(e.target.value)
                        if (errors.bp) setErrors((prev) => ({ ...prev, bp: '' }))
                      }}
                      placeholder="e.g. 79"
                      className={INPUT_CLASS}
                    />
                    <span className="shrink-0 text-xs font-medium text-[#52657A]">mmHg</span>
                  </div>
                </FormField>
              </div>
              {errors.bp && (
                <p role="alert" className="text-xs font-medium text-[#9A2237]">
                  {errors.bp}
                </p>
              )}
              <p className="text-xs text-[#52657A]">
                Both numbers are saved together as one blood pressure entry (positive whole numbers).
              </p>
            </div>
          ) : (
            <FormField
              label={`${METRIC_META[metric].label} (${METRIC_META[metric].unit})`}
              htmlFor="reading-value"
              hint={
                metric === 'pulse'
                  ? 'Positive whole number in bpm.'
                  : `Positive number in ${METRIC_META[metric].unit}, up to 2 decimal places.`
              }
              error={errors.value}
              required
            >
              <div className="flex items-center gap-2">
                <input
                  id="reading-value"
                  type="text"
                  inputMode={metric === 'pulse' ? 'numeric' : 'decimal'}
                  value={value}
                  onChange={(e) => {
                    setValue(e.target.value)
                    if (errors.value) setErrors((prev) => ({ ...prev, value: '' }))
                  }}
                  placeholder={metric === 'weight' ? 'e.g. 72.4' : metric === 'pulse' ? 'e.g. 72' : 'e.g. 102'}
                  className={INPUT_CLASS}
                />
                <span className="shrink-0 text-xs font-medium text-[#52657A]">
                  {METRIC_META[metric].unit}
                </span>
              </div>
            </FormField>
          )}

          {metric === 'glucose' && (
            <FormField label="Context (optional)" htmlFor="reading-context" error={errors.context}>
              <select
                id="reading-context"
                value={context}
                onChange={(e) => setContext(e.target.value as GlucoseContext)}
                className={INPUT_CLASS}
              >
                <option value="unspecified">Unspecified</option>
                <option value="fasting">Fasting</option>
                <option value="after-meal">After meal</option>
                <option value="other">Other</option>
              </select>
            </FormField>
          )}

          <FormField
            label="Measured on (local date and time)"
            htmlFor="reading-measured-at"
            hint={`Future times after ${formatInstantLocal(new Date(nowMs).toISOString())} are not allowed.`}
            error={errors.measuredAt}
            required
          >
            <input
              id="reading-measured-at"
              type="datetime-local"
              value={measuredInput}
              onChange={(e) => {
                setMeasuredInput(e.target.value)
                setDuplicateMatch(null)
                if (errors.measuredAt) setErrors((prev) => ({ ...prev, measuredAt: '' }))
              }}
              className={INPUT_CLASS}
            />
          </FormField>

          <FormField
            label="Private note (optional)"
            htmlFor="reading-note"
            hint={`${UI_COPY.privateNotesHint} (${note.length}/300)`}
            error={errors.note}
          >
            <textarea
              id="reading-note"
              rows={2}
              maxLength={300}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional personal reminder"
              className={`${INPUT_CLASS} min-h-20 resize-y`}
            />
          </FormField>

          {duplicateMatch && (
            <div
              role="alert"
              className="rounded-xl border border-[#F6D6A8] bg-[#FEF4E6] p-3 text-sm text-[#6B3A05]"
            >
              <p className="font-semibold">A reading for this metric and time already exists</p>
              <p className="mt-0.5 text-xs">
                Existing entry: {formatReadingDisplay(duplicateMatch)} on{' '}
                {formatInstantLocal(duplicateMatch.measuredAt)}.
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setDuplicateMatch(null)
                    openReadingModal({ editing: duplicateMatch })
                  }}
                >
                  Edit existing
                </Button>
                <Button size="sm" variant="primary" onClick={() => handleSubmit(true)}>
                  Save as separate reading
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setDuplicateMatch(null)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingGrantWarning)}
        title="Stop access to save changes?"
        message={
          <p>
            This reading is currently open to{' '}
            <strong>{pendingGrantWarning?.grantRecipients.join(', ')}</strong>. Saving changes will
            stop their access right away and close any open preview.
          </p>
        }
        confirmLabel="Stop access and save"
        tone="danger"
        onConfirm={() => {
          if (pendingGrantWarning) {
            const draft = pendingGrantWarning.draft
            setPendingGrantWarning(null)
            commitDraft(draft)
          }
        }}
        onCancel={() => setPendingGrantWarning(null)}
      />
    </>
  )
}
