// @vitest-environment jsdom
import { describe, expect, test } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { ClockProvider } from '../../app/ClockContext'
import { SessionProvider } from '../../app/SessionContext'
import { AppRoutes } from '../../app/App'
import { ATLAS_WIDTH, getShapesForView } from './bodyGeometry'

function renderApp(initialMode: 'sample' | 'empty' = 'sample', initialEntries = ['/']) {
  return render(
    <ClockProvider>
      <SessionProvider initialMode={initialMode}>
        <MemoryRouter initialEntries={initialEntries}>
          <AppRoutes />
        </MemoryRouter>
      </SessionProvider>
    </ClockProvider>,
  )
}

describe('hybrid atlas body map orientation, back-pain separation, and folders', () => {
  test('anatomical patient-left stays on viewer-right in Front and viewer-left in Back', () => {
    const midX = ATLAS_WIDTH / 2
    const frontLk = getShapesForView('front').find((s) => s.id === 'lk')!
    const frontRk = getShapesForView('front').find((s) => s.id === 'rk')!
    expect(frontLk.anchorX).toBeGreaterThan(midX)
    expect(frontRk.anchorX).toBeLessThan(midX)

    const backLk = getShapesForView('back').find((s) => s.id === 'lk')!
    const backRk = getShapesForView('back').find((s) => s.id === 'rk')!
    expect(backLk.anchorX).toBeLessThan(midX)
    expect(backRk.anchorX).toBeGreaterThan(midX)
  })

  test('populated Home renders approved logo, Visit Pack tab, Head=3, Chest=3, Abdomen=2, Left knee=2, General=2', () => {
    renderApp('sample', ['/'])

    const nav = screen.getByRole('navigation', { name: 'Primary navigation' })
    expect(within(nav).getByRole('link', { name: 'Home' })).toBeInTheDocument()
    expect(within(nav).getByRole('link', { name: 'Records' })).toBeInTheDocument()
    expect(within(nav).getByRole('link', { name: 'Readings' })).toBeInTheDocument()
    expect(within(nav).getByRole('link', { name: 'Timeline' })).toBeInTheDocument()
    expect(within(nav).getByRole('link', { name: 'Visit Pack' })).toBeInTheDocument()
    expect(within(nav).queryByRole('link', { name: 'Sharing' })).not.toBeInTheDocument()

    const logoImg = document.querySelector('img[src="/brand/medivault-logo.webp"]')
    expect(logoImg).not.toBeNull()
    expect(logoImg?.getAttribute('alt')).toBe('')

    expect(screen.getByRole('button', { name: 'Head, 3 records' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Chest, 3 records' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Abdomen, 2 records' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Left knee, 2 records' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'General, 2 records' })).toBeInTheDocument()
  })

  test('Back view separates Upper back and Lower back, hides Abdomen/Chest, and allows uploading to Upper back', async () => {
    const user = userEvent.setup()
    renderApp('sample', ['/'])

    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByRole('button', { name: 'Lower back, 1 record' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Upper back, no records' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Left knee, 2 records' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Chest, 3 records' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Abdomen, 2 records' })).not.toBeInTheDocument()

    // Upload a sample report directly into Upper back -> lights up separately from Lower back
    await user.click(screen.getByRole('button', { name: 'Upper back, no records' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: /Use example report/i }))
    await user.click(within(dialog).getByRole('button', { name: 'Save report' }))
    expect(await screen.findByRole('button', { name: 'Upper back, 1 record' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lower back, 1 record' })).toBeInTheDocument()
  })

  test('Records page highlights active folders (including Lower back) and collapses empty body parts (including Upper back)', async () => {
    const user = userEvent.setup()
    renderApp('sample', ['/records'])

    const active = screen.getByRole('region', { name: 'Active folders' })
    expect(within(active).getByRole('link', { name: /Head/i })).toBeInTheDocument()
    expect(within(active).getByRole('link', { name: /Chest/i })).toBeInTheDocument()
    expect(within(active).getByRole('link', { name: /Abdomen/i })).toBeInTheDocument()
    expect(within(active).getByRole('link', { name: /Lower back/i })).toBeInTheDocument()
    expect(within(active).getByRole('link', { name: /Left knee/i })).toBeInTheDocument()
    expect(within(active).getByRole('link', { name: /General/i })).toBeInTheDocument()
    expect(within(active).queryByText('Upper back')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Add a report to another body part/i }))
    expect(screen.getByRole('button', { name: /Upper back/i })).toBeInTheDocument()
  })

  test('Records page paginates at 5 per page and hides pagination when 5 or fewer reports exist', async () => {
    const user = userEvent.setup()
    renderApp('sample', ['/records'])

    // 13 total reports -> pagination shown (5 on page 1, 5 on page 2, 3 on page 3)
    const pagination = screen.getByRole('navigation', { name: 'Reports pagination' })
    expect(pagination).toHaveTextContent('Showing 1–5 of 13 reports')
    const listSection = screen.getByRole('region', { name: 'Documents list' })
    expect(within(listSection).getAllByRole('link')).toHaveLength(5)

    await user.click(within(pagination).getByRole('button', { name: '3' }))
    expect(pagination).toHaveTextContent('Showing 11–13 of 13 reports')
    expect(within(listSection).getAllByRole('link')).toHaveLength(3)

    // Opening Chest (3 reports <= 5) hides pagination completely
    await user.click(within(pagination).getByRole('button', { name: '1' }))
    const active = screen.getByRole('region', { name: 'Active folders' })
    await user.click(within(active).getByRole('link', { name: /Chest/i }))
    expect(screen.queryByRole('navigation', { name: 'Reports pagination' })).not.toBeInTheDocument()
  })

  test('large text toggle sets data-text-size on document root', async () => {
    const user = userEvent.setup()
    renderApp('sample', ['/'])

    await user.click(screen.getByRole('button', { name: /A\+/i }))
    expect(document.documentElement.dataset.textSize).toBe('large')
    await user.click(screen.getByRole('button', { name: /A−/i }))
    expect(document.documentElement.dataset.textSize).toBe('normal')
  })
})
