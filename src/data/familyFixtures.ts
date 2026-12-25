import type { DocumentRecord, Reading, Region, Session } from '../domain/models'
import {
  INITIAL_CALL_LOGS,
  INITIAL_REMINDERS,
  INITIAL_SCHEDULED_DOSES,
  type ReminderCallLog,
  type ScheduledDose,
  type VoiceReminder,
} from '../domain/reminders'
import { makeSession } from './fixtures'

export interface ProfileReminderState {
  doses: ScheduledDose[]
  reminders: VoiceReminder[]
  callLogs: ReminderCallLog[]
}

function makeDoc(
  id: string,
  title: string,
  documentDate: string,
  type: DocumentRecord['type'],
  regionIds: Region[],
  categoryId: string,
  categoryName: string,
  summary: string,
  provider: string,
): DocumentRecord {
  return {
    id,
    title,
    documentDate,
    type,
    regionIds: [...regionIds],
    categoryId,
    categoryName,
    summary,
    provider,
    review: 'verified',
    source: 'fixture',
    createdAt: `${documentDate}T04:00:00Z`,
  }
}

export function makeSessionForProfile(
  profileId: string,
  mode: 'sample' | 'empty' = 'sample',
): Session {
  if (mode === 'empty') {
    return { documents: [], readings: [], packs: [], grants: [], activity: [] }
  }
  if (profileId === 'aarav') {
    return makeSession('sample')
  }
  if (profileId === 'meera') {
    const documents: DocumentRecord[] = [
      makeDoc('gm-d1', 'Blood pressure follow-up', '2026-12-19', 'visit', ['chest'], 'gm-c1', 'Heart & BP', 'Routine blood pressure review with morning dose confirmation.', 'City Heart Clinic'),
      makeDoc('gm-d2', 'Left knee arthritis X-ray', '2026-12-11', 'scan', ['lk'], 'gm-c2', 'Knee care', 'Standing knee X-ray reviewed during physiotherapy check.', 'Ahmedabad Ortho Centre'),
      makeDoc('gm-d3', 'Eye check-up report', '2026-12-03', 'report', ['head'], 'gm-c3', 'Vision', 'Routine eye screening and reading glass check.', 'Dr. Shah Eye Care'),
      makeDoc('gm-d4', 'Lower back pain note', '2026-11-26', 'visit', ['lower-back'], 'gm-c4', 'Back pain', 'Warm compress and gentle stretching advice from clinic visit.', 'Ahmedabad Ortho Centre'),
      makeDoc('gm-d5', 'HbA1c & lipid profile', '2026-11-18', 'report', ['general'], 'gm-c5', 'Routine tests', 'Quarterly blood test panel filed for physician review.', 'Shree Lab Diagnostics'),
    ]
    const readings: Reading[] = [
      { id: 'gm-r1', metric: 'bp', systolic: 138, diastolic: 86, unit: 'mmHg', source: 'manual', measuredAt: '2026-12-18T02:45:00Z', createdAt: '2026-12-18T02:46:00Z' },
      { id: 'gm-r2', metric: 'bp', systolic: 132, diastolic: 82, unit: 'mmHg', source: 'manual', measuredAt: '2026-12-20T03:10:00Z', createdAt: '2026-12-20T03:11:00Z' },
      { id: 'gm-r3', metric: 'bp', systolic: 140, diastolic: 86, unit: 'mmHg', source: 'manual', measuredAt: '2026-12-22T02:50:00Z', createdAt: '2026-12-22T02:51:00Z' },
      { id: 'gm-r4', metric: 'bp', systolic: 134, diastolic: 84, unit: 'mmHg', source: 'manual', measuredAt: '2026-12-24T03:05:00Z', createdAt: '2026-12-24T03:06:00Z' },
      { id: 'gm-r5', metric: 'weight', value: 62.1, unit: 'kg', source: 'manual', measuredAt: '2026-12-18T02:50:00Z', createdAt: '2026-12-18T02:51:00Z' },
      { id: 'gm-r6', metric: 'weight', value: 61.7, unit: 'kg', source: 'manual', measuredAt: '2026-12-21T03:00:00Z', createdAt: '2026-12-21T03:01:00Z' },
      { id: 'gm-r7', metric: 'weight', value: 61.4, unit: 'kg', source: 'manual', measuredAt: '2026-12-23T02:55:00Z', createdAt: '2026-12-23T02:56:00Z' },
      { id: 'gm-r8', metric: 'pulse', value: 76, unit: 'bpm', source: 'manual', measuredAt: '2026-12-19T03:20:00Z', createdAt: '2026-12-19T03:21:00Z' },
      { id: 'gm-r9', metric: 'pulse', value: 72, unit: 'bpm', source: 'manual', measuredAt: '2026-12-21T03:05:00Z', createdAt: '2026-12-21T03:06:00Z' },
      { id: 'gm-r10', metric: 'pulse', value: 78, unit: 'bpm', source: 'manual', measuredAt: '2026-12-23T03:12:00Z', createdAt: '2026-12-23T03:13:00Z' },
      { id: 'gm-r11', metric: 'glucose', value: 118, unit: 'mg/dL', context: 'fasting', source: 'manual', measuredAt: '2026-12-19T02:15:00Z', createdAt: '2026-12-19T02:16:00Z' },
      { id: 'gm-r12', metric: 'glucose', value: 162, unit: 'mg/dL', context: 'after-meal', source: 'manual', measuredAt: '2026-12-21T08:40:00Z', createdAt: '2026-12-21T08:41:00Z' },
      { id: 'gm-r13', metric: 'glucose', value: 114, unit: 'mg/dL', context: 'fasting', source: 'manual', measuredAt: '2026-12-23T02:20:00Z', createdAt: '2026-12-23T02:21:00Z' },
    ]
    return {
      documents,
      readings,
      packs: [
        {
          id: 'gm-p1',
          name: 'Knee & BP review',
          documentIds: ['gm-d1', 'gm-d2'],
          readingIds: ['gm-r4', 'gm-r13'],
          createdAt: '2026-12-23T05:00:00Z',
        },
      ],
      grants: [],
      activity: [],
    }
  }
  if (profileId === 'kantilal') {
    const documents: DocumentRecord[] = [
      makeDoc('gf-d1', 'ECG heart check', '2026-12-20', 'report', ['chest'], 'gf-c1', 'Heart care', 'Annual resting ECG saved for cardiologist follow-up.', 'City Heart Clinic'),
      makeDoc('gf-d2', 'Abdominal ultrasound', '2026-12-09', 'scan', ['abdomen'], 'gf-c2', 'Digestive health', 'Routine abdominal scan filed.', 'Shree Imaging Centre'),
      makeDoc('gf-d3', 'Right knee X-ray', '2026-11-30', 'scan', ['rk'], 'gf-c3', 'Knee care', 'Right knee radiograph kept for joint review.', 'Ahmedabad Ortho Centre'),
      makeDoc('gf-d4', 'Complete blood panel', '2026-11-15', 'report', ['general'], 'gf-c4', 'Routine tests', 'Full annual health blood check.', 'Shree Lab Diagnostics'),
    ]
    const readings: Reading[] = [
      { id: 'gf-r1', metric: 'bp', systolic: 130, diastolic: 82, unit: 'mmHg', source: 'manual', measuredAt: '2026-12-19T02:30:00Z', createdAt: '2026-12-19T02:31:00Z' },
      { id: 'gf-r2', metric: 'bp', systolic: 136, diastolic: 84, unit: 'mmHg', source: 'manual', measuredAt: '2026-12-21T03:00:00Z', createdAt: '2026-12-21T03:01:00Z' },
      { id: 'gf-r3', metric: 'bp', systolic: 128, diastolic: 80, unit: 'mmHg', source: 'manual', measuredAt: '2026-12-23T02:40:00Z', createdAt: '2026-12-23T02:41:00Z' },
      { id: 'gf-r4', metric: 'weight', value: 68.9, unit: 'kg', source: 'manual', measuredAt: '2026-12-19T02:35:00Z', createdAt: '2026-12-19T02:36:00Z' },
      { id: 'gf-r5', metric: 'weight', value: 68.4, unit: 'kg', source: 'manual', measuredAt: '2026-12-22T02:45:00Z', createdAt: '2026-12-22T02:46:00Z' },
      { id: 'gf-r6', metric: 'pulse', value: 70, unit: 'bpm', source: 'manual', measuredAt: '2026-12-20T02:50:00Z', createdAt: '2026-12-20T02:51:00Z' },
      { id: 'gf-r7', metric: 'pulse', value: 75, unit: 'bpm', source: 'manual', measuredAt: '2026-12-23T02:45:00Z', createdAt: '2026-12-23T02:46:00Z' },
      { id: 'gf-r8', metric: 'glucose', value: 108, unit: 'mg/dL', context: 'fasting', source: 'manual', measuredAt: '2026-12-20T02:10:00Z', createdAt: '2026-12-20T02:11:00Z' },
      { id: 'gf-r9', metric: 'glucose', value: 146, unit: 'mg/dL', context: 'after-meal', source: 'manual', measuredAt: '2026-12-22T08:30:00Z', createdAt: '2026-12-22T08:31:00Z' },
      { id: 'gf-r10', metric: 'glucose', value: 104, unit: 'mg/dL', context: 'fasting', source: 'manual', measuredAt: '2026-12-24T02:15:00Z', createdAt: '2026-12-24T02:16:00Z' },
    ]
    return {
      documents,
      readings,
      packs: [
        {
          id: 'gf-p1',
          name: 'Annual heart check',
          documentIds: ['gf-d1', 'gf-d4'],
          readingIds: ['gf-r3', 'gf-r10'],
          createdAt: '2026-12-22T04:00:00Z',
        },
      ],
      grants: [],
      activity: [],
    }
  }
  return { documents: [], readings: [], packs: [], grants: [], activity: [] }
}

