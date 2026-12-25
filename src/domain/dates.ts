import type { Day, Instant } from './models'

export type TimeWindow = '7d' | '30d' | 'all'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function isValidDay(day: string): day is Day {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false
  const [y, m, d] = day.split('-').map(Number)
  if (m < 1 || m > 12 || d < 1 || d > 31) return false
  const dt = new Date(Date.UTC(y, m - 1, d))
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  )
}

export function toLocalDayFromDate(dt: Date): Day {
  return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`
}

export function toLocalDay(instantOrMs: Instant | number): Day {
  const dt = typeof instantOrMs === 'number' ? new Date(instantOrMs) : new Date(Date.parse(instantOrMs))
  return toLocalDayFromDate(dt)
}

export function formatDayDisplay(day: Day): string {
  if (!isValidDay(day)) return day
  const [y, m, d] = day.split('-').map(Number)
  return `${d} ${MONTHS[m - 1]} ${y}`
}

export function formatInstantLocal(instant: Instant): string {
  const ms = Date.parse(instant)
  if (!Number.isFinite(ms)) return instant
  const dt = new Date(ms)
  const hours24 = dt.getHours()
  const period = hours24 >= 12 ? 'PM' : 'AM'
  const hours12 = hours24 % 12 || 12
  return `${dt.getDate()} ${MONTHS[dt.getMonth()]} ${dt.getFullYear()}, ${hours12}:${pad2(dt.getMinutes())} ${period}`
}

export function formatInstantShortDate(instant: Instant): string {
  const ms = Date.parse(instant)
  if (!Number.isFinite(ms)) return instant
  const dt = new Date(ms)
  return `${dt.getDate()} ${MONTHS[dt.getMonth()]} ${dt.getFullYear()}`
}

export function formatAxisDate(ms: number): string {
  const dt = new Date(ms)
  return `${dt.getDate()} ${MONTHS[dt.getMonth()]}`
}

export function toLocalDateTimeInput(instantOrMs: Instant | number): string {
  const ms = typeof instantOrMs === 'number' ? instantOrMs : Date.parse(instantOrMs)
  if (!Number.isFinite(ms)) return ''
  const dt = new Date(ms)
  return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}T${pad2(dt.getHours())}:${pad2(dt.getMinutes())}`
}

export function localDateTimeInputToInstant(value: string): Instant | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value.trim())
  if (!match) return null
  const [, ys, ms, ds, hs, mins, secs] = match
  const y = Number(ys)
  const m = Number(ms)
  const d = Number(ds)
  const h = Number(hs)
  const min = Number(mins)
  const sec = secs ? Number(secs) : 0
  if (h > 23 || min > 59 || sec > 59) return null
  if (!isValidDay(`${ys}-${ms}-${ds}`)) return null
  const dt = new Date(y, m - 1, d, h, min, sec, 0)
  if (
    dt.getFullYear() !== y ||
    dt.getMonth() !== m - 1 ||
    dt.getDate() !== d ||
    dt.getHours() !== h ||
    dt.getMinutes() !== min
  ) {
    return null
  }
  return dt.toISOString().replace(/\.\d{3}Z$/, 'Z')
}

export function dayToOrdinal(day: Day): number {
  const [y, m, d] = day.split('-').map(Number)
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000)
}

export function isInstantInLocalWindow(instant: Instant, window: TimeWindow, nowMs: number): boolean {
  if (window === 'all') return true
  const entryMs = Date.parse(instant)
  if (!Number.isFinite(entryMs)) return false
  const entryDay = toLocalDay(entryMs)
  const todayDay = toLocalDay(nowMs)
  const diffDays = dayToOrdinal(todayDay) - dayToOrdinal(entryDay)
  if (diffDays < 0) return false
  const limit = window === '7d' ? 6 : 29 // today + 6 or 29 preceding local calendar dates
  return diffDays <= limit
}

export function formatDurationLabel(hours: number): string {
  if (hours === 2) return '2 hours'
  if (hours === 24) return '1 day (24 hours)'
  if (hours === 168) return '7 days (168 hours)'
  return `${hours} hours`
}
