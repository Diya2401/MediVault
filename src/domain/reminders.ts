export type ReminderType = 'medicine' | 'reading' | 'appointment'
export type ReminderLanguage = 'en' | 'hi' | 'gu'
export type ReminderScheduleType = 'daily' | 'weekdays' | 'one-time'
export type WeekdayCode = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN'

export type MealInstruction = 'before-food' | 'after-food' | 'with-water'
export type DoseSlot = 'morning' | 'afternoon' | 'night'
export type FrequencyCode = '1-0-0' | '0-1-0' | '0-0-1' | '1-0-1' | '1-1-1'
export type DoseCallStatus = 'scheduled' | 'completed' | 'missed'
export type DurationType = '7-days' | '1-month' | 'custom' | 'lifetime'

export interface DraftDetectedMedicine {
  id: string
  nameAndDosage: string
  mealInstruction: MealInstruction
  frequency: FrequencyCode
  doseTimes: string[] // 24h HH:MM per active dose slot
  callEnabled: boolean
  language: ReminderLanguage
  durationType: DurationType
  startDate: string // YYYY-MM-DD
  endDate?: string // YYYY-MM-DD (undefined when lifetime)
}

export interface ScheduledDose {
  id: string
  medicineId: string
  nameAndDosage: string
  mealInstruction: MealInstruction
  frequency: FrequencyCode
  slot: DoseSlot
  timeOfDay: string // 24h HH:MM
  callEnabled: boolean
  language: ReminderLanguage
  phoneNumber: string
  durationType: DurationType
  startDate: string // YYYY-MM-DD
  endDate?: string // YYYY-MM-DD (undefined when lifetime)
  dayStatuses: Record<string, DoseCallStatus>
  dayTimeOverrides: Record<string, string>
}

export interface VoiceReminder {
  id: string
  title: string
  spokenNote: string
  reminderType: ReminderType
  patientName: string
  caregiverName?: string
  phoneNumber: string
  language: ReminderLanguage
  scheduleType: ReminderScheduleType
  timeOfDay: string // 24h HH:MM evaluated in Asia/Kolkata
  oneTimeDate?: string // YYYY-MM-DD for one-time
  weekdays: WeekdayCode[]
  durationType: DurationType
  startDate: string
  endDate?: string
  maxRetries: number
  retryDelayMinutes: number
  status: 'active' | 'paused'
  createdAt: string
}

export type ReminderOutcome = 'acknowledged' | 'snoozed' | 'needs_help' | 'wrong_number' | 'missed'

export interface ReminderCallLog {
  id: string
  reminderId: string
  reminderTitle: string
  calledAt: string // ISO UTC Z
  attempt: number
  language: ReminderLanguage
  outcome: ReminderOutcome
  summary: string
}

export const LANGUAGE_LABELS: Record<ReminderLanguage, string> = {
  en: 'English',
  hi: 'Hindi',
  gu: 'Gujarati',
}

export const REMINDER_TYPE_LABELS: Record<ReminderType, string> = {
  medicine: 'Medicine',
  reading: 'Health check',
  appointment: 'Doctor visit',
}

export const MEAL_INSTRUCTION_LABELS: Record<MealInstruction, string> = {
  'before-food': 'Before Food',
  'after-food': 'After Food',
  'with-water': 'With Water',
}

export const DURATION_OPTIONS: Array<{ value: DurationType; label: string }> = [
  { value: '7-days', label: '7 days' },
  { value: '1-month', label: '1 month' },
  { value: 'custom', label: 'Custom dates' },
  { value: 'lifetime', label: 'Lifetime' },
]

export const FREQUENCY_OPTIONS: Array<{ code: FrequencyCode; label: string; times: string[] }> = [
  { code: '1-0-0', label: 'Morning (1-0-0)', times: ['08:30'] },
  { code: '0-1-0', label: 'Afternoon (0-1-0)', times: ['14:00'] },
  { code: '0-0-1', label: 'Night (0-0-1)', times: ['21:00'] },
  { code: '1-0-1', label: 'Morning, Night (1-0-1)', times: ['08:30', '21:00'] },
  { code: '1-1-1', label: 'Morning, Afternoon, Night (1-1-1)', times: ['08:30', '14:00', '21:00'] },
]

