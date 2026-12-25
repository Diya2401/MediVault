# 05 · Shared types and mock service contract

[Team start guide](README.md) · [Tracking rules](06-Manual-Tracking.md) · [QA](08-QA-Demo.md)

Place these proposed types in `src/domain/models.ts`. Both workstreams should import them. Keep the demo single-profile. Use stable IDs, independent of array position and visible labels.

```ts
export type ID = string
export type Instant = string // ISO 8601 with UTC Z suffix
export type Day = string // local calendar day YYYY-MM-DD
export type Region = 'head' | 'neck' | 'chest' | 'back' | 'abdomen' | 'hips'
  | 'la' | 'ra' | 'lh' | 'rh' | 'lt' | 'rt' | 'lk' | 'rk'
  | 'll' | 'rl' | 'lf' | 'rf' | 'general'

export interface DocumentRecord {
  id: ID
  title: string
  documentDate: Day
  type: 'report' | 'prescription' | 'scan' | 'visit' | 'other'
  regionIds: Region[]
  categoryId: ID
  categoryName: string
  provider?: string
  summary?: string
  review: 'verified' | 'needs-review'
  source: 'fixture' | 'local-file'
  fileKey?: ID
  createdAt: Instant
}

export type Measurement =
  | { metric: 'bp', systolic: number, diastolic: number, unit: 'mmHg' }
  | { metric: 'weight', value: number, unit: 'kg' }
  | { metric: 'pulse', value: number, unit: 'bpm' }
  | { metric: 'glucose', value: number, unit: 'mg/dL',
      context: 'fasting' | 'after-meal' | 'other' | 'unspecified' }

export type Reading = Measurement & {
  id: ID
  source: 'manual'
  measuredAt: Instant
  createdAt: Instant
  note?: string
}

export interface VisitPack {
  id: ID
  name: string
  documentIds: ID[]
  readingIds: ID[]
  createdAt: Instant
}

export interface DemoGrant {
  id: ID
  packId: ID
  recipient: string
  role: 'doctor' | 'caregiver' | 'family'
  documentIds: ID[]
  readingIds: ID[]
  createdAt: Instant
  expiresAt: Instant
  revokedAt?: Instant
}

export interface Activity {
  id: ID
  at: Instant
  actor: 'patient' | 'demo-recipient'
  action: 'open' | 'grant' | 'revoke' | 'deny'
  targetType: 'document' | 'grant'
  targetId: ID
}

export interface Session {
  documents: DocumentRecord[]
  readings: Reading[]
  packs: VisitPack[]
  grants: DemoGrant[]
  activity: Activity[]
}
```

## Repository interface

The following functions are the integration boundary inside the React app. No HTTP server is required. Keep session reads available through a shared selector hook. Return a result or a typed validation error. Do not partially commit failed actions.

| Operation | Expected result |
|---|---|
| `reset(mode)` | Create fresh empty or sample state. Release all object URLs, file handles and active preview timers. |
| `saveDocument(draft, file?)` | Validate fields and unique region IDs. Assign ID at creation. Save metadata once and keep the optional File separately in memory. |
| `openDocument(id)` | Return the saved entry and available local preview. Append an open event. |
| `listByRegion(regionId, categoryId?)` | Filter by region membership, optionally narrow by category and sort newest first. |
| `saveReading(draft)` | Apply metric rules, create one ID per reading and keep the original creation time on edits. |
| `removeItem(kind, id)` | Revoke affected grants, prune IDs from packs, remove empty packs and dispose of unused previews. |
| `savePack(name, documentIds, readingIds)` | Deduplicate each list, reject missing IDs or both lists empty. A draft begins with no readings selected. |
| `grantAccess(packId, recipient, role, durationHours)` | Copy approved ID arrays into a separate grant, calculate expiry and log the grant. Allow 2, 24 or 168 hours. |
| `openGrant(id, now)` | Check status first. Return only referenced items with reading notes omitted. Record a simulated open or denial. |
| `revoke(id, now)` | Set the revocation time once, invalidate the preview and log one event. |

## Invariants

- Store only saved records in the session. Keep the file map outside serialisable state. Use a fixture factory to avoid mutating the reset baseline.
- Every document has at least one region. General is exclusive. Normalise category labels by trimming and case-folding for lookup. Reuse a category ID when a matching label already exists.
- Region counts use unique document IDs. The timeline indexes both sources by item kind and ID. Keep document dates as date strings. Convert measurement instants to the viewer's local day for display.
- A grant's selected IDs are a copy. Later pack additions never expand that grant. Any content edit or deletion of a shared item revokes the affected grants. Historical activity can retain opaque IDs. Never show a deleted item's details.
- All access is simulated. Evaluate status before rendering and when the expiry timer fires. Recheck on tab focus. An unknown grant ID is denied.

```ts
export function grantStatus(g: DemoGrant, nowMs: number) {
  if (g.revokedAt) return 'revoked'
  const until = Date.parse(g.expiresAt)
  return Number.isFinite(until) && nowMs < until ? 'active' : 'expired'
}
```

## Shared fictional fixtures

Use these IDs for the demo and tests. Populate all required fields in the fixture factory. No real medical file is needed.

| ID | Title | Date | Region | Category ID and label |
|---|---|---|---|---|
| d1 | ECG report | 2026-12-21 | chest | c1 · Cardiology |
| d2 | Cardiology visit note | 2026-12-12 | chest | c1 · Cardiology |
| d3 | Chest X-ray | 2026-11-19 | chest | c2 · Respiratory care |
| d4 | Left knee X-ray | 2026-12-04 | lk | c3 · Knee injury |
| d5 | Complete blood count | 2026-11-28 | general | c4 · Routine tests |
| d6 | Arm and hand follow-up | 2026-12-09 | ra, rh | c5 · Follow-up |

The initial vault contains six unique documents. Chest shows three, Cardiology shows two and the right arm and right hand each show one. Seed [four readings](06-Manual-Tracking.md). Start with no grants or packs.