export function makeRemindersForProfile(profileId: string): ProfileReminderState {
  if (profileId === 'aarav') {
    return {
      doses: INITIAL_SCHEDULED_DOSES.map((d) => ({
        ...d,
        dayStatuses: { ...d.dayStatuses },
        dayTimeOverrides: { ...d.dayTimeOverrides },
      })),
      reminders: INITIAL_REMINDERS.map((r) => ({ ...r, weekdays: [...r.weekdays] })),
      callLogs: INITIAL_CALL_LOGS.map((l) => ({ ...l })),
    }
  }
  if (profileId === 'meera') {
    return {
      doses: [
        {
          id: 'gm-dose-1',
          medicineId: 'gm-amlo',
          nameAndDosage: 'Amlodipine 5mg',
          mealInstruction: 'after-food',
          frequency: '1-0-0',
          slot: 'morning',
          timeOfDay: '08:15',
          callEnabled: true,
          language: 'gu',
          phoneNumber: '+919825012346',
          durationType: 'lifetime',
          startDate: '2026-12-01',
          dayStatuses: { '2026-12-24': 'completed' },
          dayTimeOverrides: {},
        },
        {
          id: 'gm-dose-2',
          medicineId: 'gm-met',
          nameAndDosage: 'Metformin 500mg',
          mealInstruction: 'after-food',
          frequency: '0-1-0',
          slot: 'afternoon',
          timeOfDay: '13:30',
          callEnabled: true,
          language: 'gu',
          phoneNumber: '+919825012346',
          durationType: 'lifetime',
          startDate: '2026-12-01',
          dayStatuses: {},
          dayTimeOverrides: {},
        },
        {
          id: 'gm-dose-3',
          medicineId: 'gm-cal',
          nameAndDosage: 'Calcium + D3',
          mealInstruction: 'with-water',
          frequency: '0-0-1',
          slot: 'night',
          timeOfDay: '21:15',
          callEnabled: true,
          language: 'gu',
          phoneNumber: '+919825012346',
          durationType: '1-month',
          startDate: '2026-12-15',
          endDate: '2027-01-14',
          dayStatuses: {},
          dayTimeOverrides: {},
        },
      ],
      reminders: [
        {
          id: 'gm-rem-1',
          title: 'Fasting sugar check',
          spokenNote: 'Check morning fasting blood sugar before tea.',
          reminderType: 'reading',
          patientName: 'Meera Patel',
          caregiverName: 'Anjali Patel',
          phoneNumber: '+919825012346',
          language: 'gu',
          scheduleType: 'weekdays',
          timeOfDay: '07:30',
          weekdays: ['MON', 'THU'],
          durationType: 'lifetime',
          startDate: '2026-12-01',
          maxRetries: 1,
          retryDelayMinutes: 10,
          status: 'active',
          createdAt: '2026-12-15T03:00:00Z',
        },
      ],
      callLogs: [
        {
          id: 'gm-log-1',
          reminderId: 'gm-dose-1',
          reminderTitle: 'Amlodipine 5mg',
          calledAt: '2026-12-24T02:45:00Z',
          attempt: 1,
          language: 'gu',
          outcome: 'acknowledged',
          summary: 'Confirmed taken after morning breakfast.',
        },
      ],
    }
  }
  if (profileId === 'kantilal') {
    return {
      doses: [
        {
          id: 'gf-dose-1',
          medicineId: 'gf-thy',
          nameAndDosage: 'Thyroxine 50mcg',
          mealInstruction: 'before-food',
          frequency: '1-0-0',
          slot: 'morning',
          timeOfDay: '07:00',
          callEnabled: true,
          language: 'gu',
          phoneNumber: '+919825012347',
          durationType: 'lifetime',
          startDate: '2026-11-01',
          dayStatuses: { '2026-12-24': 'completed' },
          dayTimeOverrides: {},
        },
        {
          id: 'gf-dose-2',
          medicineId: 'gf-asp',
          nameAndDosage: 'Aspirin 75mg',
          mealInstruction: 'after-food',
          frequency: '0-1-0',
          slot: 'afternoon',
          timeOfDay: '14:15',
          callEnabled: true,
          language: 'gu',
          phoneNumber: '+919825012347',
          durationType: 'lifetime',
          startDate: '2026-11-01',
          dayStatuses: {},
          dayTimeOverrides: {},
        },
        {
          id: 'gf-dose-3',
          medicineId: 'gf-ator',
          nameAndDosage: 'Atorvastatin 10mg',
          mealInstruction: 'after-food',
          frequency: '0-0-1',
          slot: 'night',
          timeOfDay: '21:30',
          callEnabled: true,
          language: 'gu',
          phoneNumber: '+919825012347',
          durationType: 'lifetime',
          startDate: '2026-11-01',
          dayStatuses: {},
          dayTimeOverrides: {},
        },
      ],
      reminders: [
        {
          id: 'gf-rem-1',
          title: 'Dr. Mehta heart check',
          spokenNote: 'Carry Annual heart check visit pack.',
          reminderType: 'appointment',
          patientName: 'Kantilal Patel',
          caregiverName: 'Anjali Patel',
          phoneNumber: '+919825012347',
          language: 'gu',
          scheduleType: 'one-time',
          timeOfDay: '09:00',
          oneTimeDate: '2026-12-30',
          weekdays: [],
          durationType: 'custom',
          startDate: '2026-12-30',
          endDate: '2026-12-30',
          maxRetries: 1,
          retryDelayMinutes: 10,
          status: 'active',
          createdAt: '2026-12-20T04:00:00Z',
        },
      ],
      callLogs: [
        {
          id: 'gf-log-1',
          reminderId: 'gf-dose-1',
          reminderTitle: 'Thyroxine 50mcg',
          calledAt: '2026-12-24T01:30:00Z',
          attempt: 1,
          language: 'gu',
          outcome: 'acknowledged',
          summary: 'Confirmed taken on empty stomach.',
        },
      ],
    }
  }
  return { doses: [], reminders: [], callLogs: [] }
}
