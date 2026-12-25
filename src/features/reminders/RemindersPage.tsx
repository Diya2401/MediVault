import { useContext, useEffect, useRef, useState, type FormEvent } from 'react'
import {
  CalendarClock,
  ChevronDown,
  FilePlus2,
  HeartPulse,
  Pause,
  Pill,
  Play,
  Plus,
  Trash2,
} from 'lucide-react'
import {
  DURATION_OPTIONS,
  LANGUAGE_LABELS,
  REMINDER_TYPE_LABELS,
  WEEKDAY_OPTIONS,
  computeEndDate,
  createSampleDetectedMedicines,
  describeSchedule,
  normalizeIndianPhone,
  toLocalIsoDate,
  type DraftDetectedMedicine,
  type DurationType,
  type ReminderLanguage,
  type ReminderOutcome,
  type ReminderScheduleType,
  type ReminderType,
  type WeekdayCode,
} from '../../domain/reminders'
import { formatInstantLocal } from '../../domain/dates'
import { useClock } from '../../app/ClockContext'
import { ProfileContext } from '../../app/profileStore'
import { Badge, Button, ConfirmDialog, FormField, Modal } from '../../ui/primitives'
import { useReminders } from './remindersStore'
import { PrescriptionScannerCard } from './PrescriptionScannerCard'
import { OcrVerificationList } from './OcrVerificationList'
import { MedicineScheduleQueue } from './MedicineScheduleQueue'

const MAX_SCAN_BYTES = 10 * 1024 * 1024
const ALLOWED_SCAN_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'application/pdf'])

const TYPE_ICONS: Record<ReminderType, typeof Pill> = {
  medicine: Pill,
  reading: HeartPulse,
  appointment: CalendarClock,
}

const OUTCOME_BADGE: Record<
  ReminderOutcome,
  { label: string; tone: 'blue' | 'warning' | 'neutral' | 'danger' }
> = {
  acknowledged: { label: 'Done', tone: 'blue' },
  snoozed: { label: 'Snoozed', tone: 'warning' },
  needs_help: { label: 'Follow-up', tone: 'danger' },
  wrong_number: { label: 'Wrong number', tone: 'danger' },
  missed: { label: 'Missed', tone: 'neutral' },
}

