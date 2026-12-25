import { useContext, useMemo, useState, type FormEvent } from 'react'
import {
  AlarmClock,
  CheckCircle2,
  Clock,
  Moon,
  Pencil,
  PhoneCall,
  Pill,
  Sun,
  Sunrise,
  Trash2,
  Volume2,
} from 'lucide-react'
import {
  DURATION_OPTIONS,
  LANGUAGE_LABELS,
  MEAL_INSTRUCTION_LABELS,
  SLOT_LABELS,
  buildLocalDayStrip,
  buildSpokenScriptPreview,
  computeEndDate,
  describeDuration,
  formatTime12h,
  isActiveOnDay,
  type DoseCallStatus,
  type DoseSlot,
  type DurationType,
  type MealInstruction,
  type ReminderLanguage,
  type ScheduledDose,
} from '../../domain/reminders'
import { useClock } from '../../app/ClockContext'
import { ProfileContext } from '../../app/profileStore'
import { Badge, Button, ConfirmDialog, EmptyState, FormField, Modal } from '../../ui/primitives'
import { useReminders } from './remindersStore'

const SLOT_ORDER: DoseSlot[] = ['morning', 'afternoon', 'night']
const SLOT_ICONS: Record<DoseSlot, typeof Sun> = {
  morning: Sunrise,
  afternoon: Sun,
  night: Moon,
}

const STATUS_META: Record<DoseCallStatus, { label: string; tone: 'blue' | 'neutral' | 'danger' }> = {
  scheduled: { label: 'Scheduled', tone: 'blue' },
  completed: { label: 'Done', tone: 'neutral' },
  missed: { label: 'Missed', tone: 'danger' },
}

