import { createContext, useContext } from 'react'
import type { FamilyProfile, FamilyRelation } from '../domain/profiles'
import type { ReminderLanguage } from '../domain/reminders'

export interface NewFamilyProfileInput {
  name: string
  relation: FamilyRelation
  phoneNumber: string
  preferredLanguage: ReminderLanguage
  age?: number
}

export interface ProfileContextValue {
  profiles: FamilyProfile[]
  activeProfileId: string
  activeProfile: FamilyProfile
  switchProfile: (profileId: string) => void
  addProfile: (input: NewFamilyProfileInput) => FamilyProfile
}

export const ProfileContext = createContext<ProfileContextValue | null>(null)

export function useProfiles(): ProfileContextValue {
  const ctx = useContext(ProfileContext)
  if (!ctx) throw new Error('useProfiles must be used within ProfileProvider')
  return ctx
}
