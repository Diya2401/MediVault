import type { ReminderLanguage } from './reminders'

export type FamilyRelation =
  | 'Self'
  | 'Grandmother'
  | 'Grandfather'
  | 'Mother'
  | 'Father'
  | 'Spouse'
  | 'Child'
  | 'Other'

export interface FamilyProfile {
  id: string
  name: string
  initials: string
  relation: FamilyRelation
  phoneNumber: string
  preferredLanguage: ReminderLanguage
  age?: number
}

export const RELATION_OPTIONS: FamilyRelation[] = [
  'Self',
  'Grandmother',
  'Grandfather',
  'Mother',
  'Father',
  'Spouse',
  'Child',
  'Other',
]

export function deriveInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return 'FM'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export const INITIAL_FAMILY_PROFILES: FamilyProfile[] = [
  {
    id: 'aarav',
    name: 'Anjali Patel',
    initials: 'AP',
    relation: 'Self',
    phoneNumber: '+919825012345',
    preferredLanguage: 'hi',
    age: 34,
  },
  {
    id: 'meera',
    name: 'Meera Patel',
    initials: 'MP',
    relation: 'Grandmother',
    phoneNumber: '+919825012346',
    preferredLanguage: 'gu',
    age: 72,
  },
  {
    id: 'kantilal',
    name: 'Kantilal Patel',
    initials: 'KP',
    relation: 'Grandfather',
    phoneNumber: '+919825012347',
    preferredLanguage: 'gu',
    age: 75,
  },
]
