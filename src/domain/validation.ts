import type {
  Day,
  DocumentRecord,
  DocumentType,
  GlucoseContext,
  ID,
  Instant,
  MetricKey,
  Reading,
  Region,
} from './models'
import { isValidDay } from './dates'
import { isValidRegion } from './regions'
import { UI_COPY } from '../data/fixtures'

export const MAX_FILE_BYTES = 10 * 1024 * 1024 // 10 MiB

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.png', '.jpg', '.jpeg'])
const ALLOWED_MIME_TYPES = new Set(['application/pdf', 'image/png', 'image/jpeg'])
const ALLOWED_DOC_TYPES = new Set<DocumentType>(['report', 'prescription', 'scan', 'visit', 'other'])
const ALLOWED_GLUCOSE_CONTEXTS = new Set<GlucoseContext>([
  'fasting',
  'after-meal',
  'other',
  'unspecified',
])

export function validateUploadedFile(file: { name: string; size: number; type?: string }): string | null {
  if (file.size <= 0) {
    return 'This file appears to be empty. Choose a valid PDF, PNG or JPEG file.'
  }
  if (file.size > MAX_FILE_BYTES) {
    return 'File is larger than 10 MiB. Choose a smaller PDF, PNG or JPEG file.'
  }
  const lowerName = file.name.toLowerCase()
  const dotIdx = lowerName.lastIndexOf('.')
  const ext = dotIdx >= 0 ? lowerName.slice(dotIdx) : ''
  const mime = (file.type ?? '').toLowerCase()
  const mimeOk = mime ? ALLOWED_MIME_TYPES.has(mime) : false
  const extOk = ALLOWED_EXTENSIONS.has(ext)
  if (!mimeOk && !extOk) {
    return 'Unsupported format. Please choose a PDF, PNG or JPEG file up to 10 MiB.'
  }
  if (mime && !mimeOk) {
    return 'Unsupported file type. Please choose a PDF, PNG or JPEG file up to 10 MiB.'
  }
  return null
}

export function deriveTitleFromFilename(filename: string): string {
  const withoutExt = filename.replace(/\.[^.]+$/, '')
  const cleaned = withoutExt.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim()
  if (!cleaned) return 'Untitled document'
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1)
}

export function normalizeCategoryKey(label: string): string {
  return label.trim().toLowerCase().replace(/\s+/g, ' ')
}

export function resolveCategory(
  label: string,
  existingDocuments: readonly DocumentRecord[],
  createId: () => ID,
): { categoryId: ID; categoryName: string } {
  const trimmed = label.trim().replace(/\s+/g, ' ')
  const key = normalizeCategoryKey(trimmed)
  const existing = existingDocuments.find((d) => normalizeCategoryKey(d.categoryName) === key)
  if (existing) {
    return { categoryId: existing.categoryId, categoryName: existing.categoryName }
  }
  return { categoryId: createId(), categoryName: trimmed }
}

export function toggleRegionSelection(current: readonly Region[], toggled: Region): Region[] {
  if (toggled === 'general') {
    return current.includes('general') ? [] : ['general']
  }
  const withoutGeneral = current.filter((r) => r !== 'general')
  if (withoutGeneral.includes(toggled)) {
    return withoutGeneral.filter((r) => r !== toggled)
  }
  return [...withoutGeneral, toggled]
}

export function deduplicateRegions(regions: readonly Region[]): Region[] {
  return Array.from(new Set(regions))
}

export interface DocumentDraft {
  title: string
  documentDate: Day
  type: DocumentType
  regionIds: Region[]
  categoryName: string
  provider?: string
  summary?: string
  review: 'verified' | 'needs-review'
  source?: 'fixture' | 'local-file'
}

export interface ValidationErrors {
  [field: string]: string
}

export function validateDocumentDraft(draft: DocumentDraft): ValidationErrors {
  const errors: ValidationErrors = {}
  const title = draft.title.trim()
  if (!title) errors.title = 'Enter a document title.'

  if (!isValidDay(draft.documentDate)) {
    errors.documentDate = 'Enter a valid document date.'
  }

  if (!ALLOWED_DOC_TYPES.has(draft.type)) {
    errors.type = 'Choose a valid document type.'
  }

  const uniqueRegions = deduplicateRegions(draft.regionIds).filter(isValidRegion)
  if (uniqueRegions.length === 0) {
    errors.regionIds = 'Select at least one body region or General.'
  } else if (uniqueRegions.includes('general') && uniqueRegions.length > 1) {
    errors.regionIds = 'General cannot be combined with specific body regions.'
  }

  if (!draft.categoryName.trim()) {
    errors.categoryName = 'Enter a condition or category folder.'
  }

  return errors
}

export interface ReadingDraftInput {
  metric: MetricKey
  systolic?: string
  diastolic?: string
  value?: string
  context?: GlucoseContext
  measuredAt: Instant
  note?: string
}