function AddReminderModal({
  open,
  defaultStartDate,
  defaultPatientName,
  defaultPhone,
  defaultLanguage,
  onClose,
}: {
  open: boolean
  defaultStartDate: string
  defaultPatientName: string
  defaultPhone: string
  defaultLanguage: ReminderLanguage
  onClose: () => void
}) {
  const { addReminder } = useReminders()
  const [title, setTitle] = useState('')
  const [spokenNote, setSpokenNote] = useState('')
  const [reminderType, setReminderType] = useState<ReminderType>('appointment')
  const [phoneNumber, setPhoneNumber] = useState(defaultPhone)
  const [language, setLanguage] = useState<ReminderLanguage>(defaultLanguage)
  const [scheduleType, setScheduleType] = useState<ReminderScheduleType>('daily')
  const [timeOfDay, setTimeOfDay] = useState('08:30')
  const [oneTimeDate, setOneTimeDate] = useState(defaultStartDate)
  const [weekdays, setWeekdays] = useState<WeekdayCode[]>(['MON', 'WED', 'FRI'])
  const [durationType, setDurationType] = useState<DurationType>('1-month')
  const [startDate, setStartDate] = useState(defaultStartDate)
  const [endDate, setEndDate] = useState(computeEndDate('1-month', defaultStartDate) ?? defaultStartDate)
  const [maxRetries, setMaxRetries] = useState(1)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const toggleDay = (day: WeekdayCode) => {
    setWeekdays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]))
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      setError('Enter a reminder name.')
      return
    }
    const normalizedPhone = normalizeIndianPhone(phoneNumber)
    if (!normalizedPhone) {
      setError('Enter a valid 10-digit mobile number.')
      return
    }
    if (scheduleType === 'weekdays' && weekdays.length === 0) {
      setError('Choose at least one day.')
      return
    }
    if (scheduleType === 'one-time' && !oneTimeDate) {
      setError('Choose a date.')
      return
    }
    if (scheduleType !== 'one-time' && durationType === 'custom' && endDate < startDate) {
      setError('End date must be on or after start date.')
      return
    }
    setError('')
    setSaving(true)
    try {
      const resolvedStart = scheduleType === 'one-time' ? oneTimeDate : startDate
      const resolvedEnd =
        scheduleType === 'one-time'
          ? oneTimeDate
          : computeEndDate(durationType, resolvedStart, endDate)
      await addReminder({
        title: title.trim(),
        spokenNote: spokenNote.trim(),
        reminderType,
        patientName: defaultPatientName,
        caregiverName: defaultPatientName === 'Aarav Patel' ? 'Priya Patel' : 'Aarav Patel',
        phoneNumber: normalizedPhone,
        language,
        scheduleType,
        timeOfDay,
        oneTimeDate: scheduleType === 'one-time' ? oneTimeDate : undefined,
        weekdays: scheduleType === 'weekdays' ? weekdays : [],
        durationType: scheduleType === 'one-time' ? 'custom' : durationType,
        startDate: resolvedStart,
        endDate: resolvedEnd,
        maxRetries,
        retryDelayMinutes: 10,
      })
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save reminder.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} title="Add reminder" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-3 gap-2">
          {(['medicine', 'reading', 'appointment'] as const).map((type) => {
            const Icon = TYPE_ICONS[type]
            const active = reminderType === type
            return (
              <button
                key={type}
                type="button"
                onClick={() => setReminderType(type)}
                className={`flex min-h-11 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-semibold ${
                  active
                    ? 'border-[#205EB5] bg-[#EAF3FF] text-[#1355A8]'
                    : 'border-[#DAE3EE] bg-white text-[#43566C] hover:bg-[#F3F6FA]'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {REMINDER_TYPE_LABELS[type]}
              </button>
            )
          })}
        </div>

        <FormField label="Name" htmlFor="rem-title" required>
          <input
            id="rem-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Evening sugar check"
            className="h-11 w-full rounded-xl border border-[#DAE3EE] px-3 text-sm text-[#132238] focus:border-[#205EB5] focus:outline-none"
          />
        </FormField>

        <FormField label="Note to speak (optional)" htmlFor="rem-note">
          <input
            id="rem-note"
            value={spokenNote}
            onChange={(e) => setSpokenNote(e.target.value)}
            placeholder="e.g. Bring reports for your visit"
            className="h-11 w-full rounded-xl border border-[#DAE3EE] px-3 text-sm text-[#132238] focus:border-[#205EB5] focus:outline-none"
          />
        </FormField>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="Phone number" htmlFor="rem-phone" required>
            <input
              id="rem-phone"
              type="tel"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              className="h-11 w-full rounded-xl border border-[#DAE3EE] px-3 text-sm text-[#132238] focus:border-[#205EB5] focus:outline-none"
            />
          </FormField>
          <FormField label="Language" htmlFor="rem-lang">
            <select
              id="rem-lang"
              value={language}
              onChange={(e) => setLanguage(e.target.value as ReminderLanguage)}
              className="h-11 w-full rounded-xl border border-[#DAE3EE] bg-white px-3 py-2 text-sm text-[#132238] focus:border-[#205EB5] focus:outline-none"
            >
              <option value="hi">Hindi</option>
              <option value="gu">Gujarati</option>
              <option value="en">English</option>
            </select>
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="How often" htmlFor="rem-sched">
            <select
              id="rem-sched"
              value={scheduleType}
              onChange={(e) => setScheduleType(e.target.value as ReminderScheduleType)}
              className="h-11 w-full rounded-xl border border-[#DAE3EE] bg-white px-3 py-2 text-sm text-[#132238] focus:border-[#205EB5] focus:outline-none"
            >
              <option value="daily">Every day</option>
              <option value="weekdays">Chosen days</option>
              <option value="one-time">One date</option>
            </select>
          </FormField>
          <FormField label="Time" htmlFor="rem-time" required>
            <input
              id="rem-time"
              type="time"
              value={timeOfDay}
              onChange={(e) => setTimeOfDay(e.target.value)}
              className="h-11 w-full rounded-xl border border-[#DAE3EE] px-3 text-sm text-[#132238] focus:border-[#205EB5] focus:outline-none"
            />
          </FormField>
        </div>

        {scheduleType === 'one-time' ? (
          <FormField label="Date" htmlFor="rem-date" required>
            <input
              id="rem-date"
              type="date"
              value={oneTimeDate}
              onChange={(e) => setOneTimeDate(e.target.value)}
              className="h-11 w-full rounded-xl border border-[#DAE3EE] px-3 text-sm text-[#132238] focus:border-[#205EB5] focus:outline-none"
            />
          </FormField>
        ) : (
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-[#52657A]">How long</span>
            <div className="flex flex-wrap gap-2">
              {DURATION_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setDurationType(opt.value)
                    const nextEnd = computeEndDate(opt.value, startDate, endDate)
                    if (nextEnd) setEndDate(nextEnd)
                  }}
                  className={`min-h-9 cursor-pointer rounded-full border px-3 text-xs font-semibold ${
                    durationType === opt.value
                      ? 'border-[#205EB5] bg-[#205EB5] text-white'
                      : 'border-[#DAE3EE] bg-white text-[#43566C]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {durationType === 'custom' && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <FormField label="Start date" htmlFor="rem-start">
                  <input
                    id="rem-start"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#DAE3EE] px-2.5 text-xs text-[#132238]"
                  />
                </FormField>
                <FormField label="End date" htmlFor="rem-end">
                  <input
                    id="rem-end"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#DAE3EE] px-2.5 text-xs text-[#132238]"
                  />
                </FormField>
              </div>
            )}
          </div>
        )}

        {scheduleType === 'weekdays' && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Choose days">
            {WEEKDAY_OPTIONS.map((d) => (
              <button
                key={d.code}
                type="button"
                onClick={() => toggleDay(d.code)}
                className={`min-h-9 cursor-pointer rounded-xl border px-3 text-xs font-semibold ${
                  weekdays.includes(d.code)
                    ? 'border-[#205EB5] bg-[#205EB5] text-white'
                    : 'border-[#DAE3EE] bg-white text-[#43566C] hover:bg-[#F3F6FA]'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        )}

        <FormField label="If unanswered" htmlFor="rem-retries">
          <select
            id="rem-retries"
            value={maxRetries}
            onChange={(e) => setMaxRetries(Number(e.target.value))}
            className="h-11 w-full rounded-xl border border-[#DAE3EE] bg-white px-3 py-2 text-sm text-[#132238] focus:border-[#205EB5] focus:outline-none"
          >
            <option value={0}>Do not call again</option>
            <option value={1}>Try once more after 10 min</option>
            <option value={2}>Try twice more (10 min apart)</option>
          </select>
        </FormField>

        {error && <p className="text-sm font-medium text-[#B42318]">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save reminder'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export function RemindersPage() {
  const { nowMs } = useClock()
  const profileCtx = useContext(ProfileContext)
  const activeProfile = profileCtx?.activeProfile
  const activeName = activeProfile?.name ?? 'Aarav Patel'
  const activePhone = activeProfile?.phoneNumber ?? '+919825012345'
  const activeLang = activeProfile?.preferredLanguage ?? 'hi'
  const todayIso = toLocalIsoDate(nowMs)
  const { reminders, callLogs, toggleReminder, removeReminder, saveDetectedMedicines } =
    useReminders()

  const [modalKey, setModalKey] = useState(0)
  const [addOpen, setAddOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)
  const [historyOpen, setHistoryOpen] = useState(false)

  // Drag-and-drop / upload card stays hidden until user taps "Add prescription"
  const [scannerOpen, setScannerOpen] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [scanProgress, setScanProgress] = useState(0)
  const [scanError, setScanError] = useState('')
  const [scannedFileName, setScannedFileName] = useState<string | null>(null)
  const [scannedPreviewUrl, setScannedPreviewUrl] = useState<string | null>(null)
  const [scannedIsPdf, setScannedIsPdf] = useState(false)
  const [detectedItems, setDetectedItems] = useState<DraftDetectedMedicine[] | null>(null)
  const [savedNotice, setSavedNotice] = useState('')
  const timersRef = useRef<number[]>([])

  const clearScanTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id)
    timersRef.current = []
  }

  useEffect(() => {
    return () => {
      clearScanTimers()
      if (scannedPreviewUrl) URL.revokeObjectURL(scannedPreviewUrl)
    }
  }, [scannedPreviewUrl])

  const startScanFlow = (fileName: string, previewUrl: string | null, isPdf: boolean) => {
    clearScanTimers()
    setScanError('')
    setSavedNotice('')
    setDetectedItems(null)
    setScannedFileName(fileName)
    setScannedPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return previewUrl
    })
    setScannedIsPdf(isPdf)
    setScanning(true)
    setScanProgress(20)

    const t1 = window.setTimeout(() => setScanProgress(55), 240)
    const t2 = window.setTimeout(() => setScanProgress(88), 500)
    const t3 = window.setTimeout(() => {
      setScanProgress(100)
      setScanning(false)
      setDetectedItems(createSampleDetectedMedicines(todayIso))
    }, 760)
    timersRef.current = [t1, t2, t3]
  }

  const handleFileSelected = (file: File) => {
    if (!ALLOWED_SCAN_TYPES.has(file.type)) {
      setScanError('Please upload a JPG, PNG, WebP, or PDF file.')
      return
    }
    if (file.size > MAX_SCAN_BYTES) {
      setScanError('Please pick a file smaller than 10 MB.')
      return
    }
    const isPdf = file.type === 'application/pdf'
    const url = isPdf ? null : URL.createObjectURL(file)
    startScanFlow(file.name, url, isPdf)
  }

  const handleResetScanner = (keepOpen: boolean) => {
    clearScanTimers()
    setScanning(false)
    setDetectedItems(null)
    setScanProgress(0)
    setScanError('')
    setScannedFileName(null)
    setScannerOpen(keepOpen)
    setScannedPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return null
    })
  }

  const handleSaveAll = async (phoneNumber: string) => {
    if (!detectedItems) return
    const addedCount = await saveDetectedMedicines(detectedItems, phoneNumber)
    handleResetScanner(false)
    setSavedNotice(`Added ${addedCount} ${addedCount === 1 ? 'dose' : 'doses'} to your schedule.`)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#132238] sm:text-3xl">Reminders</h1>
          <p className="mt-0.5 text-sm text-[#52657A]">
            Daily medicine timings and automatic phone calls.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="primary"
            onClick={() => {
              setSavedNotice('')
              setScannerOpen(true)
            }}
          >
            <FilePlus2 className="h-4 w-4" aria-hidden="true" />
            Add prescription
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setModalKey((k) => k + 1)
              setAddOpen(true)
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add reminder
          </Button>
        </div>
      </div>

      {savedNotice && (
        <div
          role="status"
          className="rounded-xl border border-[#C9DCF5] bg-[#EAF3FF] px-4 py-2.5 text-sm font-semibold text-[#1355A8]"
        >
          {savedNotice}
        </div>
      )}

      {detectedItems && scannedFileName ? (
        <OcrVerificationList
          fileName={scannedFileName}
          previewUrl={scannedPreviewUrl}
          isPdf={scannedIsPdf}
          defaultStartDate={todayIso}
          items={detectedItems}
          onChangeItems={setDetectedItems}
          onRescan={() => handleResetScanner(true)}
          onSaveAll={handleSaveAll}
        />
      ) : (
        scannerOpen && (
          <PrescriptionScannerCard
            scanning={scanning}
            scanProgress={scanProgress}
            scanError={scanError}
            onFileSelected={handleFileSelected}
            onTrySample={() => startScanFlow('Prescription_Dr_Mehta.pdf', null, true)}
            onClose={() => handleResetScanner(false)}
          />
        )
      )}

      <MedicineScheduleQueue />

      {/* Clear plain-language heading replacing "Visits & check-ins" */}
      {reminders.length > 0 && (
        <section aria-label="Doctor and health checks" className="mv-card overflow-hidden">
          <div className="border-b border-[#EEF2F6] bg-[#F9FBFD] px-5 py-3">
            <h2 className="text-sm font-bold text-[#132238]">
              Doctor &amp; Health Checks ({reminders.length})
            </h2>
            <p className="text-xs text-[#52657A]">
              Extra call reminders for doctor appointments, blood sugar, and BP checks.
            </p>
          </div>
          <ul className="divide-y divide-[#EEF2F6]">
            {reminders.map((rem) => {
              const Icon = TYPE_ICONS[rem.reminderType]
              return (
                <li
                  key={rem.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#205EB5]">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-[#132238]">{rem.title}</p>
                      <p className="text-xs text-[#52657A]">
                        {describeSchedule(rem)} · {LANGUAGE_LABELS[rem.language]}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={rem.status === 'active' ? 'blue' : 'neutral'}>
                      {rem.status === 'active' ? 'Active' : 'Paused'}
                    </Badge>
                    <Button variant="secondary" size="sm" onClick={() => void toggleReminder(rem.id)}>
                      {rem.status === 'active' ? (
                        <>
                          <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                          Pause
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5" aria-hidden="true" />
                          Resume
                        </>
                      )}
                    </Button>
                    <button
                      type="button"
                      aria-label={`Delete ${rem.title}`}
                      onClick={() => setDeleteTarget(rem.id)}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#52657A] hover:bg-[#FEECEF] hover:text-[#B42318]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <section aria-label="Call history" className="mv-card overflow-hidden">
        <button
          type="button"
          aria-expanded={historyOpen}
          onClick={() => setHistoryOpen((prev) => !prev)}
          className="flex w-full cursor-pointer items-center justify-between px-5 py-3 text-left hover:bg-[#F9FBFD]"
        >
          <span className="text-sm font-bold text-[#132238]">
            Call history ({callLogs.length})
          </span>
          <ChevronDown
            className={`h-4 w-4 text-[#52657A] transition-transform ${historyOpen ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>

        {historyOpen && (
          <ul className="divide-y divide-[#EEF2F6] border-t border-[#EEF2F6]">
            {callLogs.length === 0 ? (
              <li className="px-5 py-4 text-sm text-[#52657A]">No calls yet.</li>
            ) : (
              callLogs.map((log) => {
                const badge = OUTCOME_BADGE[log.outcome]
                return (
                  <li
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-5 py-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#132238]">{log.reminderTitle}</p>
                      <p className="text-xs text-[#52657A]">
                        {formatInstantLocal(log.calledAt)} · {log.summary}
                      </p>
                    </div>
                    <Badge tone={badge.tone}>{badge.label}</Badge>
                  </li>
                )
              })
            )}
          </ul>
        )}
      </section>

      <AddReminderModal
        key={`${activeProfile?.id ?? 'aarav'}-${modalKey}`}
        open={addOpen}
        defaultStartDate={todayIso}
        defaultPatientName={activeName}
        defaultPhone={activePhone}
        defaultLanguage={activeLang}
        onClose={() => setAddOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this reminder?"
        message="This stops future calls for this reminder."
        confirmLabel="Delete"
        tone="danger"
        onConfirm={() => {
          if (deleteTarget) void removeReminder(deleteTarget)
          setDeleteTarget(null)
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
