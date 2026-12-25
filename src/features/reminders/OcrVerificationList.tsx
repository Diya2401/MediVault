import { useContext, useState } from 'react'
import { CheckCircle2, FileText, PhoneCall, Pill, Plus, RotateCcw, Trash2 } from 'lucide-react'
import {
  DURATION_OPTIONS,
  MEAL_INSTRUCTION_LABELS,
  computeEndDate,
  defaultTimesForFrequency,
  normalizeIndianPhone,
  type DraftDetectedMedicine,
  type DurationType,
  type FrequencyCode,
  type MealInstruction,
  type ReminderLanguage,
} from '../../domain/reminders'
import { ProfileContext } from '../../app/profileStore'
import { Badge, Button } from '../../ui/primitives'

const SIMPLE_FREQUENCY_OPTIONS: Array<{ code: FrequencyCode; label: string }> = [
  { code: '1-0-0', label: 'Morning only' },
  { code: '0-1-0', label: 'Afternoon only' },
  { code: '0-0-1', label: 'Night only' },
  { code: '1-0-1', label: 'Morning & Night' },
  { code: '1-1-1', label: '3 times a day' },
]

interface OcrVerificationListProps {
  fileName: string
  previewUrl: string | null
  isPdf: boolean
  defaultStartDate: string
  items: DraftDetectedMedicine[]
  onChangeItems: (next: DraftDetectedMedicine[]) => void
  onRescan: () => void
  onSaveAll: (phoneNumber: string) => Promise<void>
}

