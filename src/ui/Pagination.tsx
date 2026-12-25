import { useState, type RefObject } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from './primitives'

export const DEFAULT_PAGE_SIZE = 10

export interface PaginationProps {
  totalItems: number
  currentPage: number
  pageSize?: number
  itemLabel?: string // e.g. 'reports', 'items', 'readings', 'events'
  ariaLabel?: string
  onPageChange: (page: number) => void
}

/**
 * Shared pagination bar.
 * Strictly hidden whenever totalItems <= pageSize (10 by default).
 */
export function Pagination({
  totalItems,
  currentPage,
  pageSize = DEFAULT_PAGE_SIZE,
  itemLabel = 'items',
  ariaLabel = 'Pagination',
  onPageChange,
}: PaginationProps) {
  if (totalItems <= pageSize) return null

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  const safePage = Math.min(Math.max(1, currentPage), totalPages)
  const startIndex = (safePage - 1) * pageSize
  const endIndex = Math.min(startIndex + pageSize, totalItems)

  // Compact page list with ellipses when there are more than 7 pages
  const pageTokens: Array<number | 'ellipsis-left' | 'ellipsis-right'> = []
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i += 1) pageTokens.push(i)
  } else {
    pageTokens.push(1)
    if (safePage > 3) pageTokens.push('ellipsis-left')
    const start = Math.max(2, safePage - 1)
    const end = Math.min(totalPages - 1, safePage + 1)
    for (let i = start; i <= end; i += 1) pageTokens.push(i)
    if (safePage < totalPages - 2) pageTokens.push('ellipsis-right')
    pageTokens.push(totalPages)
  }

  return (
    <nav
      aria-label={ariaLabel}
      className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#eaf0f4] pt-4"
    >
      <p className="text-sm text-[#58697e]">
        Showing <strong className="text-[#17283e]">{startIndex + 1}–{endIndex}</strong> of{' '}
        <strong className="text-[#17283e]">{totalItems}</strong> {itemLabel}
      </p>
      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          variant="secondary"
          size="sm"
          disabled={safePage === 1}
          onClick={() => onPageChange(safePage - 1)}
          className="min-h-10 px-3"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          Previous
        </Button>
        {pageTokens.map((token) =>
          typeof token === 'number' ? (
            <button
              key={token}
              type="button"
              aria-current={safePage === token ? 'page' : undefined}
              onClick={() => onPageChange(token)}
              className={`min-h-10 min-w-10 cursor-pointer rounded-xl px-3 text-sm font-semibold ${
                safePage === token
                  ? 'bg-[#205eb5] text-white hover:bg-[#194d98]'
                  : 'border border-[#e0e7ed] bg-white text-[#17283e] hover:bg-[#eaf3ff]'
              }`}
            >
              {token}
            </button>
          ) : (
            <span
              key={token}
              aria-hidden="true"
              className="px-1 text-sm font-medium text-[#58697e]"
            >
              …
            </span>
          ),
        )}
        <Button
          variant="secondary"
          size="sm"
          disabled={safePage === totalPages}
          onClick={() => onPageChange(safePage + 1)}
          className="min-h-10 px-3"
        >
          Next
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </nav>
  )
}

/**
 * React 19 safe pagination state that resets automatically to page 1
 * whenever scopeKey changes (no useEffect setState cascading renders).
 */
// eslint-disable-next-line react-refresh/only-export-components
export function usePagedList<T>(
  items: readonly T[],
  scopeKey: string,
  pageSize = DEFAULT_PAGE_SIZE,
  scrollTargetRef?: RefObject<HTMLElement | null>,
) {
  const [state, setState] = useState({ scopeKey, page: 1 })
  const rawPage = state.scopeKey === scopeKey ? state.page : 1
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize))
  const currentPage = Math.min(Math.max(1, rawPage), totalPages)
  const showPagination = items.length > pageSize
  const startIndex = showPagination ? (currentPage - 1) * pageSize : 0
  const pageItems = showPagination ? items.slice(startIndex, startIndex + pageSize) : [...items]

  const setPage = (nextPage: number) => {
    const clamped = Math.min(Math.max(1, nextPage), totalPages)
    setState({ scopeKey, page: clamped })
    scrollTargetRef?.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }

  return {
    pageItems,
    currentPage,
    totalItems: items.length,
    pageSize,
    showPagination,
    setPage,
  }
}
