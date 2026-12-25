import { describe, expect, test } from 'vitest'
import { FileStore } from './fileStore'
import {
  grantAccessOp,
  openGrantOp,
  removeItemOp,
  resetSession,
  revokeGrantOp,
  saveDocumentOp,
  savePackOp,
  saveReadingOp,
  updateDocumentOp,
  updateReadingOp,
} from './repository'
import { testNow } from './fixtures'
import { getRegionCounts } from '../domain/selectors'

const nowMs = Date.parse(testNow)

describe('session repository invariants', () => {
  test('empty reset -> save chest report and BP reading leaves chest count 1 and reading separate', () => {
    const store = new FileStore()
    let session = resetSession('empty', store)
    expect(session.documents).toHaveLength(0)

    const docRes = saveDocumentOp(
      session,
      {
        title: 'Chest ECG',
        documentDate: '2026-12-24',
        type: 'report',
        regionIds: ['chest'],
        categoryName: 'Cardiology',
        review: 'verified',
      },
      store,
      nowMs,
    )
    expect(docRes.ok).toBe(true)
    if (!docRes.ok) return
    session = docRes.session

    const bpRes = saveReadingOp(
      session,
      { metric: 'bp', systolic: '120', diastolic: '80', measuredAt: '2026-12-24T06:00:00Z' },
      nowMs,
    )
    expect(bpRes.ok).toBe(true)
    if (!bpRes.ok) return
    session = bpRes.session

    expect(getRegionCounts(session.documents).chest).toBe(1)
    expect(session.readings).toHaveLength(1)
  })

  test('pack rejects empty selection and deduplicates IDs', () => {
    const store = new FileStore()
    const session = resetSession('sample', store)
    expect(savePackOp(session, 'Empty', [], [], nowMs).ok).toBe(false)

    const okRes = savePackOp(session, 'Cardiology', ['d1', 'd1', 'd2'], ['m2', 'm2'], nowMs)
    expect(okRes.ok).toBe(true)
    if (!okRes.ok) return
    expect(okRes.data.documentIds).toEqual(['d1', 'd2'])
    expect(okRes.data.readingIds).toEqual(['m2'])
  })

  test('grant snapshots IDs, strips private notes, ignores later pack edits, revokes & denies', () => {
    const store = new FileStore()
    let session = resetSession('sample', store)

    const packRes = savePackOp(session, 'Cardiology follow-up', ['d1', 'd2'], ['m2'], nowMs)
    if (!packRes.ok) throw new Error('pack failed')
    session = packRes.session

    const grantRes = grantAccessOp(session, packRes.data.id, 'Sister', 'family', 2, nowMs)
    if (!grantRes.ok) throw new Error('grant failed')
    session = grantRes.session

    // Append d3 to the pack after grant creation
    const editPackRes = savePackOp(session, 'Cardiology follow-up', ['d1', 'd2', 'd3'], ['m2'], nowMs, packRes.data.id)
    if (!editPackRes.ok) throw new Error('edit pack failed')
    session = editPackRes.session

    // Recipient still sees ONLY d1, d2, m2 without private note
    const openRes = openGrantOp(session, grantRes.data.id, nowMs + 1000)
    expect(openRes.denied).toBe(false)
    expect(openRes.payload?.documents.map((d) => d.id)).toEqual(['d1', 'd2'])
    expect(openRes.payload?.readings.map((r) => r.id)).toEqual(['m2'])
    expect('note' in (openRes.payload?.readings[0] ?? {})).toBe(false)
    session = openRes.session

    // Exact 2-hour expiry denies without reload
    const expRes = openGrantOp(session, grantRes.data.id, nowMs + 2 * 3_600_000)
    expect(expRes.denied).toBe(true)
    expect(expRes.status).toBe('expired')
    session = expRes.session

    // Revoke idempotency and denial
    const rev1 = revokeGrantOp(session, grantRes.data.id, nowMs + 5000)
    expect(rev1.ok).toBe(true)
    if (!rev1.ok) return
    session = rev1.session
    const activityLenAfterRevoke = session.activity.length
    const rev2 = revokeGrantOp(session, grantRes.data.id, nowMs + 6000)
    expect(rev2.ok).toBe(true)
    if (!rev2.ok) return
    expect(rev2.session.activity.length).toBe(activityLenAfterRevoke)

    const deniedAfterRevoke = openGrantOp(session, grantRes.data.id, nowMs + 7000)
    expect(deniedAfterRevoke.denied).toBe(true)
    expect(deniedAfterRevoke.status).toBe('revoked')

    // Unknown grant denied
    expect(openGrantOp(session, 'g-unknown', nowMs).denied).toBe(true)
  })

  test('editing or deleting an included item revokes affected grants and prunes empty packs', () => {
    const store = new FileStore()
    let session = resetSession('sample', store)

    const packRes = savePackOp(session, 'Only m2', [], ['m2'], nowMs)
    if (!packRes.ok) throw new Error('pack failed')
    session = packRes.session

    const grantRes = grantAccessOp(session, packRes.data.id, 'Dr. Mehta', 'doctor', 24, nowMs)
    if (!grantRes.ok) throw new Error('grant failed')
    session = grantRes.session

    // Edit reading m2 -> revokes grant, preserves createdAt
    const originalCreatedAt = session.readings.find((r) => r.id === 'm2')!.createdAt
    const editRes = updateReadingOp(
      session,
      'm2',
      { metric: 'bp', systolic: '122', diastolic: '78', measuredAt: '2026-12-22T03:00:00Z' },
      nowMs + 1000,
    )
    expect(editRes.ok).toBe(true)
    if (!editRes.ok) return
    session = editRes.session
    expect(editRes.data.reading.createdAt).toBe(originalCreatedAt)
    expect(editRes.data.revokedGrantIds).toContain(grantRes.data.id)
    expect(editRes.data.revokedGrantIds).toContain('g1')

    // Delete m2 -> removes empty pack p3 while keeping seeded p1 and p2 intact
    const delRes = removeItemOp(session, 'reading', 'm2', store, nowMs + 2000)
    expect(delRes.ok).toBe(true)
    if (!delRes.ok) return
    expect(delRes.data.removedPackIds).toEqual([packRes.data.id])
    expect(delRes.session.packs.map((p) => p.id)).toEqual(['p1', 'p2'])

    // Test document edit revocation too
    const docPack = savePackOp(session, 'ECG only', ['d1'], [], nowMs + 3000)
    if (!docPack.ok) throw new Error('doc pack failed')
    session = docPack.session
    const docGrant = grantAccessOp(session, docPack.data.id, 'Caregiver', 'caregiver', 2, nowMs + 4000)
    if (!docGrant.ok) throw new Error('doc grant failed')
    session = docGrant.session

    const dEdit = updateDocumentOp(
      session,
      'd1',
      {
        title: 'ECG report updated',
        documentDate: '2026-12-21',
        type: 'report',
        regionIds: ['chest'],
        categoryName: 'cardiology', // reuses existing c1 via case-fold
        review: 'verified',
      },
      store,
      nowMs + 5000,
    )
    expect(dEdit.ok).toBe(true)
    if (!dEdit.ok) return
    expect(dEdit.data.document.categoryId).toBe('c1')
    expect(dEdit.data.revokedGrantIds).toEqual([docGrant.data.id])
  })
})
