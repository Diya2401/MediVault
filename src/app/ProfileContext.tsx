import { useCallback, useMemo, useState, type ReactNode } from 'react'
import {
  INITIAL_FAMILY_PROFILES,
  deriveInitials,
  type FamilyProfile,
} from '../domain/profiles'
import { ProfileContext, type NewFamilyProfileInput } from './profileStore'

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [profiles, setProfiles] = useState<FamilyProfile[]>(INITIAL_FAMILY_PROFILES)
  const [activeProfileId, setActiveProfileId] = useState<string>(INITIAL_FAMILY_PROFILES[0].id)

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) ?? profiles[0],
    [profiles, activeProfileId],
  )

  const switchProfile = useCallback((profileId: string) => {
    setActiveProfileId(profileId)
  }, [])

  const addProfile = useCallback((input: NewFamilyProfileInput) => {
    const cleanName = input.name.trim()
    const created: FamilyProfile = {
      id: `fam-${Math.random().toString(36).slice(2, 8)}`,
      name: cleanName,
      initials: deriveInitials(cleanName),
      relation: input.relation,
      phoneNumber: input.phoneNumber,
      preferredLanguage: input.preferredLanguage,
      age: input.age,
    }
    setProfiles((prev) => [...prev, created])
    setActiveProfileId(created.id)
    return created
  }, [])

  const value = useMemo(
    () => ({ profiles, activeProfileId, activeProfile, switchProfile, addProfile }),
    [profiles, activeProfileId, activeProfile, switchProfile, addProfile],
  )

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>
}
