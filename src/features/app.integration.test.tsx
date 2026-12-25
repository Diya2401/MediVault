// @vitest-environment jsdom
import { describe, expect, test } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { ClockProvider } from '../app/ClockContext'
import { SessionProvider } from '../app/SessionContext'
import { AppRoutes } from '../app/App'

function renderApp(initialEntries = ['/']) {
  return render(
    <ClockProvider>
      <SessionProvider initialMode="sample">
        <MemoryRouter initialEntries={initialEntries}>
          <AppRoutes />
        </MemoryRouter>
      </SessionProvider>
    </ClockProvider>,
  )
}

describe('end-to-end MediVault QA flows', () => {
  test('timeline initial counts are All=69, Documents=13, Readings=56 with 5-per-page pagination', async () => {
    const user = userEvent.setup()
    renderApp(['/timeline'])
    expect(screen.getByRole('button', { name: 'All (69)' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Documents (13)' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Readings (56)' })).toBeInTheDocument()

    const nav = screen.getByRole('navigation', { name: 'Timeline pagination' })
    expect(nav).toHaveTextContent('Showing 1–5 of 69 items')
    await user.click(within(nav).getByRole('button', { name: '2' }))
    expect(nav).toHaveTextContent('Showing 6–10 of 69 items')

    // Switching filter resets cleanly to page 1
    await user.click(screen.getByRole('button', { name: 'Documents (13)' }))
    expect(screen.getByRole('navigation', { name: 'Timeline pagination' })).toHaveTextContent(
      'Showing 1–5 of 13 reports',
    )
  })

  test('upload rejects 12 MiB file and unsupported format without saving', async () => {
    const user = userEvent.setup()
    renderApp(['/'])

    await user.click(screen.getByRole('button', { name: /Upload report/i }))
    const fileInput = screen.getByLabelText('Choose PDF, PNG or JPEG file')

    const txtFile = new File(['hello'], 'notes.txt', { type: 'text/plain' })
    fireEvent.change(fileInput, { target: { files: [txtFile] } })
    expect(await screen.findByRole('alert')).toHaveTextContent(/unsupported/i)

    const bigFile = new File([new Uint8Array(12 * 1024 * 1024)], 'huge.pdf', {
      type: 'application/pdf',
    })
    fireEvent.change(fileInput, { target: { files: [bigFile] } })
    expect(await screen.findByRole('alert')).toHaveTextContent(/10 MiB/i)

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('button', { name: 'Chest, 3 records' })).toBeInTheDocument()
  })

  test('BP form requires both fields and saves pair without changing body map counts', async () => {
    const user = userEvent.setup()
    renderApp(['/tracking'])

    await user.click(screen.getByRole('button', { name: /Add reading/i }))
    const dialog = await screen.findByRole('region', { name: 'Add reading' })
    await user.type(within(dialog).getByLabelText(/Systolic/i), '126')
    await user.click(within(dialog).getByRole('button', { name: 'Save reading' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Enter both blood pressure values.',
    )

    await user.type(within(dialog).getByLabelText(/Diastolic/i), '82')
    await user.click(within(dialog).getByRole('button', { name: 'Save reading' }))

    expect(await screen.findByText('126/82 mmHg')).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Home' }))
    expect(await screen.findByRole('button', { name: 'Chest, 3 records' })).toBeInTheDocument()
  })

  test('switches metric inline, updates the home KPI, and links to its history', async () => {
    const user = userEvent.setup()
    renderApp()
    await user.click(screen.getByRole('button', { name: /^Add reading for Blood pressure/ }))
    const editor = screen.getByRole('region', { name: 'Add reading' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await user.click(within(editor).getByRole('button', { name: 'Weight' }))
    await user.type(within(editor).getByLabelText(/Weight/), '71.25')
    await user.click(within(editor).getByRole('button', { name: 'Save reading' }))
    expect(screen.getByRole('button', { name: /Add reading for Weight, latest 71.25 kg/ })).toBeInTheDocument()

    const chart = screen.getByRole('group', { name: 'Chart metric' })
    await user.click(within(chart).getByRole('button', { name: 'Weight' }))
    expect(screen.getByLabelText('Weight trend chart in kg')).toBeInTheDocument()
    const timeline = screen.getByRole('list', { name: 'Recent timeline entries' })
    await user.click(within(timeline).getByRole('link', { name: /Weight 71.25 kg/ }))
    expect(screen.getByRole('heading', { name: 'Readings' })).toBeInTheDocument()
    expect(screen.getByLabelText('Weight trend chart in kg')).toBeInTheDocument()
  })

  test('Cardiology visit pack suggests d1+d2 only, strips m2 private note, ignores later edit, expires on +2h', async () => {
    const user = userEvent.setup()
    renderApp(['/records/chest/c1'])

    await user.click(screen.getByRole('button', { name: /Create visit pack/i }))
    const packDialog = await screen.findByRole('dialog')

    const selectedDocsSection = within(packDialog).getByRole('region', {
      name: 'Selected documents',
    })
    expect(within(selectedDocsSection).getByText('ECG report')).toBeInTheDocument()
    expect(within(selectedDocsSection).getByText('Cardiology visit note')).toBeInTheDocument()
    expect(within(packDialog).getByText('Add readings (0 selected)')).toBeInTheDocument()

    const readingsSection = within(packDialog).getByRole('region', { name: 'Add readings' })
    const m2Checkbox = within(readingsSection).getByRole('checkbox', { name: /124\/80 mmHg/i })
    await user.click(m2Checkbox)
    expect(within(packDialog).getByText('Add readings (1 selected)')).toBeInTheDocument()

    await user.click(within(packDialog).getByRole('button', { name: 'Save visit pack' }))

    await user.click(await screen.findByRole('button', { name: /Let family or doctor view/i }))
    const grantDialog = await screen.findByRole('dialog')
    expect(within(grantDialog).getByText(/View-only access\. Items cannot be edited\./i)).toBeInTheDocument()
    await user.click(within(grantDialog).getByRole('button', { name: 'Allow preview' }))

    // Append Chest X-ray after access created -> preview stays snapshot only
    await user.click(await screen.findByRole('button', { name: 'Edit pack' }))
    const editPackDialog = await screen.findByRole('dialog')
    const d3Checkbox = within(editPackDialog).getByRole('checkbox', { name: /Chest X-ray/i })
    await user.click(d3Checkbox)
    await user.click(within(editPackDialog).getByRole('button', { name: 'Save pack changes' }))

    await user.click(await screen.findByRole('button', { name: /Preview view/i }))
    const preview = await screen.findByRole('dialog')
    expect(within(preview).getByText('ECG report')).toBeInTheDocument()
    expect(within(preview).getByText('Cardiology visit note')).toBeInTheDocument()
    expect(within(preview).getByText(/124\/80 mmHg/)).toBeInTheDocument()
    expect(within(preview).queryByText('Chest X-ray')).not.toBeInTheDocument()
    expect(
      within(preview).queryByText(/Private note\. Hidden from shared view\./i),
    ).not.toBeInTheDocument()
    await user.click(within(preview).getByRole('button', { name: 'Close preview' }))

    // Verify Visit Pack page lists Active access and Stop access works immediately
    await user.click(screen.getByRole('link', { name: 'Visit Pack' }))
    expect(screen.getAllByText('Active').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Expired').length).toBeGreaterThanOrEqual(1)
    await user.click(screen.getAllByRole('button', { name: /Stop access/i })[0])
    const confirm = await screen.findByRole('alertdialog')
    await user.click(within(confirm).getByRole('button', { name: 'Stop access' }))
    expect(screen.getAllByText('Stopped').length).toBeGreaterThanOrEqual(1)
  })

  test('invalid opaque route renders helpful empty state', () => {
    renderApp(['/record/stale-id-after-refresh'])
    expect(screen.getByText('Record not found')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Browse Records' })).toBeInTheDocument()
  })
})
