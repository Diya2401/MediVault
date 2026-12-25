import { useState, type FormEvent } from 'react'
import { RELATION_OPTIONS, type FamilyRelation } from '../domain/profiles'
import { normalizeIndianPhone, type ReminderLanguage } from '../domain/reminders'
import { useProfiles } from './profileStore'
import { Button, FormField, Modal } from '../ui/primitives'

export function AddFamilyMemberModal({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const { addProfile } = useProfiles()
  const [name, setName] = useState('')
  const [relation, setRelation] = useState<FamilyRelation>('Grandmother')
  const [phone, setPhone] = useState('+91')
  const [language, setLanguage] = useState<ReminderLanguage>('gu')
  const [age, setAge] = useState('')
  const [error, setError] = useState('')

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      setError('Enter the family member name.')
      return
    }
    const normalizedPhone = normalizeIndianPhone(phone)
    if (!normalizedPhone) {
      setError('Enter a valid 10-digit Indian mobile number or +91 number.')
      return
    }
    const parsedAge = age.trim() ? Number(age) : undefined
    if (parsedAge !== undefined && (!Number.isFinite(parsedAge) || parsedAge < 0 || parsedAge > 120)) {
      setError('Enter a valid age between 0 and 120.')
      return
    }
    setError('')
    addProfile({
      name: name.trim(),
      relation,
      phoneNumber: normalizedPhone,
      preferredLanguage: language,
      age: parsedAge,
    })
    onClose()
  }

  return (
    <Modal open={open} title="Add family member" onClose={onClose} maxWidth="md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField label="Full name" htmlFor="fam-name" required>
          <input
            id="fam-name"
            placeholder="e.g. Savita Patel"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-11 w-full rounded-xl border border-[#DAE3EE] px-3 text-sm text-[#132238] focus:border-[#205EB5] focus:outline-none"
          />
        </FormField>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="Relationship" htmlFor="fam-rel">
            <select
              id="fam-rel"
              value={relation}
              onChange={(e) => setRelation(e.target.value as FamilyRelation)}
              className="h-11 w-full rounded-xl border border-[#DAE3EE] bg-white px-3 py-2 text-sm text-[#132238] focus:border-[#205EB5] focus:outline-none"
            >
              {RELATION_OPTIONS.map((rel) => (
                <option key={rel} value={rel}>
                  {rel}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Age (optional)" htmlFor="fam-age">
            <input
              id="fam-age"
              type="number"
              placeholder="e.g. 70"
              value={age}
              onChange={(e) => setAge(e.target.value)}
              className="h-11 w-full rounded-xl border border-[#DAE3EE] px-3 text-sm text-[#132238] focus:border-[#205EB5] focus:outline-none"
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="Phone number (+91)" htmlFor="fam-phone" required>
            <input
              id="fam-phone"
              type="tel"
              placeholder="+919825012348"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="h-11 w-full rounded-xl border border-[#DAE3EE] px-3 text-sm text-[#132238] focus:border-[#205EB5] focus:outline-none"
            />
          </FormField>
          <FormField label="Preferred call language" htmlFor="fam-lang">
            <select
              id="fam-lang"
              value={language}
              onChange={(e) => setLanguage(e.target.value as ReminderLanguage)}
              className="h-11 w-full rounded-xl border border-[#DAE3EE] bg-white px-3 py-2 text-sm text-[#132238] focus:border-[#205EB5] focus:outline-none"
            >
              <option value="gu">Gujarati</option>
              <option value="hi">Hindi</option>
              <option value="en">English</option>
            </select>
          </FormField>
        </div>

        {error && <p role="alert" className="text-sm font-medium text-[#B42318]">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            Add &amp; switch
          </Button>
        </div>
      </form>
    </Modal>
  )
}