export const SLOT_LABELS: Record<DoseSlot, string> = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  night: 'Night',
}

export const WEEKDAY_OPTIONS: Array<{ code: WeekdayCode; label: string }> = [
  { code: 'MON', label: 'Mon' },
  { code: 'TUE', label: 'Tue' },
  { code: 'WED', label: 'Wed' },
  { code: 'THU', label: 'Thu' },
  { code: 'FRI', label: 'Fri' },
  { code: 'SAT', label: 'Sat' },
  { code: 'SUN', label: 'Sun' },
]

export function toLocalIsoDate(ms: number): string {
  const d = new Date(ms)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`
}

export function computeEndDate(
  durationType: DurationType,
  startDate: string,
  customEndDate?: string,
): string | undefined {
  if (durationType === 'lifetime') return undefined
  if (durationType === '7-days') return addDaysIso(startDate, 6)
  if (durationType === '1-month') return addDaysIso(startDate, 29)
  return customEndDate || addDaysIso(startDate, 6)
}

export function isActiveOnDay(
  item: { startDate: string; endDate?: string },
  dayKey: string,
): boolean {
  if (dayKey < item.startDate) return false
  if (item.endDate && dayKey > item.endDate) return false
  return true
}

export function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  if (!y || !m || !d) return isoDate
  const dt = new Date(Date.UTC(y, m - 1, d))
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(dt)
}

export function describeDuration(item: { durationType: DurationType; endDate?: string }): string {
  if (item.durationType === 'lifetime') return 'Lifetime'
  if (item.durationType === '1-month') {
    return item.endDate ? `1 month (until ${formatShortDate(item.endDate)})` : '1 month'
  }
  if (item.durationType === '7-days') {
    return item.endDate ? `7 days (until ${formatShortDate(item.endDate)})` : '7 days'
  }
  return item.endDate ? `Until ${formatShortDate(item.endDate)}` : 'Custom'
}

export function slotFromTime(hhmm: string): DoseSlot {
  const match = /^(\d{2}):(\d{2})$/.exec(hhmm.trim())
  const hour = match ? Number(match[1]) : 9
  if (hour < 12) return 'morning'
  if (hour < 17) return 'afternoon'
  return 'night'
}

export function defaultTimesForFrequency(code: FrequencyCode): string[] {
  const found = FREQUENCY_OPTIONS.find((f) => f.code === code)
  return found ? [...found.times] : ['08:30']
}

export function addMinutesToTime(hhmm: string, minutesToAdd: number): string {
  const match = /^(\d{2}):(\d{2})$/.exec(hhmm.trim())
  if (!match) return hhmm
  const total = (Number(match[1]) * 60 + Number(match[2]) + minutesToAdd + 1440) % 1440
  const h = Math.floor(total / 60)
  const m = total % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function formatTime12h(hhmm: string): string {
  const match = /^(\d{2}):(\d{2})$/.exec(hhmm.trim())
  if (!match) return hhmm
  const h = Number(match[1])
  const m = Number(match[2])
  const period = h < 12 ? 'AM' : 'PM'
  const h12 = h % 12 || 12
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`
}

export function normalizeIndianPhone(raw: string): string | null {
  const cleaned = raw.replace(/[\s\-()]+/g, '').trim()
  if (/^\+91[6-9]\d{9}$/.test(cleaned)) return cleaned
  if (/^91[6-9]\d{9}$/.test(cleaned)) return `+${cleaned}`
  if (/^[6-9]\d{9}$/.test(cleaned)) return `+91${cleaned}`
  if (/^\+[1-9]\d{7,14}$/.test(cleaned)) return cleaned
  return null
}

export function describeSchedule(
  rem: Pick<
    VoiceReminder,
    'scheduleType' | 'timeOfDay' | 'oneTimeDate' | 'weekdays' | 'durationType' | 'endDate'
  >,
): string {
  const timeLabel = formatTime12h(rem.timeOfDay)
  if (rem.scheduleType === 'one-time') {
    return rem.oneTimeDate ? `${formatShortDate(rem.oneTimeDate)} · ${timeLabel}` : `Once · ${timeLabel}`
  }
  const dur = describeDuration(rem)
  if (rem.scheduleType === 'daily') return `Every day · ${timeLabel} · ${dur}`
  const days =
    rem.weekdays.length > 0
      ? rem.weekdays.map((d) => d[0] + d.slice(1).toLowerCase()).join(', ')
      : 'Selected days'
  return `${days} · ${timeLabel} · ${dur}`
}

