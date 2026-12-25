import { getApiConfig } from './config'
import type { VoiceReminder, ReminderCallLog } from '../domain/reminders'
import type { DocumentRecord, Reading, VisitPack } from '../domain/models'

// In-memory Cognito JWT token holder (never written to browser storage)
let activeAccessToken: string | null = null

export function setAuthToken(token: string | null): void {
  activeAccessToken = token
}

export function getAuthToken(): string | null {
  return activeAccessToken
}

async function requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const cfg = getApiConfig()
  if (cfg.mode !== 'aws' || !cfg.apiUrl) {
    throw new Error('AWS API mode is not configured. Set VITE_API_MODE=aws and VITE_API_URL.')
  }
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init.headers as Record<string, string> | undefined) ?? {}),
  }
  if (activeAccessToken) {
    headers.Authorization = `Bearer ${activeAccessToken}`
  }
  const res = await fetch(`${cfg.apiUrl}${path}`, { ...init, headers })
  if (!res.ok) {
    const msg = await res.text()
    throw new Error(msg || `Request failed (${res.status})`)
  }
  return (await res.json()) as T
}

export interface UploadUrlResponse {
  recordId: string
  s3Key: string
  uploadUrl: string
  expiresInSeconds: number
}

export const mediVaultApi = {
  // Records (Cognito + API Gateway + S3 presigned PUT -> Textract -> Bedrock)
  requestUploadUrl(payload: { filename: string; contentType: string; sizeBytes: number }) {
    return requestJson<UploadUrlResponse>('/api/records/upload-url', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },
  async uploadFileToPresignedUrl(uploadUrl: string, file: File): Promise<void> {
    const res = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': file.type },
      body: file,
    })
    if (!res.ok) throw new Error(`Encrypted upload failed (${res.status})`)
  },
  listRecords() {
    return requestJson<{ records: DocumentRecord[] }>('/api/records')
  },
  verifyRecord(id: string, payload: Partial<DocumentRecord>) {
    return requestJson<{ record: DocumentRecord; revokedGrantIds: string[] }>(
      `/api/records/${encodeURIComponent(id)}/verify`,
      { method: 'PUT', body: JSON.stringify(payload) },
    )
  },

  // Readings
  listReadings() {
    return requestJson<{ readings: Reading[] }>('/api/readings')
  },
  createReading(payload: Omit<Reading, 'id' | 'source' | 'createdAt'>) {
    return requestJson<{ reading: Reading }>('/api/readings', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  // Visit Packs + Bedrock suggestions + time-limited access
  suggestVisitPack(consultationType: string) {
    return requestJson<{ suggestedDocumentIds: string[]; summaryDraft: string }>(
      '/api/visit-packs/suggest',
      { method: 'POST', body: JSON.stringify({ consultationType }) },
    )
  },
  createVisitPack(payload: { name: string; documentIds: string[]; readingIds: string[] }) {
    return requestJson<{ pack: VisitPack }>('/api/visit-packs', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  // Automated voice-call reminders (EventBridge Scheduler + Halloo Converse)
  listReminders() {
    return requestJson<{ reminders: VoiceReminder[]; callLogs: ReminderCallLog[] }>('/api/reminders')
  },
  createReminder(payload: Omit<VoiceReminder, 'id' | 'status' | 'createdAt'>) {
    return requestJson<{ reminder: VoiceReminder }>('/api/reminders', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },
  updateReminderStatus(id: string, status: 'active' | 'paused') {
    return requestJson<{ reminder: VoiceReminder }>(`/api/reminders/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    })
  },
  deleteReminder(id: string) {
    return requestJson<{ deleted: string }>(`/api/reminders/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
  },
}
