import { describe, expect, test } from 'vitest'
import { grantStatus } from './models'
import {
  buildTimeline,
  countTimelineItems,
  filterReadingsByWindow,
  getLatestReadings,
  getRegionCounts,
  listByRegion,
  searchDocuments,
} from './selectors'
import { makeSession, testNow } from '../data/fixtures'

const nowMs = Date.parse(testNow)

describe('selectors against Indian sample fixtures', () => {
  test('counts distinct saved documents per region including separate lower-back and upper-back', () => {
    const s = makeSession('sample')
    const counts = getRegionCounts(s.documents)
    expect(counts.head).toBe(3)
    expect(counts.chest).toBe(3)
    expect(counts.abdomen).toBe(2)
    expect(counts.lk).toBe(2)
    expect(counts.general).toBe(2)
    expect(counts['lower-back']).toBe(1)
    expect(counts['upper-back']).toBe(0)
    expect(counts.rk).toBe(0)
  })

  test('multi-region document search returns unique entry once', () => {
    const s = makeSession('sample')
    const multi = { ...s.documents[0], id: 'd99', title: 'Arm and hand check', regionIds: ['ra', 'rh'] as const }
    const docs = [...s.documents, { ...multi, regionIds: [...multi.regionIds] }]
    expect(listByRegion(docs, 'ra').map((d) => d.id)).toEqual(['d99'])
    expect(listByRegion(docs, 'rh').map((d) => d.id)).toEqual(['d99'])
    expect(searchDocuments(docs, 'arm and hand check').map((d) => d.id)).toEqual(['d99'])
    const timeline = buildTimeline(docs, [], 'documents')
    expect(timeline.flatMap((g) => g.items).filter((i) => i.id === 'd99')).toHaveLength(1)
  })

  test('Cardiology folder under chest returns d1 and d2 only', () => {
    const s = makeSession('sample')
    expect(listByRegion(s.documents, 'chest', 'c1').map((d) => d.id)).toEqual(['d1', 'd2'])
    expect(listByRegion(s.documents, 'chest', 'c2').map((d) => d.id)).toEqual(['d3'])
  })

  test('timeline counts are All=69, Documents=13, Readings=56', () => {
    const s = makeSession('sample')
    expect(countTimelineItems(buildTimeline(s.documents, s.readings, 'all'))).toBe(69)
    expect(countTimelineItems(buildTimeline(s.documents, s.readings, 'documents'))).toBe(13)
    expect(countTimelineItems(buildTimeline(s.documents, s.readings, 'readings'))).toBe(56)
  })

  test('document dates remain exact YYYY-MM-DD strings', () => {
    const s = makeSession('sample')
    const groups = buildTimeline(s.documents, [], 'documents')
    const ecgGroup = groups.find((g) => g.items.some((i) => i.id === 'd1'))
    expect(ecgGroup?.day).toBe('2026-12-21')
  })

  test('latest BP stays m2 even when m1 is inserted later; all 4 metrics seeded', () => {
    const s = makeSession('sample')
    const reordered = [...s.readings].reverse()
    const latest = getLatestReadings(reordered)
    expect(latest.bp?.id).toBe('m2')
    expect(latest.weight?.id).toBe('m3')
    expect(latest.glucose?.id).toBe('m5')
    expect(latest.pulse?.id).toBe('m6')
  })

  test('7-day and 30-day windows filter 14-day continuous BP readings accurately', () => {
    const s = makeSession('sample')
    const in7 = filterReadingsByWindow(s.readings, 'bp', '7d', nowMs, 'asc')
    expect(in7.map((r) => r.id)).toEqual(['bp10', 'bp11', 'm1', 'bp13', 'm2'])
    const in30 = filterReadingsByWindow(s.readings, 'bp', '30d', nowMs, 'asc')
    expect(in30).toHaveLength(14)
    const futureMs = Date.parse('2027-01-02T12:00:00Z')
    expect(filterReadingsByWindow(s.readings, 'bp', '7d', futureMs, 'asc')).toHaveLength(0)
    expect(filterReadingsByWindow(s.readings, 'bp', 'all', futureMs, 'asc')).toHaveLength(14)
  })

  test('grantStatus expires at exact expiry boundary', () => {
    const grant = {
      id: 'g1',
      packId: 'p1',
      recipient: 'Priya Patel',
      role: 'family' as const,
      documentIds: ['d1'],
      readingIds: [],
      createdAt: '2026-12-24T06:30:00Z',
      expiresAt: '2026-12-24T08:30:00Z',
    }
    expect(grantStatus(grant, Date.parse('2026-12-24T08:29:59.999Z'))).toBe('active')
    expect(grantStatus(grant, Date.parse('2026-12-24T08:30:00.000Z'))).toBe('expired')
    expect(
      grantStatus({ ...grant, revokedAt: '2026-12-24T07:00:00Z' }, Date.parse('2026-12-24T07:30:00Z')),
    ).toBe('revoked')
  })
})