export function buildLocalDayStrip(baseMs: number, count = 7): Array<{
  dayKey: string
  label: string
  subLabel: string
}> {
  const out: Array<{ dayKey: string; label: string; subLabel: string }> = []
  const weekdayFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'short' })
  const dayMonthFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' })
  for (let i = 0; i < count; i += 1) {
    const d = new Date(baseMs + i * 86_400_000)
    out.push({
      dayKey: toLocalIsoDate(d.getTime()),
      label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : weekdayFmt.format(d),
      subLabel: dayMonthFmt.format(d),
    })
  }
  return out
}

export function buildSpokenScriptPreview(
  dose: ScheduledDose,
  timeLabel: string,
  patientName = 'Anjali',
): string {
  const firstName = patientName.trim().split(/\s+/)[0] || 'there'
  const meal = MEAL_INSTRUCTION_LABELS[dose.mealInstruction]
  if (dose.language === 'hi') {
    return `नमस्ते ${firstName} जी, यह मेडीवॉल्ट रिमाइंडर कॉल है। ${timeLabel} पर आपकी दवाई ${dose.nameAndDosage} (${meal}) लेने का समय हो गया है। क्या आपने दवाई ले ली है?`
  }
  if (dose.language === 'gu') {
    return `નમસ્તે ${firstName} જી, આ મેડીવૉલ્ટ રિમાઇન્ડર કોલ છે. ${timeLabel} વાગ્યે તમારી દવા ${dose.nameAndDosage} (${meal}) લેવાનો સમય થયો છે. શું તમે દવા લીધી છે?`
  }
  return `Hello ${firstName}, this is your MediVault reminder call. It is ${timeLabel} — time for ${dose.nameAndDosage} (${meal}). Have you taken it, or should I call again in 15 minutes?`
}

export function createSampleDetectedMedicines(startDate = '2026-12-24'): DraftDetectedMedicine[] {
  return [
    {
      id: 'draft-1',
      nameAndDosage: 'Paracetamol 500mg',
      mealInstruction: 'after-food',
      frequency: '1-0-1',
      doseTimes: ['08:30', '21:00'],
      callEnabled: true,
      language: 'hi',
      durationType: '7-days',
      startDate,
      endDate: computeEndDate('7-days', startDate),
    },
    {
      id: 'draft-2',
      nameAndDosage: 'Amoxicillin 500mg',
      mealInstruction: 'after-food',
      frequency: '1-1-1',
      doseTimes: ['08:30', '14:00', '21:00'],
      callEnabled: true,
      language: 'en',
      durationType: 'custom',
      startDate,
      endDate: addDaysIso(startDate, 4),
    },
    {
      id: 'draft-3',
      nameAndDosage: 'Pantoprazole 40mg',
      mealInstruction: 'before-food',
      frequency: '1-0-0',
      doseTimes: ['07:30'],
      callEnabled: true,
      language: 'gu',
      durationType: '1-month',
      startDate,
      endDate: computeEndDate('1-month', startDate),
    },
  ]
}

