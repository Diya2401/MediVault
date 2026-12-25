import { describe, expect, test } from 'vitest'
import {
  MAX_FILE_BYTES,
  deriveTitleFromFilename,
  findDuplicateReading,
  normalizeCategoryKey,
  toggleRegionSelection,
  validateDocumentDraft,
  validateReadingDraft,
  validateUploadedFile,
} from './validation'
import { makeSession, testNow } from '../data/fixtures'

const nowMs = Date.parse(testNow)

describe('file upload validation', () => {
  test('accepts PDF, PNG and JPEG up to 10 MiB', () => {
    expect(validateUploadedFile({ name: 'ecg.pdf', size: 1024, type: 'application/pdf' })).toBeNull()
    expect(validateUploadedFile({ name: 'scan.png', size: MAX_FILE_BYTES, type: 'image/png' })).toBeNull()
    expect(validateUploadedFile({ name: 'photo.jpg', size: 5000, type: 'image/jpeg' })).toBeNull()
  })

  test('rejects 12 MiB file, empty file, and unsupported formats', () => {
    expect(
      validateUploadedFile({ name: 'huge.pdf', size: 12 * 1024 * 1024, type: 'application/pdf' }),
    ).toMatch(/10 MiB/i)
    expect(validateUploadedFile({ name: 'notes.txt', size: 100, type: 'text/plain' })).toMatch(
      /unsupported/i,
    )
    expect(validateUploadedFile({ name: 'page.html', size: 100, type: 'text/html' })).toMatch(
      /unsupported/i,
    )
    expect(validateUploadedFile({ name: 'empty.pdf', size: 0, type: 'application/pdf' })).toMatch(
      /empty/i,
    )
  })

  test('derives clean draft title from filename', () => {
    expect(deriveTitleFromFilename('chest_xray-2026.pdf')).toBe('Chest xray 2026')
  })
})

describe('document validation & region exclusivity', () => {
  test('General is exclusive when toggling', () => {
    expect(toggleRegionSelection(['chest', 'ra'], 'general')).toEqual(['general'])
    expect(toggleRegionSelection(['general'], 'lk')).toEqual(['lk'])
    expect(toggleRegionSelection(['ra'], 'rh')).toEqual(['ra', 'rh'])
  })

  test('rejects combining General with body regions', () => {
    const errors = validateDocumentDraft({
      title: 'Test doc',
      documentDate: '2026-12-20',
      type: 'report',
      regionIds: ['general', 'chest'],
      categoryName: 'Routine',
      review: 'verified',
    })
    expect(errors.regionIds).toMatch(/cannot be combined/i)
  })

  test('normalises category keys case-insensitively', () => {
    expect(normalizeCategoryKey('  Cardiology   ')).toBe(normalizeCategoryKey('cardiology'))
  })
})

describe('reading validation', () => {
  test('requires both BP fields and uses exact copy', () => {
    const res = validateReadingDraft(
      { metric: 'bp', systolic: '122', diastolic: '', measuredAt: '2026-12-23T10:00:00Z' },
      nowMs,
    )
    expect(res.ok).toBe(false)
    if (!res.ok) {
      expect(res.errors.bp).toBe('Enter both blood pressure values.')
    }
  })

  test('rejects decimals for BP and pulse, allows up to 2 decimals for weight and glucose', () => {
    expect(
      validateReadingDraft(
        { metric: 'bp', systolic: '120.5', diastolic: '80', measuredAt: '2026-12-23T10:00:00Z' },
        nowMs,
      ).ok,
    ).toBe(false)
    expect(
      validateReadingDraft(
        { metric: 'pulse', value: '72.5', measuredAt: '2026-12-23T10:00:00Z' },
        nowMs,
      ).ok,
    ).toBe(false)
    expect(
      validateReadingDraft(
        { metric: 'weight', value: '72.45', measuredAt: '2026-12-23T10:00:00Z' },
        nowMs,
      ).ok,
    ).toBe(true)
    expect(
      validateReadingDraft(
        { metric: 'weight', value: '72.456', measuredAt: '2026-12-23T10:00:00Z' },
        nowMs,
      ).ok,
    ).toBe(false)
    expect(
      validateReadingDraft(
        { metric: 'glucose', value: '102.25', context: 'fasting', measuredAt: '2026-12-23T10:00:00Z' },
        nowMs,
      ).ok,
    ).toBe(true)
  })

  test('rejects zero, negative, non-finite, future timestamps, and overlong notes', () => {
    expect(
      validateReadingDraft({ metric: 'pulse', value: '0', measuredAt: '2026-12-23T10:00:00Z' }, nowMs).ok,
    ).toBe(false)
    expect(
      validateReadingDraft({ metric: 'weight', value: '-5', measuredAt: '2026-12-23T10:00:00Z' }, nowMs).ok,
    ).toBe(false)
    expect(
      validateReadingDraft({ metric: 'pulse', value: '70', measuredAt: '2026-12-25T00:00:00Z' }, nowMs).ok,
    ).toBe(false)
    expect(
      validateReadingDraft(
        { metric: 'pulse', value: '70', measuredAt: '2026-12-23T10:00:00Z', note: 'a'.repeat(301) },
        nowMs,
      ).ok,
    ).toBe(false)
  })

  test('detects duplicate metric + timestamp', () => {
    const session = makeSession('sample')
    const dup = findDuplicateReading(session.readings, 'bp', '2026-12-22T03:00:00Z')
    expect(dup?.id).toBe('m2')
    expect(findDuplicateReading(session.readings, 'bp', '2026-12-22T03:00:00Z', 'm2')).toBeUndefined()
  })
})
