import {
  grantStatus,
  type Day,
  type DemoGrant,
  type DocumentRecord,
  type GlucoseContext,
  type ID,
  type MetricKey,
  type PublicReading,
  type Reading,
  type Region,
  type Session,
  type VisitPack,
} from './models'
import { isInstantInLocalWindow, toLocalDay, type TimeWindow } from './dates'
import { REGIONS, REGION_MAP } from './regions'

export const METRIC_META: Record<
  MetricKey,
  { key: MetricKey; label: string; shortLabel: string; unit: string; step: 'integer' | 'decimal' }
> = {
  bp: { key: 'bp', label: 'Blood pressure (BP)', shortLabel: 'BP', unit: 'mmHg', step: 'integer' },
  weight: { key: 'weight', label: 'Weight', shortLabel: 'Weight', unit: 'kg', step: 'decimal' },
  pulse: { key: 'pulse', label: 'Pulse', shortLabel: 'Pulse', unit: 'bpm', step: 'integer' },
  glucose: { key: 'glucose', label: 'Blood sugar', shortLabel: 'Sugar', unit: 'mg/dL', step: 'decimal' },
}

export const METRIC_ORDER: readonly MetricKey[] = ['bp', 'weight', 'pulse', 'glucose']

export const GLUCOSE_CONTEXT_LABELS: Record<GlucoseContext, string> = {
  fasting: 'Fasting',
  'after-meal': 'After meal',
  other: 'Other',
  unspecified: 'Unspecified',
}

export function formatReadingValue(reading: Reading): string {
  if (reading.metric === 'bp') return `${reading.systolic}/${reading.diastolic}`
  return String(reading.value)
}

export function formatReadingDisplay(reading: Reading): string {
  return `${formatReadingValue(reading)} ${reading.unit}`
}

export function sortDocumentsNewestFirst(documents: readonly DocumentRecord[]): DocumentRecord[] {
  return [...documents].sort((a, b) => {
    if (a.documentDate !== b.documentDate) return a.documentDate < b.documentDate ? 1 : -1
    if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? 1 : -1
    return a.id.localeCompare(b.id)
  })
}

/**
 * Counts distinct saved document IDs per region.
 * Manual readings are intentionally excluded from this signature and never affect the map.
 */
export function getRegionCounts(documents: readonly DocumentRecord[]): Record<Region, number> {
  const sets = Object.fromEntries(REGIONS.map((r) => [r.id, new Set<ID>()])) as Record<
    Region,
    Set<ID>
  >
  for (const doc of documents) {
    for (const regionId of doc.regionIds) {
      if (sets[regionId]) {
        sets[regionId].add(doc.id)
      }
    }
  }
  return Object.fromEntries(REGIONS.map((r) => [r.id, sets[r.id].size])) as Record<Region, number>
}

export interface CategorySummary {
  categoryId: ID
  categoryName: string
  count: number
}

export function listCategoriesInRegion(
  documents: readonly DocumentRecord[],
  regionId: Region,
): CategorySummary[] {
  const map = new Map<ID, { categoryName: string; docIds: Set<ID> }>()
  for (const doc of documents) {
    if (!doc.regionIds.includes(regionId)) continue
    const entry = map.get(doc.categoryId)
    if (entry) {
      entry.docIds.add(doc.id)
    } else {
      map.set(doc.categoryId, { categoryName: doc.categoryName, docIds: new Set([doc.id]) })
    }
  }
  return Array.from(map.entries())
    .map(([categoryId, { categoryName, docIds }]) => ({
      categoryId,
      categoryName,
      count: docIds.size,
    }))
    .sort((a, b) => a.categoryName.localeCompare(b.categoryName))
}

export function listByRegion(
  documents: readonly DocumentRecord[],
  regionId: Region,
  categoryId?: ID,
): DocumentRecord[] {
  const filtered = documents.filter(
    (doc) =>
      doc.regionIds.includes(regionId) && (categoryId === undefined || doc.categoryId === categoryId),
  )
  return sortDocumentsNewestFirst(filtered)
}

export function searchDocuments(
  documents: readonly DocumentRecord[],
  rawQuery: string,
): DocumentRecord[] {
  const query = rawQuery.trim().toLowerCase()
  if (!query) return sortDocumentsNewestFirst(documents)

  const seen = new Set<ID>()
  const matches: DocumentRecord[] = []
  for (const doc of documents) {
    if (seen.has(doc.id)) continue
    const regionTokens = doc.regionIds
      .flatMap((rid) => {
        const meta = REGION_MAP[rid]
        return meta ? [rid, meta.label, ...meta.keywords] : [rid]
      })
      .join(' ')
    const haystack = [
      doc.title,
      doc.categoryName,
      doc.documentDate,
      doc.provider ?? '',
      doc.summary ?? '',
      doc.type,
      regionTokens,
    ]
      .join(' ')
      .toLowerCase()

    if (haystack.includes(query)) {
      seen.add(doc.id)
      matches.push(doc)
    }
  }
  return sortDocumentsNewestFirst(matches)
}

