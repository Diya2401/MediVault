// @vitest-environment jsdom
import { describe, expect, test } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { ClockProvider } from '../../app/ClockContext'
import { SessionProvider } from '../../app/SessionContext'
import { RemindersProvider } from './RemindersContext'
import { AppRoutes } from '../../app/App'

function renderReminders() {
  return render(
    <ClockProvider>
      <SessionProvider initialMode="sample">
        <RemindersProvider>
          <MemoryRouter initialEntries={['/reminders']}>
            <AppRoutes />
          </MemoryRouter>
        </RemindersProvider>
      </SessionProvider>
    </ClockProvider>,
  )
}

describe('Reminders durations and simplified sections', () => {
  test('hides drag-and-drop until Add prescription is clicked, supports Set all to Lifetime / 1 month, and saves', async () => {
    const user = userEvent.setup()
    renderReminders()

    expect(screen.queryByRole('region', { name: 'Add prescription' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Add prescription' }))
    const scanner = screen.getByRole('region', { name: 'Add prescription' })
    await user.click(within(scanner).getByRole('button', { name: 'Try example' }))

    const checkSection = await screen.findByRole(
      'region',
      { name: 'Check medicines' },
      { timeout: 3000 },
    )
    // Bulk apply "Lifetime" to all detected medicines
    await user.click(within(checkSection).getAllByRole('button', { name: 'Lifetime' })[0])

    const medInput = within(checkSection).getByDisplayValue('Paracetamol 500mg')
    await user.clear(medInput)
    await user.type(medInput, 'Dolo 650mg')

    await user.click(within(checkSection).getByRole('button', { name: 'Save to schedule' }))
    expect(await screen.findByText(/Added 6 doses to your schedule/i)).toBeInTheDocument()
    expect(screen.getAllByText('Dolo 650mg').length).toBeGreaterThanOrEqual(1)
  })

  test('switching days reflects real course durations (Amoxicillin finishes 26 Dec)', async () => {
    const user = userEvent.setup()
    renderReminders()

    const queue = screen.getByRole('region', { name: 'Medicine schedule' })
    // Today (24 Dec): Amoxicillin 500mg is active
    expect(within(queue).getByText('02:00 PM · Amoxicillin 500mg')).toBeInTheDocument()
    expect(within(queue).getByText(/1 month \(until 19 Jan\)/i)).toBeInTheDocument()
    expect(within(queue).getByText(/Lifetime/i)).toBeInTheDocument()

    // Switch to Sun 27 Dec -> Amoxicillin 500mg ended on 26 Dec, gone from list!
    await user.click(within(queue).getByRole('tab', { name: /Sun\s*27 Dec/i }))
    expect(within(queue).queryByText('Amoxicillin 500mg')).not.toBeInTheDocument()
    expect(within(queue).getByText('Pantoprazole 40mg')).toBeInTheDocument()
    expect(within(queue).getByText('Amlodipine 5mg')).toBeInTheDocument()
  })

  test('shows Doctor & Health Checks label, snooze, call preview, and duration in Add reminder', async () => {
    const user = userEvent.setup()
    renderReminders()

    expect(screen.getByRole('heading', { name: /Doctor & Health Checks/i })).toBeInTheDocument()
    expect(screen.queryByText(/Visits & check-ins/i)).not.toBeInTheDocument()

    const queue = screen.getByRole('region', { name: 'Medicine schedule' })
    await user.click(within(queue).getByRole('button', { name: 'Snooze' }))
    await user.click(within(queue).getByRole('button', { name: '+15 min' }))
    expect(await within(queue).findByText('02:15 PM · Amoxicillin 500mg')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Add reminder' }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/Name/i), 'BP evening check')
    await user.click(within(dialog).getByRole('button', { name: '1 month' }))
    await user.click(within(dialog).getByRole('button', { name: 'Save reminder' }))
    expect(await screen.findByText('BP evening check')).toBeInTheDocument()
  })
})
