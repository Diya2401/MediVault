import { createContext, useContext } from 'react'
import type {
  DoseCallStatus,
  DraftDetectedMedicine,
  DurationType,
  ReminderCallLog,
  ScheduledDose,
  VoiceReminder,
} from '../../domain/reminders'

export type NewReminderInput = Omit<VoiceReminder, 'id' | 'status' | 'createdAt'>

export interface DoseUpdatePatch {
  nameAndDosage?: string
  mealInstruction?: ScheduledDose['mealInstruction']
  frequency?: ScheduledDose['frequency']
  timeOfDay?: string
  callEnabled?: boolean
  language?: ScheduledDose['language']
  durationType?: DurationType
  startDate?: string
  endDate?: string
}

export interface RemindersContextValue {
  reminders: VoiceReminder[]
  doses: ScheduledDose[]
  callLogs: ReminderCallLog[]
  cloudConnected: boolean
  addReminder: (input: NewReminderInput) => Promise<void>
  toggleReminder: (id: string) => Promise<void>
  removeReminder: (id: string) => Promise<void>
  saveDetectedMedicines: (items: DraftDetectedMedicine[], phoneNumber: string) => Promise<number>
  updateDose: (id: string, patch: DoseUpdatePatch) => void
  removeDose: (id: string) => void
  setDoseDayStatus: (id: string, dayKey: string, status: DoseCallStatus, summaryNote?: string) => void
  snoozeDose: (id: string, dayKey: string, minutes: number) => string | null
  logTestCall: (dose: ScheduledDose, outcome: 'acknowledged' | 'snoozed', dayKey: string, minutes?: number) => void
}

export const RemindersContext = createContext<RemindersContextValue | null>(null)

export function useReminders(): RemindersContextValue {
  const ctx = useContext(RemindersContext)
  if (!ctx) throw new Error('useReminders must be used within RemindersProvider')
  return ctx
}
