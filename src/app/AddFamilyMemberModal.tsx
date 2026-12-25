import { useState, type FormEvent } from 'react'
import { Button as AmplifyButton, SelectField, TextField } from '@aws-amplify/ui-react'
import { RELATION_OPTIONS, type FamilyRelation } from '../domain/profiles'
import { normalizeIndianPhone, type ReminderLanguage } from '../domain/reminders'
import { useProfiles } from './profileStore'
import { Modal } from '../ui/primitives'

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
        <TextField
          label="Full name"
          placeholder="e.g. Savita Patel"
          value={name}
          onChange={(e) => setName(e.target.value)}
          isRequired
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <SelectField
            label="Relationship"
            value={relation}
            onChange={(e) => setRelation(e.target.value as FamilyRelation)}
          >
            {RELATION_OPTIONS.map((rel) => (
              <option key={rel} value={rel}>
                {rel}
              </option>
            ))}
          </SelectField>
          <TextField
            label="Age (optional)"
            type="number"
            placeholder="e.g. 70"
            value={age}
            onChange={(e) => setAge(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextField
            label="Phone number (+91)"
            type="tel"
            placeholder="+919825012348"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            isRequired
          />
          <SelectField
            label="Preferred call language"
            value={language}
            onChange={(e) => setLanguage(e.target.value as ReminderLanguage)}
          >
            <option value="gu">Gujarati</option>
            <option value="hi">Hindi</option>
            <option value="en">English</option>
          </SelectField>
        </div>

        {error && <p role="alert" className="text-sm font-medium text-[#B42318]">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <AmplifyButton type="button" variation="link" onClick={onClose}>
            Cancel
          </AmplifyButton>
          <AmplifyButton type="submit" variation="primary">
            Add &amp; switch
          </AmplifyButton>
        </div>
      </form>
    </Modal>
  )
}
