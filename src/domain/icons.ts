import {
  Bone,
  Brain,
  Ear,
  Eye,
  FileText,
  FlaskConical,
  HeartPulse,
  Pill,
  Scan,
  Stethoscope,
  type LucideIcon,
} from 'lucide-react'
import type { DocumentRecord } from './models'

/**
 * Picks a meaningful medical icon per report so older users can recognise
 * ECG, brain scan, ultrasound, knee/back X-ray, and blood tests at a glance.
 */
export function getDocumentIcon(doc: Pick<DocumentRecord, 'title' | 'categoryName' | 'type' | 'regionIds'>): LucideIcon {
  const text = `${doc.title} ${doc.categoryName}`.toLowerCase()

  if (text.includes('ecg') || text.includes('cardio') || text.includes('heart') || text.includes('echo')) {
    return HeartPulse
  }
  if (text.includes('brain') || text.includes('migraine') || text.includes('neuro')) {
    return Brain
  }
  if (text.includes('eye') || text.includes('vision')) {
    return Eye
  }
  if (text.includes('ent') || text.includes('ear') || text.includes('sinus')) {
    return Ear
  }
  if (
    text.includes('blood') ||
    text.includes('cbc') ||
    text.includes('hba1c') ||
    text.includes('sugar') ||
    text.includes('liver') ||
    text.includes('thyroid') ||
    text.includes('lab')
  ) {
    return FlaskConical
  }
  if (text.includes('ultrasound') || text.includes('sonography') || doc.regionIds.includes('abdomen')) {
    return Scan
  }
  if (
    text.includes('knee') ||
    text.includes('back') ||
    text.includes('spine') ||
    text.includes('physio') ||
    text.includes('ortho') ||
    text.includes('hip') ||
    text.includes('bone')
  ) {
    return Bone
  }
  if (doc.type === 'prescription') return Pill
  if (doc.type === 'visit') return Stethoscope
  if (doc.type === 'scan') return Scan
  return FileText
}