function EditDoseModal({
  dose,
  onClose,
  onSave,
}: {
  dose: ScheduledDose
  onClose: () => void
  onSave: (patch: {
    nameAndDosage: string
    mealInstruction: MealInstruction
    timeOfDay: string
    language: ReminderLanguage
    callEnabled: boolean
    durationType: DurationType
    startDate: string
    endDate?: string
  }) => void
}) {
  const [nameAndDosage, setNameAndDosage] = useState(dose.nameAndDosage)
  const [mealInstruction, setMealInstruction] = useState<MealInstruction>(dose.mealInstruction)
  const [timeOfDay, setTimeOfDay] = useState(dose.timeOfDay)
  const [language, setLanguage] = useState<ReminderLanguage>(dose.language)
  const [callEnabled, setCallEnabled] = useState(dose.callEnabled)
  const [durationType, setDurationType] = useState<DurationType>(dose.durationType)
  const [startDate, setStartDate] = useState(dose.startDate)
  const [endDate, setEndDate] = useState(dose.endDate ?? dose.startDate)
  const [error, setError] = useState('')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!nameAndDosage.trim()) return
    if (durationType === 'custom' && endDate < startDate) {
      setError('End date must be on or after start date.')
      return
    }
    onSave({
      nameAndDosage: nameAndDosage.trim(),
      mealInstruction,
      timeOfDay,
      language,
      callEnabled,
      durationType,
      startDate,
      endDate: computeEndDate(durationType, startDate, endDate),
    })
    onClose()
  }

  return (
    <Modal open title="Edit medicine" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <FormField label="Medicine name" htmlFor="edit-dose-name" required>
          <input
            id="edit-dose-name"
            value={nameAndDosage}
            onChange={(e) => setNameAndDosage(e.target.value)}
            className="h-11 w-full rounded-xl border border-[#DAE3EE] px-3 text-sm text-[#132238] focus:border-[#205EB5] focus:outline-none"
          />
        </FormField>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="Call time" htmlFor="edit-dose-time" required>
            <input
              id="edit-dose-time"
              type="time"
              value={timeOfDay}
              onChange={(e) => setTimeOfDay(e.target.value)}
              className="h-11 w-full rounded-xl border border-[#DAE3EE] px-3 text-sm text-[#132238] focus:border-[#205EB5] focus:outline-none"
            />
          </FormField>
          <FormField label="Language" htmlFor="edit-dose-lang">
            <select
              id="edit-dose-lang"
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

        <div className="flex flex-wrap gap-2">
          {(['before-food', 'after-food', 'with-water'] as MealInstruction[]).map((meal) => (
            <button
              key={meal}
              type="button"
              onClick={() => setMealInstruction(meal)}
              className={`min-h-9 cursor-pointer rounded-full border px-3.5 text-xs font-semibold ${
                mealInstruction === meal
                  ? 'border-[#205EB5] bg-[#EAF3FF] text-[#1355A8]'
                  : 'border-[#DAE3EE] bg-white text-[#43566C]'
              }`}
            >
              {MEAL_INSTRUCTION_LABELS[meal]}
            </button>
          ))}
        </div>

        <div className="space-y-2">
          <span className="block text-xs font-semibold text-[#52657A]">How long</span>
          <div className="flex flex-wrap gap-2">
            {DURATION_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setDurationType(opt.value)}
                className={`min-h-9 cursor-pointer rounded-full border px-3.5 text-xs font-semibold ${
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
              <FormField label="Start date" htmlFor="edit-dose-start">
                <input
                  id="edit-dose-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#DAE3EE] px-2.5 text-xs text-[#132238]"
                />
              </FormField>
              <FormField label="End date" htmlFor="edit-dose-end">
                <input
                  id="edit-dose-end"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#DAE3EE] px-2.5 text-xs text-[#132238]"
                />
              </FormField>
            </div>
          )}
        </div>

        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#DCE6F2] bg-[#F7FAFD] px-3.5 py-2.5">
          <span className="text-sm font-semibold text-[#132238]">Reminder call</span>
          <input
            type="checkbox"
            checked={callEnabled}
            onChange={(e) => setCallEnabled(e.target.checked)}
            className="h-4.5 w-4.5 accent-[#205EB5]"
          />
        </label>

        {error && <p className="text-sm font-medium text-[#B42318]">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            Save
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export function MedicineScheduleQueue() {
  const { nowMs } = useClock()
  const profileCtx = useContext(ProfileContext)
  const activeProfileName = profileCtx?.activeProfile.name ?? 'Anjali Patel'
  const { doses, updateDose, removeDose, setDoseDayStatus, snoozeDose, logTestCall } = useReminders()

  const dayStrip = useMemo(() => buildLocalDayStrip(nowMs, 7), [nowMs])
  const [selectedDay, setSelectedDay] = useState(dayStrip[0].dayKey)
  const [editingDose, setEditingDose] = useState<ScheduledDose | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<ScheduledDose | null>(null)
  const [testCallDose, setTestCallDose] = useState<ScheduledDose | null>(null)
  const [snoozeOpen, setSnoozeOpen] = useState(false)

  // Only show medicines active on the selected day (respects 7 days, 1 month, custom dates, and lifetime)
  const resolvedDoses = useMemo(() => {
    return doses
      .filter((dose) => isActiveOnDay(dose, selectedDay))
      .map((dose) => ({
        dose,
        time: dose.dayTimeOverrides[selectedDay] ?? dose.timeOfDay,
        status: (dose.dayStatuses[selectedDay] ?? 'scheduled') as DoseCallStatus,
      }))
      .sort((a, b) => a.time.localeCompare(b.time))
  }, [doses, selectedDay])

  const nextUpcoming = useMemo(() => {
    return (
      resolvedDoses.find((entry) => entry.status === 'scheduled' && entry.dose.callEnabled) ?? null
    )
  }, [resolvedDoses])

  const groupedBySlot = useMemo(() => {
    const map: Record<DoseSlot, typeof resolvedDoses> = { morning: [], afternoon: [], night: [] }
    for (const entry of resolvedDoses) {
      map[entry.dose.slot].push(entry)
    }
    return map
  }, [resolvedDoses])

  const testCallTime = testCallDose
    ? formatTime12h(testCallDose.dayTimeOverrides[selectedDay] ?? testCallDose.timeOfDay)
    : ''

  return (
    <section aria-label="Medicine schedule" className="space-y-4">
      {/* Next Call Highlight Banner */}
      {nextUpcoming ? (
        <div className="rounded-2xl border border-[#BFD8FA] bg-gradient-to-r from-[#EAF3FF] to-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#205EB5] text-white">
                <PhoneCall className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-bold tracking-wide text-[#1355A8] uppercase">Next Call</p>
                <h2 className="text-lg font-bold text-[#132238]">
                  {formatTime12h(nextUpcoming.time)} · {nextUpcoming.dose.nameAndDosage}
                </h2>
                <p className="text-xs text-[#43566C]">
                  {MEAL_INSTRUCTION_LABELS[nextUpcoming.dose.mealInstruction]} ·{' '}
                  {LANGUAGE_LABELS[nextUpcoming.dose.language]} · {describeDuration(nextUpcoming.dose)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary" onClick={() => setTestCallDose(nextUpcoming.dose)}>
                <PhoneCall className="h-4 w-4" aria-hidden="true" />
                Test call
              </Button>
              <div className="relative">
                <Button variant="secondary" onClick={() => setSnoozeOpen((prev) => !prev)}>
                  <AlarmClock className="h-4 w-4" aria-hidden="true" />
                  Snooze
                </Button>
                {snoozeOpen && (
                  <div className="absolute right-0 z-20 mt-2 flex gap-1.5 rounded-xl border border-[#DAE3EE] bg-white p-2 shadow-lg">
                    {[10, 15, 30].map((min) => (
                      <button
                        key={min}
                        type="button"
                        onClick={() => {
                          snoozeDose(nextUpcoming.dose.id, selectedDay, min)
                          setSnoozeOpen(false)
                        }}
                        className="cursor-pointer whitespace-nowrap rounded-lg border border-[#DCE6F2] bg-[#F7FAFD] px-3 py-1.5 text-xs font-semibold text-[#132238] hover:bg-[#EAF3FF]"
                      >
                        +{min} min
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="mv-card flex items-center gap-2.5 px-5 py-3.5 text-sm text-[#43566C]">
          <CheckCircle2 className="h-5 w-5 text-[#205EB5]" aria-hidden="true" />
          <span>No pending calls for this day.</span>
        </div>
      )}

      {/* Day selector */}
      <div role="tablist" aria-label="Select day" className="flex gap-2 overflow-x-auto pb-1">
        {dayStrip.map((day) => {
          const active = selectedDay === day.dayKey
          return (
            <button
              key={day.dayKey}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setSelectedDay(day.dayKey)
                setSnoozeOpen(false)
              }}
              className={`min-w-[84px] shrink-0 cursor-pointer rounded-xl border px-3 py-2 text-left transition-colors ${
                active
                  ? 'border-[#205EB5] bg-[#205EB5] text-white'
                  : 'border-[#DCE6F2] bg-white text-[#132238] hover:bg-[#EAF3FF]'
              }`}
            >
              <span className="block text-sm font-bold">{day.label}</span>
              <span className={`block text-[11px] ${active ? 'text-[#DCEBFF]' : 'text-[#52657A]'}`}>
                {day.subLabel}
              </span>
            </button>
          )
        })}
      </div>

      {/* Grouped medicines: Morning, Afternoon, Night */}
      {resolvedDoses.length === 0 ? (
        <EmptyState
          icon={<Pill className="h-5 w-5" aria-hidden="true" />}
          title="No medicines scheduled for this day"
          description="Tap Add prescription above to add medicines for 7 days, 1 month, custom dates, or lifetime."
        />
      ) : (
        <div className="space-y-3">
          {SLOT_ORDER.map((slot) => {
            const entries = groupedBySlot[slot]
            if (entries.length === 0) return null
            const SlotIcon = SLOT_ICONS[slot]
            return (
              <div key={slot} className="mv-card overflow-hidden">
                <div className="flex items-center justify-between border-b border-[#EEF2F6] bg-[#F9FBFD] px-5 py-2.5">
                  <div className="flex items-center gap-2">
                    <SlotIcon className="h-4 w-4 text-[#205EB5]" aria-hidden="true" />
                    <h3 className="text-sm font-bold text-[#132238]">{SLOT_LABELS[slot]}</h3>
                  </div>
                  <span className="text-xs text-[#52657A]">{entries.length}</span>
                </div>

                <ul className="divide-y divide-[#EEF2F6]">
                  {entries.map(({ dose, time, status }) => {
                    const meta = STATUS_META[status]
                    return (
                      <li
                        key={dose.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
                      >
                        <div className="flex min-w-[200px] items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#205EB5]">
                            <Pill className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <div>
                            <p className="text-sm font-bold text-[#132238]">{dose.nameAndDosage}</p>
                            <p className="text-xs text-[#52657A]">
                              {MEAL_INSTRUCTION_LABELS[dose.mealInstruction]} · {describeDuration(dose)}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold ${
                              dose.callEnabled
                                ? 'border-[#C9DCF5] bg-[#F5F9FF] text-[#1355A8]'
                                : 'border-[#DAE3EE] bg-[#F4F7FB] text-[#66788C]'
                            }`}
                          >
                            {dose.callEnabled ? (
                              <PhoneCall className="h-3 w-3" aria-hidden="true" />
                            ) : (
                              <Clock className="h-3 w-3" aria-hidden="true" />
                            )}
                            {formatTime12h(time)}
                          </span>

                          <button
                            type="button"
                            title="Tap to mark done"
                            onClick={() =>
                              setDoseDayStatus(
                                dose.id,
                                selectedDay,
                                status === 'completed' ? 'scheduled' : 'completed',
                              )
                            }
                            className="cursor-pointer rounded-full"
                          >
                            <Badge tone={meta.tone}>{meta.label}</Badge>
                          </button>

                          <button
                            type="button"
                            aria-label={`Edit ${dose.nameAndDosage}`}
                            onClick={() => setEditingDose(dose)}
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#52657A] hover:bg-[#EAF3FF] hover:text-[#205EB5]"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${dose.nameAndDosage}`}
                            onClick={() => setDeleteTarget(dose)}
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#52657A] hover:bg-[#FEECEF] hover:text-[#B42318]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )
          })}
        </div>
      )}

      {editingDose && (
        <EditDoseModal
          dose={editingDose}
          onClose={() => setEditingDose(null)}
          onSave={(patch) => updateDose(editingDose.id, patch)}
        />
      )}

      {testCallDose && (
        <Modal open title="Call message preview" onClose={() => setTestCallDose(null)}>
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-2xl border border-[#C9DCF5] bg-[#EAF3FF] p-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#205EB5] text-white">
                <Volume2 className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-bold text-[#132238]">{testCallDose.nameAndDosage}</p>
                <p className="text-xs text-[#43566C]">
                  {LANGUAGE_LABELS[testCallDose.language]} · {testCallTime}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-[#DCE6F2] bg-[#F9FBFD] p-4">
              <p className="text-sm leading-relaxed text-[#132238]">
                {buildSpokenScriptPreview(testCallDose, testCallTime, activeProfileName)}
              </p>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="secondary"
                onClick={() => {
                  logTestCall(testCallDose, 'snoozed', selectedDay, 15)
                  setTestCallDose(null)
                }}
              >
                <AlarmClock className="h-4 w-4" aria-hidden="true" />
                Snooze 15 min
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  logTestCall(testCallDose, 'acknowledged', selectedDay)
                  setTestCallDose(null)
                }}
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Mark Done
              </Button>
            </div>
          </div>
        </Modal>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove this medicine?"
        message={
          deleteTarget
            ? `Remove ${deleteTarget.nameAndDosage} from your schedule?`
            : 'Remove this medicine?'
        }
        confirmLabel="Delete"
        tone="danger"
        onConfirm={() => {
          if (deleteTarget) removeDose(deleteTarget.id)
          setDeleteTarget(null)
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </section>
  )
}
