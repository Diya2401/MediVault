import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { testNow } from '../data/fixtures'

export interface ClockContextValue {
  nowMs: number
  nowIso: string
  isShifted: boolean
  advanceMs: (deltaMs: number) => void
  advanceHours: (hours: number) => void
  resetClock: () => void
  setNowMs: (ms: number) => void
}

const ClockContext = createContext<ClockContextValue | null>(null)

export interface ClockProviderProps {
  initialIso?: string
  children: ReactNode
}

export function ClockProvider({ initialIso = testNow, children }: ClockProviderProps) {
  const baseMs = useMemo(() => Date.parse(initialIso), [initialIso])
  const [nowMs, setNowMsState] = useState<number>(baseMs)

  const advanceMs = useCallback((deltaMs: number) => {
    setNowMsState((prev) => prev + deltaMs)
  }, [])

  const advanceHours = useCallback((hours: number) => {
    setNowMsState((prev) => prev + hours * 3_600_000)
  }, [])

  const resetClock = useCallback(() => {
    setNowMsState(baseMs)
  }, [baseMs])

  const setNowMs = useCallback((ms: number) => {
    if (Number.isFinite(ms)) setNowMsState(ms)
  }, [])

  const value = useMemo<ClockContextValue>(
    () => ({
      nowMs,
      nowIso: new Date(nowMs).toISOString().replace(/\.\d{3}Z$/, 'Z'),
      isShifted: nowMs !== baseMs,
      advanceMs,
      advanceHours,
      resetClock,
      setNowMs,
    }),
    [nowMs, baseMs, advanceMs, advanceHours, resetClock, setNowMs],
  )

  return <ClockContext.Provider value={value}>{children}</ClockContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useClock(): ClockContextValue {
  const ctx = useContext(ClockContext)
  if (!ctx) {
    throw new Error('useClock must be used inside ClockProvider')
  }
  return ctx
}
