export type ID = string
export type Instant = string // ISO 8601 with UTC Z suffix
export type Day = string // local calendar day YYYY-MM-DD
export type Region =
  | 'head'
  | 'neck'
  | 'chest'
  | 'upper-back'
  | 'lower-back'
  | 'abdomen'
  | 'hips'
  | 'la'
  | 'ra'
  | 'lh'
  | 'rh'
  | 'lt'
  | 'rt'
  | 'lk'
  | 'rk'
  | 'll'
  | 'rl'
  | 'lf'
  | 'rf'
  | 'general'

export type DocumentType = 'report' | 'prescription' | 'scan' | 'visit' | 'other'

export interface DocumentRecord {
  id: ID
  title: string
  documentDate: Day
  type: DocumentType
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

export type GlucoseContext = 'fasting' | 'after-meal' | 'other' | 'unspecified'

export type Measurement =
  | { metric: 'bp'; systolic: number; diastolic: number; unit: 'mmHg' }
  | { metric: 'weight'; value: number; unit: 'kg' }
  | { metric: 'pulse'; value: number; unit: 'bpm' }
  | { metric: 'glucose'; value: number; unit: 'mg/dL'; context: GlucoseContext }

export type MetricKey = Measurement['metric']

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

export type RecipientRole = 'doctor' | 'caregiver' | 'family'
export type GrantDurationHours = 2 | 24 | 168

export interface DemoGrant {
  id: ID
  packId: ID
  recipient: string
  role: RecipientRole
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

export type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never

export type PublicReading = DistributiveOmit<Reading, 'note'>

export type GrantStatus = 'active' | 'expired' | 'revoked'

export function grantStatus(g: DemoGrant, nowMs: number): GrantStatus {
  if (g.revokedAt) return 'revoked'
  const until = Date.parse(g.expiresAt)
  return Number.isFinite(until) && nowMs < until ? 'active' : 'expired'
}
