import { useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import {
  addMinutesToTime,
  computeEndDate,
  slotFromTime,
  type DoseCallStatus,
  type DraftDetectedMedicine,
  type ReminderCallLog,
  type ScheduledDose,
  type VoiceReminder,
} from '../../domain/reminders'
import { INITIAL_FAMILY_PROFILES } from '../../domain/profiles'
import {
  makeRemindersForProfile,
  type ProfileReminderState,
} from '../../data/familyFixtures'
import { isAwsApiEnabled } from '../../api/config'
import { mediVaultApi } from '../../api/client'
import { useClock } from '../../app/ClockContext'
import { ProfileContext } from '../../app/profileStore'
import { RemindersContext, type DoseUpdatePatch, type NewReminderInput } from './remindersStore'

const EMPTY_REMINDER_STATE: ProfileReminderState = { doses: [], reminders: [], callLogs: [] }

export function RemindersProvider({ children }: { children: ReactNode }) {
  const { nowMs } = useClock()
  const profileCtx = useContext(ProfileContext)
  const activeProfile = profileCtx?.activeProfile ?? INITIAL_FAMILY_PROFILES[0]
  const activeProfileId = activeProfile.id
  const cloudConnected = isAwsApiEnabled()

  const [byProfile, setByProfile] = useState<Record<string, ProfileReminderState>>(() => ({
    aarav: makeRemindersForProfile('aarav'),
    meera: makeRemindersForProfile('meera'),
    kantilal: makeRemindersForProfile('kantilal'),
  }))

  const current = byProfile[activeProfileId] ?? EMPTY_REMINDER_STATE

  const updateCurrent = useCallback(
    (updater: (state: ProfileReminderState) => ProfileReminderState) => {
      setByProfile((prev) => ({
        ...prev,
        [activeProfileId]: updater(prev[activeProfileId] ?? EMPTY_REMINDER_STATE),
      }))
    },
    [activeProfileId],
  )

  const addReminder = useCallback(
    async (input: NewReminderInput) => {
      if (cloudConnected) {
        const res = await mediVaultApi.createReminder(input)
        updateCurrent((st) => ({ ...st, reminders: [res.reminder, ...st.reminders] }))
        return
      }
      const created: VoiceReminder = {
        ...input,
        id: `rem-${Math.random().toString(36).slice(2, 8)}`,
        status: 'active',
        createdAt: new Date(nowMs).toISOString(),
      }
      updateCurrent((st) => ({ ...st, reminders: [created, ...st.reminders] }))
    },
    [cloudConnected, nowMs, updateCurrent],
  )

  const toggleReminder = useCallback(
    async (id: string) => {
      const target = current.reminders.find((r) => r.id === id)
      if (!target) return
      const nextStatus: 'active' | 'paused' = target.status === 'active' ? 'paused' : 'active'
      if (cloudConnected) {
        await mediVaultApi.updateReminderStatus(id, nextStatus)
      }
      updateCurrent((st) => ({
        ...st,
        reminders: st.reminders.map((r) => (r.id === id ? { ...r, status: nextStatus } : r)),
      }))
    },
    [cloudConnected, current.reminders, updateCurrent],
  )

  const removeReminder = useCallback(
    async (id: string) => {
      if (cloudConnected) {
        await mediVaultApi.deleteReminder(id)
      }
      updateCurrent((st) => ({
        ...st,
        reminders: st.reminders.filter((r) => r.id !== id),
        callLogs: st.callLogs.filter((c) => c.reminderId !== id),
      }))
    },
    [cloudConnected, updateCurrent],
  )

  const saveDetectedMedicines = useCallback(
    async (items: DraftDetectedMedicine[], phoneNumber: string) => {
      const createdDoses: ScheduledDose[] = []
      for (const item of items) {
        const cleanName = item.nameAndDosage.trim()
        if (!cleanName) continue
        const medId = `med-${Math.random().toString(36).slice(2, 8)}`
        const resolvedEndDate = computeEndDate(item.durationType, item.startDate, item.endDate)
        for (const time of item.doseTimes) {
          createdDoses.push({
            id: `dose-${Math.random().toString(36).slice(2, 9)}`,
            medicineId: medId,
            nameAndDosage: cleanName,
            mealInstruction: item.mealInstruction,
            frequency: item.frequency,
            slot: slotFromTime(time),
            timeOfDay: time,
            callEnabled: item.callEnabled,
            language: item.language,
            phoneNumber,
            durationType: item.durationType,
            startDate: item.startDate,
            endDate: resolvedEndDate,
            dayStatuses: {},
            dayTimeOverrides: {},
          })
          if (cloudConnected && item.callEnabled) {
            await mediVaultApi.createReminder({
              title: cleanName,
              spokenNote: `Reminder to take ${cleanName} (${item.mealInstruction.replace('-', ' ')}).`,
              reminderType: 'medicine',
              patientName: activeProfile.name,
              caregiverName: 'Aarav Patel',
              phoneNumber,
              language: item.language,
              scheduleType: 'daily',
              timeOfDay: time,
              weekdays: [],
              durationType: item.durationType,
              startDate: item.startDate,
              endDate: resolvedEndDate,
              maxRetries: 1,
              retryDelayMinutes: 10,
            })
          }
        }
      }
      updateCurrent((st) => ({ ...st, doses: [...st.doses, ...createdDoses] }))
      return createdDoses.length
    },
    [activeProfile.name, cloudConnected, updateCurrent],
  )

  const updateDose = useCallback(
    (id: string, patch: DoseUpdatePatch) => {
      updateCurrent((st) => ({
        ...st,
        doses: st.doses.map((d) => {
          if (d.id !== id) return d
          const nextTime = patch.timeOfDay ?? d.timeOfDay
          const nextDuration = patch.durationType ?? d.durationType
          const nextStart = patch.startDate ?? d.startDate
          const nextEnd = computeEndDate(
            nextDuration,
            nextStart,
            patch.endDate !== undefined ? patch.endDate : d.endDate,
          )
          return {
            ...d,
            ...patch,
            timeOfDay: nextTime,
            slot: slotFromTime(nextTime),
            durationType: nextDuration,
            startDate: nextStart,
            endDate: nextEnd,
          }
        }),
      }))
    },
    [updateCurrent],
  )

  const removeDose = useCallback(
    (id: string) => {
      updateCurrent((st) => ({ ...st, doses: st.doses.filter((d) => d.id !== id) }))
    },
    [updateCurrent],
  )

  const setDoseDayStatus = useCallback(
    (id: string, dayKey: string, status: DoseCallStatus, summaryNote?: string) => {
      updateCurrent((st) => {
        const target = st.doses.find((d) => d.id === id)
        const nextDoses = st.doses.map((d) =>
          d.id === id ? { ...d, dayStatuses: { ...d.dayStatuses, [dayKey]: status } } : d,
        )
        let nextLogs = st.callLogs
        if (summaryNote && target) {
          const entry: ReminderCallLog = {
            id: `rcl-${Math.random().toString(36).slice(2, 8)}`,
            reminderId: id,
            reminderTitle: target.nameAndDosage,
            calledAt: new Date(nowMs).toISOString(),
            attempt: 1,
            language: target.language,
            outcome: status === 'completed' ? 'acknowledged' : status === 'missed' ? 'missed' : 'snoozed',
            summary: summaryNote,
          }
          nextLogs = [entry, ...st.callLogs]
        }
        return { ...st, doses: nextDoses, callLogs: nextLogs }
      })
    },
    [nowMs, updateCurrent],
  )

  const snoozeDose = useCallback(
    (id: string, dayKey: string, minutes: number) => {
      const target = current.doses.find((d) => d.id === id)
      if (!target) return null
      const nextTime = addMinutesToTime(target.dayTimeOverrides[dayKey] ?? target.timeOfDay, minutes)
      updateCurrent((st) => {
        const entry: ReminderCallLog = {
          id: `rcl-${Math.random().toString(36).slice(2, 8)}`,
          reminderId: id,
          reminderTitle: target.nameAndDosage,
          calledAt: new Date(nowMs).toISOString(),
          attempt: 1,
          language: target.language,
          outcome: 'snoozed',
          summary: `Snoozed call by ${minutes} minutes.`,
        }
        return {
          ...st,
          doses: st.doses.map((d) =>
            d.id === id
              ? {
                  ...d,
                  dayTimeOverrides: { ...d.dayTimeOverrides, [dayKey]: nextTime },
                  dayStatuses: { ...d.dayStatuses, [dayKey]: 'scheduled' },
                }
              : d,
          ),
          callLogs: [entry, ...st.callLogs],
        }
      })
      return nextTime
    },
    [current.doses, nowMs, updateCurrent],
  )

  const logTestCall = useCallback(
    (dose: ScheduledDose, outcome: 'acknowledged' | 'snoozed', dayKey: string, minutes = 15) => {
      if (outcome === 'snoozed') {
        snoozeDose(dose.id, dayKey, minutes)
        return
      }
      setDoseDayStatus(dose.id, dayKey, 'completed', 'Confirmed during test voice call.')
    },
    [setDoseDayStatus, snoozeDose],
  )

  const value = useMemo(
    () => ({
      reminders: current.reminders,
      doses: current.doses,
      callLogs: current.callLogs,
      cloudConnected,
      addReminder,
      toggleReminder,
      removeReminder,
      saveDetectedMedicines,
      updateDose,
      removeDose,
      setDoseDayStatus,
      snoozeDose,
      logTestCall,
    }),
    [
      current.reminders,
      current.doses,
      current.callLogs,
      cloudConnected,
      addReminder,
      toggleReminder,
      removeReminder,
      saveDetectedMedicines,
      updateDose,
      removeDose,
      setDoseDayStatus,
      snoozeDose,
      logTestCall,
    ],
  )

  return <RemindersContext.Provider value={value}>{children}</RemindersContext.Provider>
}