export type ValidatedReadingPayload =
  | { metric: 'bp'; systolic: number; diastolic: number; unit: 'mmHg'; measuredAt: Instant; note?: string }
  | { metric: 'weight'; value: number; unit: 'kg'; measuredAt: Instant; note?: string }
  | { metric: 'pulse'; value: number; unit: 'bpm'; measuredAt: Instant; note?: string }
  | {
      metric: 'glucose'
      value: number
      unit: 'mg/dL'
      context: GlucoseContext
      measuredAt: Instant
      note?: string
    }

function parsePositiveInteger(raw: string | undefined): number | null {
  const s = (raw ?? '').trim()
  if (!/^\d+$/.test(s)) return null
  const n = Number(s)
  if (!Number.isFinite(n) || !Number.isInteger(n) || n <= 0) return null
  return n
}

function parsePositiveDecimal2(raw: string | undefined): number | null {
  const s = (raw ?? '').trim()
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null
  const n = Number(s)
  if (!Number.isFinite(n) || n <= 0) return null
  return n
}

export function validateReadingDraft(
  draft: ReadingDraftInput,
  nowMs: number,
): { ok: true; data: ValidatedReadingPayload } | { ok: false; errors: ValidationErrors } {
  const errors: ValidationErrors = {}

  const measuredMs = Date.parse(draft.measuredAt)
  if (!draft.measuredAt || !Number.isFinite(measuredMs)) {
    errors.measuredAt = 'Enter a valid local date and time.'
  } else if (measuredMs > nowMs) {
    errors.measuredAt = 'Measurement time cannot be in the future.'
  }

  const noteTrimmed = (draft.note ?? '').trim()
  if (noteTrimmed.length > 300) {
    errors.note = 'Private note must be 300 characters or fewer.'
  }

  if (draft.metric === 'bp') {
    const sysRaw = (draft.systolic ?? '').trim()
    const diaRaw = (draft.diastolic ?? '').trim()
    if (!sysRaw || !diaRaw) {
      errors.bp = UI_COPY.missingBpField
    } else {
      const sys = parsePositiveInteger(sysRaw)
      const dia = parsePositiveInteger(diaRaw)
      if (sys === null || dia === null) {
        errors.bp = 'Enter positive whole numbers for both systolic and diastolic values.'
      }
      if (Object.keys(errors).length === 0 && sys !== null && dia !== null) {
        return {
          ok: true,
          data: {
            metric: 'bp',
            systolic: sys,
            diastolic: dia,
            unit: 'mmHg',
            measuredAt: new Date(measuredMs).toISOString().replace(/\.\d{3}Z$/, 'Z'),
            note: noteTrimmed || undefined,
          },
        }
      }
    }
  } else if (draft.metric === 'weight') {
    const val = parsePositiveDecimal2(draft.value)
    if (val === null) {
      errors.value = 'Enter a positive weight in kg (up to 2 decimal places).'
    } else if (Object.keys(errors).length === 0) {
      return {
        ok: true,
        data: {
          metric: 'weight',
          value: val,
          unit: 'kg',
          measuredAt: new Date(measuredMs).toISOString().replace(/\.\d{3}Z$/, 'Z'),
          note: noteTrimmed || undefined,
        },
      }
    }
  } else if (draft.metric === 'pulse') {
    const val = parsePositiveInteger(draft.value)
    if (val === null) {
      errors.value = 'Enter a positive whole number in bpm.'
    } else if (Object.keys(errors).length === 0) {
      return {
        ok: true,
        data: {
          metric: 'pulse',
          value: val,
          unit: 'bpm',
          measuredAt: new Date(measuredMs).toISOString().replace(/\.\d{3}Z$/, 'Z'),
          note: noteTrimmed || undefined,
        },
      }
    }
  } else if (draft.metric === 'glucose') {
    const val = parsePositiveDecimal2(draft.value)
    const context = draft.context ?? 'unspecified'
    if (val === null) {
      errors.value = 'Enter a positive glucose value in mg/dL (up to 2 decimal places).'
    }
    if (!ALLOWED_GLUCOSE_CONTEXTS.has(context)) {
      errors.context = 'Choose a valid glucose context.'
    }
    if (Object.keys(errors).length === 0 && val !== null) {
      return {
        ok: true,
        data: {
          metric: 'glucose',
          value: val,
          unit: 'mg/dL',
          context,
          measuredAt: new Date(measuredMs).toISOString().replace(/\.\d{3}Z$/, 'Z'),
          note: noteTrimmed || undefined,
        },
      }
    }
  }

  return { ok: false, errors }
}

export function findDuplicateReading(
  readings: readonly Reading[],
  metric: MetricKey,
  measuredAt: Instant,
  excludeId?: ID,
): Reading | undefined {
  const targetMs = Date.parse(measuredAt)
  if (!Number.isFinite(targetMs)) return undefined
  const targetMinute = Math.floor(targetMs / 60_000)
  return readings.find(
    (r) =>
      r.id !== excludeId &&
      r.metric === metric &&
      Math.floor(Date.parse(r.measuredAt) / 60_000) === targetMinute,
  )
}
