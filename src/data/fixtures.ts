import type {
  Activity,
  DemoGrant,
  DocumentRecord,
  Reading,
  Region,
  Session,
  VisitPack,
} from '../domain/models'

export const testNow = '2026-12-24T06:30:00Z'

export const DEMO_PATIENT = {
  initials: 'AP',
  name: 'Anjali Patel',
  subtitle: 'Personal health profile',
}

export const UI_COPY = {
  demoBanner: '',
  bodyMapPrompt: 'Tap a body part to open its reports.',
  mapLegend: 'With records · No records',
  generalFolderHint: 'Blood tests and whole-body reports.',
  emptyVaultPrompt: 'No reports yet. Add a report to see it on the body map.',
  documentReviewPrompt: 'Check the details before saving. Leave unclear parts blank.',
  trackingSubtitle: 'Log your BP, weight, pulse and blood sugar in one place.',
  missingBpField: 'Enter both blood pressure values.',
  emptyChart: 'No readings in this period. Try a different date range.',
  visitPackPrompt: 'Pick the reports and readings to take for your doctor visit.',
  privateNotesHint: 'Private notes stay only with you.',
  simulatedSharingNotice: 'View-only access. Items cannot be edited.',
  expiredPreview: 'This visit pack link has expired.',
  revokeConfirm: 'Stop access? They will no longer be able to view this pack.',
  resetConfirm: 'Clear current changes and restore default records?',
} as const

/**
 * Canonical deterministic static dataset factory.
 * Returns fresh independent arrays/objects every call so every rebuild,
 * refresh, and test run starts from the exact same accurate data.
 *
 * Coverage:
 * - Body map Front: Head (3), Chest (3), Abdomen (2), Left knee (2), General (2)
 * - Body map Back: Head (3), Lower back (1 — Back pain), Upper back (0, empty for testing), Left knee (2)
 * - Review flag: d5 flagged 'needs-review'
 * - Records pagination (5/page): 13 reports -> 3 pages (5, 5, 3)
 * - Readings trends & summary (7d / 30d / all): 56 readings — 14 consecutive daily entries each for BP, Weight, Pulse, and Blood sugar
 * - Timeline pagination (5/page): 69 items (13 reports + 56 readings)
 * - Visit Pack & Access: 2 packs (p1, p2), 2 access entries (g1 Active, g2 Expired), 3 access log events
 */