// Realistic varied courses so switching days genuinely shows finished courses dropping off
export const INITIAL_SCHEDULED_DOSES: ScheduledDose[] = [
  {
    id: 'dose-1',
    medicineId: 'med-panto',
    nameAndDosage: 'Pantoprazole 40mg',
    mealInstruction: 'before-food',
    frequency: '1-0-0',
    slot: 'morning',
    timeOfDay: '08:00',
    callEnabled: true,
    language: 'gu',
    phoneNumber: '+919825012345',
    durationType: '1-month',
    startDate: '2026-12-20',
    endDate: '2027-01-19',
    dayStatuses: { '2026-12-24': 'completed' },
    dayTimeOverrides: {},
  },
  {
    id: 'dose-2',
    medicineId: 'med-amlo',
    nameAndDosage: 'Amlodipine 5mg',
    mealInstruction: 'with-water',
    frequency: '1-0-0',
    slot: 'morning',
    timeOfDay: '09:00',
    callEnabled: true,
    language: 'hi',
    phoneNumber: '+919825012345',
    durationType: 'lifetime',
    startDate: '2026-12-01',
    endDate: undefined,
    dayStatuses: { '2026-12-24': 'missed' },
    dayTimeOverrides: {},
  },
  {
    id: 'dose-3',
    medicineId: 'med-amox',
    nameAndDosage: 'Amoxicillin 500mg',
    mealInstruction: 'after-food',
    frequency: '1-1-1',
    slot: 'afternoon',
    timeOfDay: '14:00',
    callEnabled: true,
    language: 'en',
    phoneNumber: '+919825012345',
    durationType: 'custom',
    startDate: '2026-12-22',
    endDate: '2026-12-26', // Finishes Saturday; gone from Sunday onward
    dayStatuses: {},
    dayTimeOverrides: {},
  },
  {
    id: 'dose-4',
    medicineId: 'med-para',
    nameAndDosage: 'Paracetamol 500mg',
    mealInstruction: 'after-food',
    frequency: '1-0-1',
    slot: 'night',
    timeOfDay: '21:00',
    callEnabled: true,
    language: 'hi',
    phoneNumber: '+919825012345',
    durationType: '7-days',
    startDate: '2026-12-24',
    endDate: '2026-12-30',
    dayStatuses: {},
    dayTimeOverrides: {},
  },
]

export const INITIAL_REMINDERS: VoiceReminder[] = [
  {
    id: 'rem-2',
    title: 'Blood sugar check',
    spokenNote: 'Check fasting blood sugar before breakfast and log it.',
    reminderType: 'reading',
    patientName: 'Anjali Patel',
    caregiverName: 'Priya Patel',
    phoneNumber: '+919825012345',
    language: 'en',
    scheduleType: 'weekdays',
    timeOfDay: '07:45',
    weekdays: ['MON', 'WED', 'FRI'],
    durationType: 'lifetime',
    startDate: '2026-12-01',
    endDate: undefined,
    maxRetries: 1,
    retryDelayMinutes: 10,
    status: 'active',
    createdAt: '2026-12-21T02:15:00Z',
  },
  {
    id: 'rem-3',
    title: 'Dr. Rajesh Mehta appointment',
    spokenNote: 'Carry your Knee and back Visit Pack for your 11 AM visit.',
    reminderType: 'appointment',
    patientName: 'Anjali Patel',
    caregiverName: 'Priya Patel',
    phoneNumber: '+919825012345',
    language: 'gu',
    scheduleType: 'one-time',
    timeOfDay: '09:30',
    oneTimeDate: '2026-12-28',
    weekdays: [],
    durationType: 'custom',
    startDate: '2026-12-28',
    endDate: '2026-12-28',
    maxRetries: 2,
    retryDelayMinutes: 15,
    status: 'active',
    createdAt: '2026-12-23T06:00:00Z',
  },
]

export const INITIAL_CALL_LOGS: ReminderCallLog[] = [
  {
    id: 'rcl-3',
    reminderId: 'dose-1',
    reminderTitle: 'Pantoprazole 40mg',
    calledAt: '2026-12-24T02:30:00Z',
    attempt: 1,
    language: 'gu',
    outcome: 'acknowledged',
    summary: 'Confirmed taken before breakfast.',
  },
  {
    id: 'rcl-2',
    reminderId: 'dose-2',
    reminderTitle: 'Amlodipine 5mg',
    calledAt: '2026-12-24T03:30:00Z',
    attempt: 1,
    language: 'hi',
    outcome: 'missed',
    summary: 'No answer on first call; retry queued 10 minutes later.',
  },
  {
    id: 'rcl-1',
    reminderId: 'dose-3',
    reminderTitle: 'Amoxicillin 500mg',
    calledAt: '2026-12-23T08:30:00Z',
    attempt: 1,
    language: 'en',
    outcome: 'snoozed',
    summary: 'Asked for an automatic follow-up call in 15 minutes.',
  },
]
