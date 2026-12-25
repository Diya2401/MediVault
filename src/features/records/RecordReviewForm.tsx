import { useId } from 'react'
import type { DocumentType, Region } from '../../domain/models'
import { REGIONS } from '../../domain/regions'
import { toggleRegionSelection, type DocumentDraft, type ValidationErrors } from '../../domain/validation'
import { UI_COPY } from '../../data/fixtures'
import { FormField, INPUT_CLASS } from '../../ui/primitives'

export interface RecordReviewFormProps {
  draft: DocumentDraft
  errors: ValidationErrors
  existingCategories: readonly string[]
  onChange: (next: DocumentDraft) => void
  onSubmit: () => void
  idPrefix?: string
}

const DOC_TYPES: Array<{ value: DocumentType; label: string }> = [
  { value: 'report', label: 'Report' },
  { value: 'prescription', label: 'Prescription' },
  { value: 'scan', label: 'Scan / Imaging' },
  { value: 'visit', label: 'Visit note' },
  { value: 'other', label: 'Other' },
]

export function RecordReviewForm({
  draft,
  errors,
  existingCategories,
  onChange,
  onSubmit,
  idPrefix = 'doc',
}: RecordReviewFormProps) {
  const datalistId = useId()

  const toggleRegion = (region: Region) => {
    onChange({
      ...draft,
      regionIds: toggleRegionSelection(draft.regionIds, region),
    })
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
      noValidate
      className="flex flex-col gap-4"
    >
      <p className="rounded-xl border border-[#DBE4EE] bg-[#F8FAFD] px-3 py-2 text-xs text-[#52657A]">
        {UI_COPY.documentReviewPrompt}
      </p>

      <FormField label="Document title" htmlFor={`${idPrefix}-title`} error={errors.title} required>
        <input
          id={`${idPrefix}-title`}
          type="text"
          value={draft.title}
          onChange={(e) => onChange({ ...draft, title: e.target.value })}
          placeholder="e.g. Left knee X-ray"
          className={INPUT_CLASS}
        />
      </FormField>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FormField
          label="Document date"
          htmlFor={`${idPrefix}-date`}
          error={errors.documentDate}
          required
        >
          <input
            id={`${idPrefix}-date`}
            type="date"
            value={draft.documentDate}
            onChange={(e) => onChange({ ...draft, documentDate: e.target.value })}
            className={INPUT_CLASS}
          />
        </FormField>

        <FormField label="Document type" htmlFor={`${idPrefix}-type`} error={errors.type} required>
          <select
            id={`${idPrefix}-type`}
            value={draft.type}
            onChange={(e) => onChange({ ...draft, type: e.target.value as DocumentType })}
            className={INPUT_CLASS}
          >
            {DOC_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </FormField>
      </div>

      <FormField
        label="Condition / category folder"
        htmlFor={`${idPrefix}-category`}
        hint="Reuses an existing folder when the name matches (ignoring case)."
        error={errors.categoryName}
        required
      >
        <input
          id={`${idPrefix}-category`}
          type="text"
          list={datalistId}
          value={draft.categoryName}
          onChange={(e) => onChange({ ...draft, categoryName: e.target.value })}
          placeholder="e.g. Knee injury, Cardiology"
          className={INPUT_CLASS}
        />
        <datalist id={datalistId}>
          {existingCategories.map((cat) => (
            <option key={cat} value={cat} />
          ))}
        </datalist>
      </FormField>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium text-[#15263F]">
          Body region tags <span className="text-[#9A2237]" aria-hidden="true">*</span>
        </legend>
        <p className="text-xs text-[#52657A]">
          Select one or more regions, or choose <strong>General</strong> for whole-body records
          (General clears specific body regions).
        </p>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Body regions">
          {REGIONS.map((region) => {
            const selected = draft.regionIds.includes(region.id)
            return (
              <button
                key={region.id}
                type="button"
                aria-pressed={selected}
                onClick={() => toggleRegion(region.id)}
                className={`inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                  selected
                    ? 'border-[#205EB5] bg-[#EAF3FF] text-[#1355A8]'
                    : 'border-[#DBE4EE] bg-white text-[#52657A] hover:border-[#BFD4F2] hover:text-[#15263F]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: selected ? region.accent : '#CBD6E2' }}
                />
                {region.label}
              </button>
            )
          })}
        </div>
        {errors.regionIds && (
          <p role="alert" className="text-xs font-medium text-[#9A2237]">
            {errors.regionIds}
          </p>
        )}
      </fieldset>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FormField label="Provider / clinic (optional)" htmlFor={`${idPrefix}-provider`}>
          <input
            id={`${idPrefix}-provider`}
            type="text"
            value={draft.provider ?? ''}
            onChange={(e) => onChange({ ...draft, provider: e.target.value })}
            placeholder="e.g. City Imaging"
            className={INPUT_CLASS}
          />
        </FormField>

        <div className="flex items-end pb-1">
          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#DBE4EE] bg-[#F8FAFD] px-3 py-2 text-xs text-[#15263F]">
            <input
              type="checkbox"
              checked={draft.review === 'needs-review'}
              onChange={(e) =>
                onChange({
                  ...draft,
                  review: e.target.checked ? 'needs-review' : 'verified',
                })
              }
              className="mt-0.5 h-4 w-4 rounded border-[#CBD6E2] accent-[#205EB5]"
            />
            <span>
              <strong className="block font-semibold">Needs review</strong>
              <span className="text-[#52657A]">Flag unclear handwriting or missing details</span>
            </span>
          </label>
        </div>
      </div>

      <FormField
        label="Note / Summary (optional)"
        htmlFor={`${idPrefix}-summary`}
        hint="Enter your own note. Local uploads are never automatically analysed or summarised."
      >
        <textarea
          id={`${idPrefix}-summary`}
          rows={2}
          value={draft.summary ?? ''}
          onChange={(e) => onChange({ ...draft, summary: e.target.value })}
          placeholder="Optional note or short context"
          className={`${INPUT_CLASS} min-h-20 resize-y`}
        />
      </FormField>
    </form>
  )
}