export function makeSession(mode: 'empty' | 'sample' = 'sample'): Session {
  if (mode === 'empty') {
    return { documents: [], readings: [], packs: [], grants: [], activity: [] }
  }

  const doc = (
    id: string,
    title: string,
    documentDate: string,
    type: DocumentRecord['type'],
    regionIds: Region[],
    categoryId: string,
    categoryName: string,
    summary: string,
    provider: string,
    review: DocumentRecord['review'] = 'verified',
  ): DocumentRecord => ({
    id,
    title,
    documentDate,
    type,
    regionIds: [...regionIds],
    categoryId,
    categoryName,
    provider,
    summary,
    source: 'fixture',
    review,
    createdAt: `${documentDate}T11:00:00Z`,
  })

  const documents: DocumentRecord[] = [
    // Chest (3) — d1 & d2 in Cardiology (c1), d3 in Respiratory care (c2)
    doc(
      'd1',
      'ECG report',
      '2026-12-21',
      'report',
      ['chest'],
      'c1',
      'Cardiology',
      'Routine ECG done before the heart doctor follow-up.',
      'Demo Heart Clinic',
    ),
    doc(
      'd2',
      'Cardiology visit note',
      '2026-12-12',
      'visit',
      ['chest'],
      'c1',
      'Cardiology',
      'Doctor asked to bring the latest ECG and home BP readings.',
      'Demo Heart Clinic',
    ),
    doc(
      'd3',
      'Chest X-ray',
      '2026-11-19',
      'scan',
      ['chest'],
      'c2',
      'Respiratory care',
      'Chest X-ray from outpatient check-up.',
      'Demo Diagnostics',
    ),
    // Head (3) — d5 intentionally marked 'needs-review' to showcase manual handwriting review
    doc(
      'd4',
      'Brain MRI',
      '2026-12-16',
      'scan',
      ['head'],
      'c3',
      'Migraine',
      'Head MRI report saved for neurologist review.',
      'Demo Imaging Centre',
    ),
    doc(
      'd5',
      'Eye check-up slip',
      '2026-11-26',
      'prescription',
      ['head'],
      'c4',
      'Eye care',
      'Handwritten glasses slip saved for manual review.',
      'Demo Eye Clinic',
      'needs-review',
    ),
    doc(
      'd6',
      'ENT consultation',
      '2026-11-08',
      'visit',
      ['head'],
      'c5',
      'Ear & sinus',
      'Seasonal sinus visit note.',
      'Demo City Clinic',
    ),
    // Abdomen (2)
    doc(
      'd7',
      'Abdominal ultrasound',
      '2026-12-10',
      'scan',
      ['abdomen'],
      'c6',
      'Digestive health',
      'Whole-abdomen ultrasound report.',
      'Demo Diagnostics',
    ),
    doc(
      'd8',
      'Liver function test',
      '2026-11-22',
      'report',
      ['abdomen'],
      'c6',
      'Digestive health',
      'Routine LFT lab report.',
      'Demo Pathology Lab',
    ),
    // Left knee (2)
    doc(
      'd9',
      'Left knee X-ray',
      '2026-12-04',
      'scan',
      ['lk'],
      'c7',
      'Knee injury',
      'Two views of the left knee.',
      'Demo Ortho Centre',
    ),
    doc(
      'd10',
      'Physio exercise note',
      '2026-12-14',
      'visit',
      ['lk'],
      'c7',
      'Knee injury',
      'Simple daily knee stretches from physiotherapist.',
      'Demo Ortho Centre',
    ),
    // General (2)
    doc(
      'd11',
      'Complete blood count',
      '2026-11-28',
      'report',
      ['general'],
      'c8',
      'Routine tests',
      'Annual CBC blood panel.',
      'Demo Pathology Lab',
    ),
    doc(
      'd12',
      'HbA1c sugar test',
      '2026-12-02',
      'report',
      ['general'],
      'c9',
      'Blood sugar',
      'Three-month blood sugar report.',
      'Demo Pathology Lab',
    ),
    // Lower back (1) — separate from Upper back for back-pain tracking
    doc(
      'd13',
      'Lower back X-ray',
      '2026-12-06',
      'scan',
      ['lower-back'],
      'c10',
      'Back pain',
      'Lumbar spine X-ray for lower back pain review.',
      'Demo Ortho Centre',
    ),
  ]

  const readings: Reading[] = [
    // Blood pressure — 14 natural daily readings (09 Dec → 22 Dec 2026; varied morning/evening times & organic fluctuations)
    { id: 'bp1', metric: 'bp', systolic: 129, diastolic: 83, unit: 'mmHg', source: 'manual', measuredAt: '2026-12-09T02:18:00Z', createdAt: '2026-12-09T02:19:00Z' },
    { id: 'bp2', metric: 'bp', systolic: 121, diastolic: 78, unit: 'mmHg', source: 'manual', measuredAt: '2026-12-10T03:42:00Z', createdAt: '2026-12-10T03:43:00Z', note: 'After quiet morning rest.' },
    { id: 'bp3', metric: 'bp', systolic: 136, diastolic: 88, unit: 'mmHg', source: 'manual', measuredAt: '2026-12-11T14:22:00Z', createdAt: '2026-12-11T14:24:00Z', note: 'Busy workday evening.' },
    { id: 'bp4', metric: 'bp', systolic: 126, diastolic: 81, unit: 'mmHg', source: 'manual', measuredAt: '2026-12-12T02:55:00Z', createdAt: '2026-12-12T02:56:00Z' },
    { id: 'bp5', metric: 'bp', systolic: 118, diastolic: 76, unit: 'mmHg', source: 'manual', measuredAt: '2026-12-13T04:10:00Z', createdAt: '2026-12-13T04:11:00Z' },
    { id: 'bp6', metric: 'bp', systolic: 131, diastolic: 85, unit: 'mmHg', source: 'manual', measuredAt: '2026-12-14T13:48:00Z', createdAt: '2026-12-14T13:50:00Z' },
    { id: 'bp7', metric: 'bp', systolic: 123, diastolic: 79, unit: 'mmHg', source: 'manual', measuredAt: '2026-12-15T01:58:00Z', createdAt: '2026-12-15T01:59:00Z' },
    { id: 'bp8', metric: 'bp', systolic: 134, diastolic: 86, unit: 'mmHg', source: 'manual', measuredAt: '2026-12-16T03:27:00Z', createdAt: '2026-12-16T03:28:00Z', note: 'Slept late the night before.' },
    { id: 'bp9', metric: 'bp', systolic: 127, diastolic: 80, unit: 'mmHg', source: 'manual', measuredAt: '2026-12-17T02:41:00Z', createdAt: '2026-12-17T02:42:00Z' },
    { id: 'bp10', metric: 'bp', systolic: 122, diastolic: 79, unit: 'mmHg', source: 'manual', measuredAt: '2026-12-18T14:05:00Z', createdAt: '2026-12-18T14:06:00Z' },
    { id: 'bp11', metric: 'bp', systolic: 130, diastolic: 84, unit: 'mmHg', source: 'manual', measuredAt: '2026-12-19T03:16:00Z', createdAt: '2026-12-19T03:17:00Z' },
    { id: 'm1', metric: 'bp', systolic: 128, diastolic: 82, unit: 'mmHg', source: 'manual', measuredAt: '2026-12-20T03:00:00Z', createdAt: '2026-12-20T03:01:00Z' },
    { id: 'bp13', metric: 'bp', systolic: 120, diastolic: 78, unit: 'mmHg', source: 'manual', measuredAt: '2026-12-21T02:29:00Z', createdAt: '2026-12-21T02:30:00Z' },
    { id: 'm2', metric: 'bp', systolic: 124, diastolic: 80, unit: 'mmHg', source: 'manual', measuredAt: '2026-12-22T03:00:00Z', createdAt: '2026-12-22T03:01:00Z', note: 'Private note. Hidden from shared view.' },

    // Weight — 14 natural daily readings (08 Dec → 21 Dec 2026; normal day-to-day water/meal fluctuations)
    { id: 'wt1', metric: 'weight', value: 73.1, unit: 'kg', source: 'manual', measuredAt: '2026-12-08T02:08:00Z', createdAt: '2026-12-08T02:09:00Z' },
    { id: 'wt2', metric: 'weight', value: 72.7, unit: 'kg', source: 'manual', measuredAt: '2026-12-09T02:22:00Z', createdAt: '2026-12-09T02:23:00Z' },
    { id: 'wt3', metric: 'weight', value: 73.4, unit: 'kg', source: 'manual', measuredAt: '2026-12-10T03:35:00Z', createdAt: '2026-12-10T03:36:00Z' },
    { id: 'wt4', metric: 'weight', value: 73.0, unit: 'kg', source: 'manual', measuredAt: '2026-12-11T02:14:00Z', createdAt: '2026-12-11T02:15:00Z' },
    { id: 'wt5', metric: 'weight', value: 72.6, unit: 'kg', source: 'manual', measuredAt: '2026-12-12T03:48:00Z', createdAt: '2026-12-12T03:49:00Z' },
    { id: 'wt6', metric: 'weight', value: 73.3, unit: 'kg', source: 'manual', measuredAt: '2026-12-13T04:05:00Z', createdAt: '2026-12-13T04:06:00Z', note: 'Sunday after heavy dinner.' },
    { id: 'wt7', metric: 'weight', value: 73.6, unit: 'kg', source: 'manual', measuredAt: '2026-12-14T02:11:00Z', createdAt: '2026-12-14T02:12:00Z' },
    { id: 'wt8', metric: 'weight', value: 72.9, unit: 'kg', source: 'manual', measuredAt: '2026-12-15T02:19:00Z', createdAt: '2026-12-15T02:20:00Z' },
    { id: 'wt9', metric: 'weight', value: 72.5, unit: 'kg', source: 'manual', measuredAt: '2026-12-16T02:51:00Z', createdAt: '2026-12-16T02:52:00Z' },
    { id: 'wt10', metric: 'weight', value: 72.8, unit: 'kg', source: 'manual', measuredAt: '2026-12-17T03:02:00Z', createdAt: '2026-12-17T03:03:00Z' },
    { id: 'wt11', metric: 'weight', value: 72.2, unit: 'kg', source: 'manual', measuredAt: '2026-12-18T02:26:00Z', createdAt: '2026-12-18T02:27:00Z' },
    { id: 'wt12', metric: 'weight', value: 72.7, unit: 'kg', source: 'manual', measuredAt: '2026-12-19T03:40:00Z', createdAt: '2026-12-19T03:41:00Z' },
    { id: 'wt13', metric: 'weight', value: 72.5, unit: 'kg', source: 'manual', measuredAt: '2026-12-20T04:12:00Z', createdAt: '2026-12-20T04:13:00Z' },
    { id: 'm3', metric: 'weight', value: 72.4, unit: 'kg', source: 'manual', measuredAt: '2026-12-21T04:30:00Z', createdAt: '2026-12-21T04:31:00Z' },

    // Pulse — 14 natural daily readings (10 Dec → 23 Dec 2026; rest, walk, chai & sleep variation)
    { id: 'pl1', metric: 'pulse', value: 73, unit: 'bpm', source: 'manual', measuredAt: '2026-12-10T03:44:00Z', createdAt: '2026-12-10T03:45:00Z' },
    { id: 'pl2', metric: 'pulse', value: 81, unit: 'bpm', source: 'manual', measuredAt: '2026-12-11T14:25:00Z', createdAt: '2026-12-11T14:26:00Z', note: 'Right after climbing stairs.' },
    { id: 'pl3', metric: 'pulse', value: 68, unit: 'bpm', source: 'manual', measuredAt: '2026-12-12T02:58:00Z', createdAt: '2026-12-12T02:59:00Z' },
    { id: 'pl4', metric: 'pulse', value: 75, unit: 'bpm', source: 'manual', measuredAt: '2026-12-13T04:14:00Z', createdAt: '2026-12-13T04:15:00Z' },
    { id: 'pl5', metric: 'pulse', value: 79, unit: 'bpm', source: 'manual', measuredAt: '2026-12-14T13:51:00Z', createdAt: '2026-12-14T13:52:00Z' },
    { id: 'pl6', metric: 'pulse', value: 70, unit: 'bpm', source: 'manual', measuredAt: '2026-12-15T02:02:00Z', createdAt: '2026-12-15T02:03:00Z' },
    { id: 'pl7', metric: 'pulse', value: 72, unit: 'bpm', source: 'manual', measuredAt: '2026-12-16T03:30:00Z', createdAt: '2026-12-16T03:31:00Z' },
    { id: 'pl8', metric: 'pulse', value: 77, unit: 'bpm', source: 'manual', measuredAt: '2026-12-17T02:45:00Z', createdAt: '2026-12-17T02:46:00Z' },
    { id: 'pl9', metric: 'pulse', value: 69, unit: 'bpm', source: 'manual', measuredAt: '2026-12-18T14:08:00Z', createdAt: '2026-12-18T14:09:00Z' },
    { id: 'pl10', metric: 'pulse', value: 76, unit: 'bpm', source: 'manual', measuredAt: '2026-12-19T03:19:00Z', createdAt: '2026-12-19T03:20:00Z' },
    { id: 'pl11', metric: 'pulse', value: 82, unit: 'bpm', source: 'manual', measuredAt: '2026-12-20T12:40:00Z', createdAt: '2026-12-20T12:41:00Z', note: 'After evening chai and walk.' },
    { id: 'pl12', metric: 'pulse', value: 71, unit: 'bpm', source: 'manual', measuredAt: '2026-12-21T02:32:00Z', createdAt: '2026-12-21T02:33:00Z' },
    { id: 'pl13', metric: 'pulse', value: 67, unit: 'bpm', source: 'manual', measuredAt: '2026-12-22T03:05:00Z', createdAt: '2026-12-22T03:06:00Z' },
    { id: 'm6', metric: 'pulse', value: 74, unit: 'bpm', source: 'manual', measuredAt: '2026-12-23T03:15:00Z', createdAt: '2026-12-23T03:16:00Z' },

    // Blood sugar — 14 natural daily readings (10 Dec → 23 Dec 2026; irregular mix of fasting & after-meal like a real home log)
    { id: 'gl1', metric: 'glucose', value: 106, unit: 'mg/dL', context: 'fasting', source: 'manual', measuredAt: '2026-12-10T02:14:00Z', createdAt: '2026-12-10T02:15:00Z' },
    { id: 'gl2', metric: 'glucose', value: 99, unit: 'mg/dL', context: 'fasting', source: 'manual', measuredAt: '2026-12-11T02:38:00Z', createdAt: '2026-12-11T02:39:00Z' },
    { id: 'gl3', metric: 'glucose', value: 147, unit: 'mg/dL', context: 'after-meal', source: 'manual', measuredAt: '2026-12-12T08:42:00Z', createdAt: '2026-12-12T08:43:00Z', note: '2 hours after family lunch.' },
    { id: 'gl4', metric: 'glucose', value: 112, unit: 'mg/dL', context: 'fasting', source: 'manual', measuredAt: '2026-12-13T03:11:00Z', createdAt: '2026-12-13T03:12:00Z' },
    { id: 'gl5', metric: 'glucose', value: 101, unit: 'mg/dL', context: 'fasting', source: 'manual', measuredAt: '2026-12-14T02:23:00Z', createdAt: '2026-12-14T02:24:00Z' },
    { id: 'gl6', metric: 'glucose', value: 132, unit: 'mg/dL', context: 'after-meal', source: 'manual', measuredAt: '2026-12-15T15:18:00Z', createdAt: '2026-12-15T15:19:00Z' },
    { id: 'gl7', metric: 'glucose', value: 156, unit: 'mg/dL', context: 'after-meal', source: 'manual', measuredAt: '2026-12-16T09:04:00Z', createdAt: '2026-12-16T09:05:00Z', note: 'Had sweets at office.' },
    { id: 'gl8', metric: 'glucose', value: 96, unit: 'mg/dL', context: 'fasting', source: 'manual', measuredAt: '2026-12-17T02:09:00Z', createdAt: '2026-12-17T02:10:00Z' },
    { id: 'gl9', metric: 'glucose', value: 109, unit: 'mg/dL', context: 'fasting', source: 'manual', measuredAt: '2026-12-18T02:47:00Z', createdAt: '2026-12-18T02:48:00Z' },
    { id: 'gl10', metric: 'glucose', value: 102, unit: 'mg/dL', context: 'fasting', source: 'manual', measuredAt: '2026-12-19T03:06:00Z', createdAt: '2026-12-19T03:07:00Z' },
    { id: 'gl11', metric: 'glucose', value: 144, unit: 'mg/dL', context: 'after-meal', source: 'manual', measuredAt: '2026-12-20T08:36:00Z', createdAt: '2026-12-20T08:37:00Z' },
    { id: 'gl12', metric: 'glucose', value: 98, unit: 'mg/dL', context: 'fasting', source: 'manual', measuredAt: '2026-12-21T02:19:00Z', createdAt: '2026-12-21T02:20:00Z' },
    { id: 'm4', metric: 'glucose', value: 104, unit: 'mg/dL', context: 'fasting', source: 'manual', measuredAt: '2026-12-22T02:30:00Z', createdAt: '2026-12-22T02:31:00Z' },
    { id: 'm5', metric: 'glucose', value: 138, unit: 'mg/dL', context: 'after-meal', source: 'manual', measuredAt: '2026-12-23T08:00:00Z', createdAt: '2026-12-23T08:01:00Z' },
  ]

  // Static Visit Packs showcasing selective bundling (p1 excludes Chest X-ray d3)
  const packs: VisitPack[] = [
    {
      id: 'p1',
      name: 'Cardiology follow-up',
      documentIds: ['d1', 'd2'],
      readingIds: ['m2', 'm1'],
      createdAt: '2026-12-23T10:00:00Z',
    },
    {
      id: 'p2',
      name: 'Knee & back review',
      documentIds: ['d9', 'd10', 'd13'],
      readingIds: ['m3'],
      createdAt: '2026-12-22T09:00:00Z',
    },
  ]

  // Static family & doctor access entries (g1 Active at testNow, g2 Expired at testNow)
  const grants: DemoGrant[] = [
    {
      id: 'g1',
      packId: 'p1',
      recipient: 'Priya Patel (daughter)',
      role: 'family',
      documentIds: ['d1', 'd2'],
      readingIds: ['m2'],
      createdAt: '2026-12-24T05:30:00Z',
      expiresAt: '2026-12-24T07:30:00Z',
    },
    {
      id: 'g2',
      packId: 'p2',
      recipient: 'Dr. Rajesh Mehta',
      role: 'doctor',
      documentIds: ['d9', 'd10', 'd13'],
      readingIds: ['m3'],
      createdAt: '2026-12-20T05:00:00Z',
      expiresAt: '2026-12-21T05:00:00Z',
    },
  ]

  const activity: Activity[] = [
    {
      id: 'a3',
      at: '2026-12-24T05:45:00Z',
      actor: 'demo-recipient',
      action: 'open',
      targetType: 'grant',
      targetId: 'g1',
    },
    {
      id: 'a2',
      at: '2026-12-24T05:30:00Z',
      actor: 'patient',
      action: 'grant',
      targetType: 'grant',
      targetId: 'g1',
    },
    {
      id: 'a1',
      at: '2026-12-20T05:00:00Z',
      actor: 'patient',
      action: 'grant',
      targetType: 'grant',
      targetId: 'g2',
    },
  ]

  return { documents, readings, packs, grants, activity }
}

