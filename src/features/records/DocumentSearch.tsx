import { useEffect, useMemo, useRef, useState } from 'react'
import { Search, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { getDocumentIcon } from '../../domain/icons'
import { REGION_MAP } from '../../domain/regions'
import { searchDocuments } from '../../domain/selectors'
import { useSession } from '../../app/SessionContext'

export interface DocumentSearchProps {
  placeholder?: string
  enableSlashShortcut?: boolean
  onQueryChange?: (query: string) => void
  value?: string
  inlineOnly?: boolean
}

export function DocumentSearch({
  placeholder = 'Search records',
  enableSlashShortcut = false,
  onQueryChange,
  value,
  inlineOnly = false,
}: DocumentSearchProps) {
  const { session } = useSession()
  const navigate = useNavigate()
  const [internalQuery, setInternalQuery] = useState('')
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const query = value !== undefined ? value : internalQuery
  const setQuery = (next: string) => {
    if (value === undefined) setInternalQuery(next)
    onQueryChange?.(next)
  }

  const results = useMemo(() => {
    if (!query.trim()) return []
    return searchDocuments(session.documents, query)
  }, [session.documents, query])

  useEffect(() => {
    if (!enableSlashShortcut) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement | null
      const tag = target?.tagName?.toLowerCase()
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return
      }
      e.preventDefault()
      inputRef.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [enableSlashShortcut])

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onOutside)
    return () => document.removeEventListener('mousedown', onOutside)
  }, [])

  const showDropdown = !inlineOnly && open && query.trim().length > 0

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative flex items-center">
        <Search
          className="pointer-events-none absolute left-3 h-4 w-4 text-[#7A8DA1]"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="search"
          aria-label="Search documents by title, region, category, date or note"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false)
              inputRef.current?.blur()
            }
          }}
          placeholder={placeholder}
          className="min-h-10 w-full rounded-xl border border-[#DBE4EE] bg-white py-2 pr-10 pl-9 text-sm text-[#15263F] placeholder:text-[#7A8DA1] hover:border-[#BFD4F2]"
        />
        {query ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setQuery('')
              setOpen(false)
              inputRef.current?.focus()
            }}
            className="absolute right-2 flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[#52657A] hover:bg-[#EAF3FF]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : enableSlashShortcut ? (
          <kbd
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 hidden rounded border border-[#DBE4EE] bg-[#F4F7FB] px-1.5 py-0.5 text-[11px] font-medium text-[#52657A] sm:inline-block"
          >
            /
          </kbd>
        ) : null}
      </div>

      {showDropdown && (
        <div
          role="region"
          aria-label="Document search results"
          className="absolute right-0 left-0 z-40 mt-1.5 max-h-80 overflow-y-auto rounded-2xl border border-[#DBE4EE] bg-white p-1.5 shadow-lg"
        >
          {results.length === 0 ? (
            <div className="px-3 py-5 text-center text-sm text-[#52657A]">
              <p>No records match “{query.trim()}”.</p>
              <button
                type="button"
                onClick={() => {
                  setQuery('')
                  setOpen(false)
                }}
                className="mt-2 cursor-pointer text-xs font-semibold text-[#205EB5] hover:underline"
              >
                Clear search
              </button>
            </div>
          ) : (
            <ul className="flex flex-col gap-0.5">
              {results.map((doc) => {
                const primary = REGION_MAP[doc.regionIds[0]] ?? REGION_MAP.general
                const Icon = getDocumentIcon(doc)
                return (
                  <li key={doc.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false)
                        setQuery('')
                        navigate(`/record/${doc.id}`)
                      }}
                      className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-[#EAF3FF]"
                    >
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                        style={{
                          backgroundColor: primary.accentTint,
                          color: primary.accent,
                        }}
                      >
                        <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-[#15263F]">
                          {doc.title}
                        </span>
                        <span className="block truncate text-xs text-[#52657A]">
                          {doc.regionIds.map((r) => REGION_MAP[r].label).join(', ')} ·{' '}
                          {doc.categoryName} · {doc.documentDate}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
