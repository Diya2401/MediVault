import { describe, expect, test } from 'vitest'
import { grantStatus } from '../domain/models'
import { isValidRegion } from '../domain/regions'
import { FileStore } from './fileStore'
import { openGrantOp } from './repository'
import { makeSession, testNow } from './fixtures'

describe('canonical static dataset integrity', () => {
  test('every reset/rebuild produces identical, independent static data', () => {
    const a = makeSession('sample')
    const b = makeSession('sample')
    expect(a).toEqual(b)

    a.documents[0].regionIds.length = 0
    a.packs[0].documentIds.length = 0
    a.grants[0].readingIds.length = 0

    const c = makeSession('sample')
    expect(c).toEqual(b)
    expect(makeSession('empty')).toEqual({
      documents: [],
      readings: [],
      packs: [],
      grants: [],
      activity: [],
    })
  })

  test('covers all regions, review flag, readings, packs, active/expired access, and valid references', () => {
    const s = makeSession('sample')
    const nowMs = Date.parse(testNow)

    // Unique IDs across every collection
    expect(new Set(s.documents.map((d) => d.id)).size).toBe(13)
    expect(new Set(s.readings.map((r) => r.id)).size).toBe(56)
    expect(s.readings.filter((r) => r.metric === 'bp')).toHaveLength(14)
    expect(s.readings.filter((r) => r.metric === 'weight')).toHaveLength(14)
    expect(s.readings.filter((r) => r.metric === 'pulse')).toHaveLength(14)
    expect(s.readings.filter((r) => r.metric === 'glucose')).toHaveLength(14)
    expect(new Set(s.packs.map((p) => p.id)).size).toBe(2)
    expect(new Set(s.grants.map((g) => g.id)).size).toBe(2)
    expect(new Set(s.activity.map((a) => a.id)).size).toBe(3)

    // Valid regions & General exclusivity
    for (const d of s.documents) {
      expect(d.regionIds.length).toBeGreaterThan(0)
      expect(d.regionIds.every(isValidRegion)).toBe(true)
      if (d.regionIds.includes('general')) {
        expect(d.regionIds).toEqual(['general'])
      }
    }

    // Region distribution
    expect(s.documents.filter((d) => d.regionIds.includes('head'))).toHaveLength(3)
    expect(s.documents.filter((d) => d.regionIds.includes('chest'))).toHaveLength(3)
    expect(s.documents.filter((d) => d.regionIds.includes('abdomen'))).toHaveLength(2)
    expect(s.documents.filter((d) => d.regionIds.includes('lk'))).toHaveLength(2)
    expect(s.documents.filter((d) => d.regionIds.includes('general'))).toHaveLength(2)
    expect(s.documents.filter((d) => d.regionIds.includes('lower-back'))).toHaveLength(1)
    expect(s.documents.filter((d) => d.review === 'needs-review')).toHaveLength(1)

    // Referential integrity for packs & grants
    const docIds = new Set(s.documents.map((d) => d.id))
    const readingIds = new Set(s.readings.map((r) => r.id))
    const packIds = new Set(s.packs.map((p) => p.id))

    for (const p of s.packs) {
      expect(p.documentIds.every((id) => docIds.has(id))).toBe(true)
      expect(p.readingIds.every((id) => readingIds.has(id))).toBe(true)
    }
    for (const g of s.grants) {
      expect(packIds.has(g.packId)).toBe(true)
      expect(g.documentIds.every((id) => docIds.has(id))).toBe(true)
      expect(g.readingIds.every((id) => readingIds.has(id))).toBe(true)
    }

    // Active (g1) & Expired (g2) status at testNow, and private note stripped on g1 open
    const g1 = s.grants.find((g) => g.id === 'g1')!
    const g2 = s.grants.find((g) => g.id === 'g2')!
    expect(grantStatus(g1, nowMs)).toBe('active')
    expect(grantStatus(g1, nowMs + 2 * 3_600_000)).toBe('expired')
    expect(grantStatus(g2, nowMs)).toBe('expired')

    const store = new FileStore()
    expect(store.getActiveUrlCount()).toBe(0)
    const openG1 = openGrantOp(s, 'g1', nowMs)
    expect(openG1.denied).toBe(false)
    expect(openG1.payload?.documents.map((d) => d.id)).toEqual(['d1', 'd2'])
    expect(openG1.payload?.readings.map((r) => r.id)).toEqual(['m2'])
    expect('note' in (openG1.payload?.readings[0] ?? {})).toBe(false)
  })
})