export interface SampleDraftTemplate {
  title: string
  documentDate: string
  type: DocumentRecord['type']
  regionIds: Region[]
  categoryName: string
  provider: string
  summary: string
  review: DocumentRecord['review']
}

const REGION_SAMPLE_DEFAULTS: Partial<
  Record<Region, { title: string; type: DocumentRecord['type']; categoryName: string; provider: string }>
> = {
  head: { title: 'Sample eye check-up', type: 'prescription', categoryName: 'Eye care', provider: 'Demo Eye Clinic' },
  neck: { title: 'Sample thyroid report', type: 'report', categoryName: 'Thyroid care', provider: 'Demo Pathology Lab' },
  chest: { title: 'Sample ECG report', type: 'report', categoryName: 'Cardiology', provider: 'Demo Heart Clinic' },
  'upper-back': { title: 'Sample upper back X-ray', type: 'scan', categoryName: 'Upper back pain', provider: 'Demo Ortho Centre' },
  'lower-back': { title: 'Sample lower back X-ray', type: 'scan', categoryName: 'Back pain', provider: 'Demo Ortho Centre' },
  abdomen: { title: 'Sample ultrasound report', type: 'scan', categoryName: 'Digestive health', provider: 'Demo Diagnostics' },
  hips: { title: 'Sample hip X-ray', type: 'scan', categoryName: 'Joint care', provider: 'Demo Ortho Centre' },
  lk: { title: 'Left knee X-ray', type: 'scan', categoryName: 'Knee injury', provider: 'Demo Ortho Centre' },
  rk: { title: 'Right knee X-ray', type: 'scan', categoryName: 'Knee injury', provider: 'Demo Ortho Centre' },
  general: { title: 'Sample blood report', type: 'report', categoryName: 'Routine tests', provider: 'Demo Pathology Lab' },
}

export function createSampleDraft(
  preselectedRegions?: Region[],
  defaultDate = '2026-12-24',
): SampleDraftTemplate {
  const regions: Region[] =
    preselectedRegions && preselectedRegions.length > 0 ? [...preselectedRegions] : ['rk']
  const primary = regions[0]
  const preset = REGION_SAMPLE_DEFAULTS[primary]
  if (preset) {
    return {
      ...preset,
      documentDate: defaultDate,
      regionIds: regions,
      summary: 'Sample report for demo walkthrough. No real file was read.',
      review: 'verified',
    }
  }
  return {
    title: 'Sample doctor note',
    documentDate: defaultDate,
    type: 'visit',
    regionIds: regions,
    categoryName: 'Check-up',
    provider: 'Demo City Clinic',
    summary: 'Sample report for demo walkthrough. No real file was read.',
    review: 'verified',
  }
}