export function sortReadingsByMeasured(
  readings: readonly Reading[],
  direction: 'asc' | 'desc' = 'desc',
): Reading[] {
  const factor = direction === 'asc' ? 1 : -1
  return [...readings].sort((a, b) => {
    const tA = Date.parse(a.measuredAt)
    const tB = Date.parse(b.measuredAt)
    if (tA !== tB) return (tA - tB) * factor
    const cA = Date.parse(a.createdAt)
    const cB = Date.parse(b.createdAt)
    if (cA !== cB) return (cA - cB) * factor
    return a.id.localeCompare(b.id) * factor
  })
}

export function getLatestReadings(
  readings: readonly Reading[],
): Record<MetricKey, Reading | undefined> {
  const result: Record<MetricKey, Reading | undefined> = {
    bp: undefined,
    weight: undefined,
    pulse: undefined,
    glucose: undefined,
  }
  for (const reading of readings) {
    const current = result[reading.metric]
    if (!current) {
      result[reading.metric] = reading
      continue
    }
    const rMs = Date.parse(reading.measuredAt)
    const cMs = Date.parse(current.measuredAt)
    if (rMs > cMs || (rMs === cMs && Date.parse(reading.createdAt) > Date.parse(current.createdAt))) {
      result[reading.metric] = reading
    }
  }
  return result
}

export function filterReadingsByWindow(
  readings: readonly Reading[],
  metric: MetricKey,
  window: TimeWindow,
  nowMs: number,
  direction: 'asc' | 'desc' = 'asc',
): Reading[] {
  const filtered = readings.filter(
    (r) => r.metric === metric && isInstantInLocalWindow(r.measuredAt, window, nowMs),
  )
  return sortReadingsByMeasured(filtered, direction)
}

export type TimelineFilter = 'all' | 'documents' | 'readings'

export type TimelineItem =
  | {
      key: string
      kind: 'document'
      id: ID
      day: Day
      sortMs: number
      document: DocumentRecord
    }
  | {
      key: string
      kind: 'reading'
      id: ID
      day: Day
      sortMs: number
      reading: Reading
    }

export interface TimelineDayGroup {
  day: Day
  items: TimelineItem[]
}

export function buildTimeline(
  documents: readonly DocumentRecord[],
  readings: readonly Reading[],
  filter: TimelineFilter = 'all',
): TimelineDayGroup[] {
  const items: TimelineItem[] = []

  if (filter === 'all' || filter === 'documents') {
    for (const doc of documents) {
      // Keep document dates exact as YYYY-MM-DD calendar strings without UTC shift
      const [y, m, d] = doc.documentDate.split('-').map(Number)
      const sortMs = new Date(y, m - 1, d, 12, 0, 0, 0).getTime()
      items.push({
        key: `document:${doc.id}`,
        kind: 'document',
        id: doc.id,
        day: doc.documentDate,
        sortMs,
        document: doc,
      })
    }
  }

  if (filter === 'all' || filter === 'readings') {
    for (const reading of readings) {
      // Convert UTC instant to viewer's local day for display/grouping
      const day = toLocalDay(reading.measuredAt)
      items.push({
        key: `reading:${reading.id}`,
        kind: 'reading',
        id: reading.id,
        day,
        sortMs: Date.parse(reading.measuredAt),
        reading,
      })
    }
  }

  items.sort((a, b) => {
    if (a.day !== b.day) return a.day < b.day ? 1 : -1
    if (a.sortMs !== b.sortMs) return b.sortMs - a.sortMs
    return a.key.localeCompare(b.key)
  })

  const groups: TimelineDayGroup[] = []
  for (const item of items) {
    const last = groups[groups.length - 1]
    if (last && last.day === item.day) {
      last.items.push(item)
    } else {
      groups.push({ day: item.day, items: [item] })
    }
  }
  return groups
}

export function countTimelineItems(groups: readonly TimelineDayGroup[]): number {
  return groups.reduce((acc, g) => acc + g.items.length, 0)
}

export interface AffectedReferences {
  packs: VisitPack[]
  activeGrants: DemoGrant[]
  allGrants: DemoGrant[]
}

export function getAffectedPacksAndGrants(
  session: Session,
  kind: 'document' | 'reading',
  id: ID,
  nowMs: number,
): AffectedReferences {
  const packs = session.packs.filter((p) =>
    kind === 'document' ? p.documentIds.includes(id) : p.readingIds.includes(id),
  )
  const allGrants = session.grants.filter((g) =>
    kind === 'document' ? g.documentIds.includes(id) : g.readingIds.includes(id),
  )
  const activeGrants = allGrants.filter((g) => grantStatus(g, nowMs) === 'active')
  return { packs, activeGrants, allGrants }
}

export function listExistingCategories(documents: readonly DocumentRecord[]): string[] {
  const seen = new Set<string>()
  const names: string[] = []
  for (const doc of documents) {
    const key = doc.categoryName.trim().toLowerCase()
    if (!seen.has(key)) {
      seen.add(key)
      names.push(doc.categoryName)
    }
  }
  return names.sort((a, b) => a.localeCompare(b))
}

export function stripReadingNote(reading: Reading): PublicReading {
  const copy = { ...reading } as Reading
  delete copy.note
  return copy as PublicReading
}