export function OcrVerificationList({
  fileName,
  previewUrl,
  isPdf,
  defaultStartDate,
  items,
  onChangeItems,
  onRescan,
  onSaveAll,
}: OcrVerificationListProps) {
  const profileCtx = useContext(ProfileContext)
  const [phoneNumber, setPhoneNumber] = useState(profileCtx?.activeProfile.phoneNumber ?? '+919825012345')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const patchItem = (id: string, patch: Partial<DraftDetectedMedicine>) => {
    onChangeItems(items.map((item) => (item.id === id ? { ...item, ...patch } : item)))
  }

  const applyDurationToItem = (id: string, durationType: DurationType) => {
    onChangeItems(
      items.map((item) => {
        if (item.id !== id) return item
        return {
          ...item,
          durationType,
          endDate: computeEndDate(durationType, item.startDate, item.endDate),
        }
      }),
    )
  }

  const applyDurationToAll = (durationType: DurationType) => {
    onChangeItems(
      items.map((item) => ({
        ...item,
        durationType,
        endDate: computeEndDate(durationType, item.startDate, item.endDate),
      })),
    )
  }

  const updateDoseTime = (id: string, index: number, value: string) => {
    onChangeItems(
      items.map((item) => {
        if (item.id !== id) return item
        const nextTimes = [...item.doseTimes]
        nextTimes[index] = value
        return { ...item, doseTimes: nextTimes }
      }),
    )
  }

  const addEmptyMedicine = () => {
    onChangeItems([
      ...items,
      {
        id: `draft-${Math.random().toString(36).slice(2, 8)}`,
        nameAndDosage: '',
        mealInstruction: 'after-food',
        frequency: '1-0-0',
        doseTimes: ['08:30'],
        callEnabled: true,
        language: 'hi',
        durationType: '7-days',
        startDate: defaultStartDate,
        endDate: computeEndDate('7-days', defaultStartDate),
      },
    ])
  }

  const handleSave = async () => {
    const normalized = normalizeIndianPhone(phoneNumber)
    if (!normalized) {
      setError('Enter a valid 10-digit mobile number.')
      return
    }
    const validItems = items.filter((i) => i.nameAndDosage.trim().length > 0)
    if (validItems.length === 0) {
      setError('Keep at least one medicine name before saving.')
      return
    }
    for (const item of validItems) {
      if (item.durationType === 'custom' && item.endDate && item.endDate < item.startDate) {
        setError(`End date for ${item.nameAndDosage} must be on or after its start date.`)
        return
      }
    }
    setError('')
    setSaving(true)
    try {
      await onSaveAll(normalized)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save medicines.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section aria-label="Check medicines" className="mv-card space-y-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DCE6F2] bg-[#F7FAFD] p-3">
        <div className="flex items-center gap-3">
          {previewUrl && !isPdf ? (
            <img
              src={previewUrl}
              alt="Prescription preview"
              className="h-12 w-12 shrink-0 rounded-xl border border-[#DAE3EE] bg-white object-cover"
            />
          ) : (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#205EB5]">
              <FileText className="h-5 w-5" aria-hidden="true" />
            </div>
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-bold text-[#132238]">{fileName}</p>
              <Badge tone="blue">{items.length} medicines</Badge>
            </div>
            <p className="text-xs text-[#52657A]">Check the details and duration before saving.</p>
          </div>
        </div>
        <Button variant="secondary" size="sm" onClick={onRescan}>
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Change file
        </Button>
      </div>

      {/* One-tap shortcut to set duration for all medicines at once */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold text-[#52657A]">Set all to:</span>
        {DURATION_OPTIONS.filter((o) => o.value !== 'custom').map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => applyDurationToAll(opt.value)}
            className="min-h-8 cursor-pointer rounded-full border border-[#DAE3EE] bg-white px-3 font-semibold text-[#43566C] hover:border-[#205EB5] hover:bg-[#EAF3FF] hover:text-[#1355A8]"
          >
            {opt.label}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {items.map((item) => (
          <article key={item.id} className="rounded-2xl border border-[#DCE6F2] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-[220px] flex-1 items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#205EB5]">
                  <Pill className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <input
                  aria-label="Medicine name"
                  value={item.nameAndDosage}
                  onChange={(e) => patchItem(item.id, { nameAndDosage: e.target.value })}
                  placeholder="Medicine name & dose"
                  className="h-10 w-full rounded-xl border border-[#DAE3EE] px-3 text-sm font-bold text-[#132238] focus:border-[#205EB5] focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2.5">
                <span className="text-xs font-semibold text-[#132238]">Reminder call</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={item.callEnabled}
                  aria-label={`Reminder call for ${item.nameAndDosage || 'medicine'}`}
                  onClick={() => patchItem(item.id, { callEnabled: !item.callEnabled })}
                  className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                    item.callEnabled ? 'bg-[#205EB5]' : 'bg-[#CBD6E2]'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                      item.callEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${item.nameAndDosage || 'medicine'}`}
                  onClick={() => onChangeItems(items.filter((x) => x.id !== item.id))}
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-[#66788C] hover:bg-[#FEECEF] hover:text-[#B42318]"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {(['before-food', 'after-food', 'with-water'] as MealInstruction[]).map((meal) => (
                <button
                  key={meal}
                  type="button"
                  onClick={() => patchItem(item.id, { mealInstruction: meal })}
                  className={`min-h-8 cursor-pointer rounded-full border px-3 text-xs font-semibold transition-colors ${
                    item.mealInstruction === meal
                      ? 'border-[#205EB5] bg-[#EAF3FF] text-[#1355A8]'
                      : 'border-[#DAE3EE] bg-white text-[#43566C] hover:bg-[#F3F6FA]'
                  }`}
                >
                  {MEAL_INSTRUCTION_LABELS[meal]}
                </button>
              ))}
            </div>

            {/* Duration selector: 7 days, 1 month, Custom dates, or Lifetime */}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[#52657A]">How long:</span>
              {DURATION_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => applyDurationToItem(item.id, opt.value)}
                  className={`min-h-8 cursor-pointer rounded-full border px-3 text-xs font-semibold transition-colors ${
                    item.durationType === opt.value
                      ? 'border-[#205EB5] bg-[#205EB5] text-white'
                      : 'border-[#DAE3EE] bg-white text-[#43566C] hover:bg-[#F3F6FA]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
              {item.durationType === 'custom' && (
                <div className="flex flex-wrap items-center gap-2 pt-1 sm:pt-0">
                  <input
                    type="date"
                    aria-label={`Start date for ${item.nameAndDosage || 'medicine'}`}
                    value={item.startDate}
                    onChange={(e) => patchItem(item.id, { startDate: e.target.value })}
                    className="h-9 rounded-lg border border-[#DAE3EE] px-2 text-xs text-[#132238]"
                  />
                  <span className="text-xs text-[#52657A]">to</span>
                  <input
                    type="date"
                    aria-label={`End date for ${item.nameAndDosage || 'medicine'}`}
                    value={item.endDate ?? item.startDate}
                    onChange={(e) => patchItem(item.id, { endDate: e.target.value })}
                    className="h-9 rounded-lg border border-[#DAE3EE] px-2 text-xs text-[#132238]"
                  />
                </div>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-[#EEF2F6] pt-3">
              <select
                aria-label={`How often for ${item.nameAndDosage || 'medicine'}`}
                value={item.frequency}
                onChange={(e) => {
                  const nextFreq = e.target.value as FrequencyCode
                  patchItem(item.id, {
                    frequency: nextFreq,
                    doseTimes: defaultTimesForFrequency(nextFreq),
                  })
                }}
                className="h-10 rounded-xl border border-[#DAE3EE] bg-white px-3 py-1.5 text-xs font-semibold text-[#132238] focus:border-[#205EB5] focus:outline-none"
              >
                {SIMPLE_FREQUENCY_OPTIONS.map((f) => (
                  <option key={f.code} value={f.code}>
                    {f.label}
                  </option>
                ))}
              </select>

              <select
                aria-label={`Call language for ${item.nameAndDosage || 'medicine'}`}
                value={item.language}
                onChange={(e) => patchItem(item.id, { language: e.target.value as ReminderLanguage })}
                className="h-10 rounded-xl border border-[#DAE3EE] bg-white px-3 py-1.5 text-xs font-semibold text-[#132238] focus:border-[#205EB5] focus:outline-none"
              >
                <option value="hi">Hindi</option>
                <option value="gu">Gujarati</option>
                <option value="en">English</option>
              </select>

              <div className="flex flex-wrap items-center gap-2">
                {item.doseTimes.map((time, idx) => (
                  <label
                    key={`${item.id}-${idx}`}
                    className={`inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-bold ${
                      item.callEnabled
                        ? 'border-[#C9DCF5] bg-[#F5F9FF] text-[#1355A8]'
                        : 'border-[#DAE3EE] bg-[#F4F7FB] text-[#66788C]'
                    }`}
                  >
                    <PhoneCall className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <input
                      type="time"
                      aria-label={`Call time ${idx + 1} for ${item.nameAndDosage || 'medicine'}`}
                      value={time}
                      onChange={(e) => updateDoseTime(item.id, idx, e.target.value)}
                      className="cursor-pointer bg-transparent text-xs font-bold focus:outline-none"
                    />
                  </label>
                ))}
              </div>
            </div>
          </article>
        ))}
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3 border-t border-[#EEF2F6] pt-4">
        <div className="flex flex-wrap items-end gap-2.5">
          <div>
            <label htmlFor="ocr-phone" className="block text-xs font-semibold text-[#52657A]">
              Phone number for calls
            </label>
            <input
              id="ocr-phone"
              type="tel"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              className="mt-1 h-10 w-48 rounded-xl border border-[#DAE3EE] px-3 text-sm text-[#132238] focus:border-[#205EB5] focus:outline-none"
            />
          </div>
          <Button variant="secondary" onClick={addEmptyMedicine}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add medicine
          </Button>
        </div>

        <Button
          variant="primary"
          className="min-h-11 px-5 text-sm font-bold"
          disabled={saving}
          onClick={() => void handleSave()}
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          {saving ? 'Saving…' : 'Save to schedule'}
        </Button>
      </div>

      {error && (
        <p role="alert" className="text-sm font-medium text-[#B42318]">
          {error}
        </p>
      )}
    </section>
  )
}
