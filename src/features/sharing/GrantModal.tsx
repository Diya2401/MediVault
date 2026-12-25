import { useState } from 'react'
import type { GrantDurationHours, RecipientRole, VisitPack } from '../../domain/models'
import { formatDurationLabel } from '../../domain/dates'
import { METRIC_META, formatReadingDisplay } from '../../domain/selectors'
import { UI_COPY } from '../../data/fixtures'
import { useSession } from '../../app/SessionContext'
import { Badge, Button, FormField, INPUT_CLASS, Modal } from '../../ui/primitives'

export interface GrantModalProps {
  pack: VisitPack | null
  open: boolean
  onClose: () => void
  onCreated: (grantId: string) => void
}

const DURATIONS: GrantDurationHours[] = [2, 24, 168]

export function GrantModal({ pack, open, onClose, onCreated }: GrantModalProps) {
  const { session, grantAccess, pushToast } = useSession()
  const [recipient, setRecipient] = useState('Priya Patel (daughter)')
  const [role, setRole] = useState<RecipientRole>('family')
  const [durationHours, setDurationHours] = useState<GrantDurationHours>(2)
  const [error, setError] = useState<string | null>(null)

  if (!pack) return null

  const docs = pack.documentIds
    .map((id) => session.documents.find((d) => d.id === id))
    .filter((d): d is NonNullable<typeof d> => Boolean(d))
  const readings = pack.readingIds
    .map((id) => session.readings.find((r) => r.id === id))
    .filter((r): r is NonNullable<typeof r> => Boolean(r))

  const handleConfirm = () => {
    const res = grantAccess(pack.id, recipient, role, durationHours)
    if (!res.ok) {
      setError(Object.values(res.errors)[0] ?? 'Could not add access. Please check the details.')
      return
    }
    setError(null)
    pushToast({
      message: `Access added for ${res.data.recipient} (${formatDurationLabel(durationHours)}).`,
      tone: 'success',
    })
    onClose()
    onCreated(res.data.id)
  }

  return (
    <Modal
      open={open}
      title="Let family or doctor view"
      description="Pick who can preview this visit pack and for how long."
      onClose={onClose}
      maxWidth="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleConfirm}>
            Allow preview
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="rounded-xl border border-[#C9DCF5] bg-[#EAF3FF] px-3.5 py-2.5 text-xs text-[#1355A8]">
          <strong>{UI_COPY.simulatedSharingNotice}</strong> They only see the items listed below.
          Changes you make later will not widen their view.
        </div>

        <FormField label="Who is viewing?" htmlFor="grant-recipient" required>
          <input
            id="grant-recipient"
            type="text"
            value={recipient}
            onChange={(e) => {
              setRecipient(e.target.value)
              setError(null)
            }}
            placeholder="e.g. Priya Patel or Dr. Rajesh Mehta"
            className={INPUT_CLASS}
          />
        </FormField>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="Relationship" htmlFor="grant-role">
            <select
              id="grant-role"
              value={role}
              onChange={(e) => setRole(e.target.value as RecipientRole)}
              className={INPUT_CLASS}
            >
              <option value="family">Family</option>
              <option value="caregiver">Caregiver</option>
              <option value="doctor">Doctor</option>
            </select>
          </FormField>

          <FormField label="How long can they view?" htmlFor="grant-duration">
            <select
              id="grant-duration"
              value={durationHours}
              onChange={(e) => setDurationHours(Number(e.target.value) as GrantDurationHours)}
              className={INPUT_CLASS}
            >
              {DURATIONS.map((h) => (
                <option key={h} value={h}>
                  {formatDurationLabel(h)}
                </option>
              ))}
            </select>
          </FormField>
        </div>

        <div className="rounded-xl border border-[#DBE4EE] bg-[#F8FAFD] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#15263F]">What they will see</p>
            <Badge tone="neutral">
              {docs.length} {docs.length === 1 ? 'doc' : 'docs'} · {readings.length}{' '}
              {readings.length === 1 ? 'reading' : 'readings'}
            </Badge>
          </div>
          {docs.length > 0 && (
            <ul className="mt-2 space-y-1 text-xs text-[#15263F]">
              {docs.map((d) => (
                <li key={d.id}>• {d.title} ({d.documentDate})</li>
              ))}
            </ul>
          )}
          {readings.length > 0 && (
            <ul className="mt-2 space-y-1 text-xs text-[#15263F]">
              {readings.map((r) => (
                <li key={r.id}>
                  • {METRIC_META[r.metric].label}: {formatReadingDisplay(r)}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2.5 text-[11px] text-[#52657A]">
            {UI_COPY.privateNotesHint}
          </p>
        </div>

        {error && (
          <p role="alert" className="text-xs font-medium text-[#9A2237]">
            {error}
          </p>
        )}
      </div>
    </Modal>
  )
}
