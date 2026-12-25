# 09 · UI copy and ready-to-use fixtures

[Team start guide](README.md) · [Types](05-Data-Contracts.md) · [Build prompt](10-Build-Prompt.md)

## Visible copy

| Surface | Text |
|---|---|
| Demo banner | Demo workspace · Use fictional files only · Changes reset on refresh |
| Body map | Select a region to view its records. |
| Map legend | With records · No records |
| General folder | For records that do not belong to one body region. |
| First record | Your vault is empty. Upload a sample document to try the map. |
| Document review | Check the details before saving. You can leave unclear information blank. |
| Tracking | Add readings manually and view them over time. |
| Missing BP field | Enter both blood pressure values. |
| Empty chart | No readings in this period. Try a different date range. |
| Visit pack | Review the records and readings you want to include. |
| Private notes | Only you see these notes. They stay out of the recipient preview. |
| Simulated sharing | Demo only. No invitation will be sent. |
| Expired preview | This demo access has expired. |
| Revocation | Revoke access? The recipient preview will close immediately. |
| Reset | Clear this session’s changes and restore the selected demo data? |

## Fixture module

Copy the following into `src/data/fixtures.ts`. Use the types from [the contract](05-Data-Contracts.md). The fixture factory creates a new object on every reset. Sample documents have text-only previews. Do not create links to imaginary PDFs or use actual patient files.

```ts
import type { DocumentRecord, Reading, Session } from '../domain/models'

export const testNow = '2026-12-24T06:30:00Z'

export function makeSession(mode: 'empty' | 'sample' = 'sample'): Session {
  const doc = (
    id: string, title: string, documentDate: string,
    type: DocumentRecord['type'], regionIds: DocumentRecord['regionIds'],
    categoryId: string, categoryName: string, summary: string,
  ): DocumentRecord => ({
    id, title, documentDate, type, regionIds, categoryId, categoryName, summary,
    source: 'fixture', review: 'verified', createdAt: documentDate + 'T11:00:00Z',
  })

  const documents: DocumentRecord[] = [
    doc('d1', 'ECG report', '2026-12-21', 'report', ['chest'], 'c1',
      'Cardiology', 'ECG recorded at the December visit.'),
    doc('d2', 'Cardiology visit note', '2026-12-12', 'visit', ['chest'], 'c1',
      'Cardiology', 'Visit note mentions bringing the ECG to the follow-up.'),
    doc('d3', 'Chest X-ray', '2026-11-19', 'scan', ['chest'], 'c2',
      'Respiratory care', 'Outpatient chest imaging report.'),
    doc('d4', 'Left knee X-ray', '2026-12-04', 'scan', ['lk'], 'c3',
      'Knee injury', 'Two views of the left knee.'),
    doc('d5', 'Complete blood count', '2026-11-28', 'report', ['general'], 'c4',
      'Routine tests', 'Routine blood panel.'),
    doc('d6', 'Arm and hand follow-up', '2026-12-09', 'visit', ['ra', 'rh'], 'c5',
      'Follow-up', 'One follow-up note covering the right arm and hand.'),
  ]

  const readings: Reading[] = [
    { id: 'm1', metric: 'bp', systolic: 124, diastolic: 80, unit: 'mmHg',
      source: 'manual', measuredAt: '2026-12-20T03:00:00Z',
      createdAt: '2026-12-20T03:01:00Z' },
    { id: 'm2', metric: 'bp', systolic: 121, diastolic: 79, unit: 'mmHg',
      source: 'manual', measuredAt: '2026-12-22T03:00:00Z',
      createdAt: '2026-12-22T03:01:00Z', note: 'Private demo note. Exclude from preview.' },
    { id: 'm3', metric: 'weight', value: 72.4, unit: 'kg',
      source: 'manual', measuredAt: '2026-12-21T04:30:00Z',
      createdAt: '2026-12-21T04:31:00Z' },
    { id: 'm4', metric: 'glucose', value: 102, unit: 'mg/dL', context: 'unspecified',
      source: 'manual', measuredAt: '2026-12-22T05:00:00Z',
      createdAt: '2026-12-22T05:01:00Z' },
  ]

  return {
    documents: mode === 'sample' ? documents : [],
    readings: mode === 'sample' ? readings : [],
    packs: [], grants: [], activity: [],
  }
}
```

## First automated test

Save as `src/data/fixtures.test.ts`. This verifies that the reset control can recover the intended data even after a previous session mutated its own arrays.

```ts
import { expect, test } from 'vitest'
import { makeSession } from './fixtures'

test('each reset produces independent fictional data', () => {
  const first = makeSession()
  first.documents[0].regionIds.length = 0
  const next = makeSession()
  expect(next.documents).toHaveLength(6)
  expect(next.readings).toHaveLength(4)
  expect(next.documents.filter(d => d.regionIds.includes('chest'))).toHaveLength(3)
  expect(makeSession('empty').documents).toHaveLength(0)
  expect(makeSession('empty').readings).toHaveLength(0)
})
```
