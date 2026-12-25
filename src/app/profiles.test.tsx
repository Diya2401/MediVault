// @vitest-environment jsdom
import { describe, expect, test } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { ThemeProvider } from '@aws-amplify/ui-react'
import { mediVaultAmplifyTheme } from '../ui/amplifyTheme'
import { ClockProvider } from './ClockContext'
import { ProfileProvider } from './ProfileContext'
import { SessionProvider } from './SessionContext'
import { RemindersProvider } from '../features/reminders/RemindersContext'
import { AppRoutes } from './App'

function renderFullApp(initialEntries = ['/']) {
  return render(
    <ThemeProvider theme={mediVaultAmplifyTheme}>
      <ClockProvider>
        <ProfileProvider>
          <SessionProvider initialMode="sample">
            <RemindersProvider>
              <MemoryRouter initialEntries={initialEntries}>
                <AppRoutes />
              </MemoryRouter>
            </RemindersProvider>
          </SessionProvider>
        </ProfileProvider>
      </ClockProvider>
    </ThemeProvider>,
  )
}

describe('Family profiles switching and creation', () => {
  test('switches seamlessly between Anjali, Grandmother (Meera), and Grandfather (Kantilal)', async () => {
    const user = userEvent.setup()
    renderFullApp(['/'])

    // Starts on Anjali Patel (Self)
    expect(screen.getByRole('heading', { name: 'My health records' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Head, 3 records' })).toBeInTheDocument()

    // Switch to Grandmother (Meera Patel)
    await user.click(screen.getByRole('button', { name: /Anjali Patel/i }))
    const menu = await screen.findByRole('menu', { name: 'Profile and settings' })
    await user.click(within(menu).getByRole('menuitemradio', { name: /Meera Patel/i }))

    expect(await screen.findByRole('heading', { name: /Meera Patel’s health records/i })).toBeInTheDocument()
    expect(screen.getByText(/Grandmother/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Head, 1 record' })).toBeInTheDocument()

    // Switch to Reminders -> Grandmother's Gujarati medicines appear
    await user.click(screen.getByRole('link', { name: 'Reminders' }))
    expect(await screen.findByText('Metformin 500mg')).toBeInTheDocument()
    expect(screen.getByText('Calcium + D3')).toBeInTheDocument()

    // Switch to Grandfather (Kantilal Patel) -> his medicines appear cleanly
    await user.click(screen.getByRole('button', { name: /Meera Patel/i }))
    const menu2 = await screen.findByRole('menu', { name: 'Profile and settings' })
    await user.click(within(menu2).getByRole('menuitemradio', { name: /Kantilal Patel/i }))

    expect(await screen.findByText('Thyroxine 50mcg')).toBeInTheDocument()
    expect(screen.getByText('Atorvastatin 10mg')).toBeInTheDocument()
  })

  test('keeps saved readings and unfinished entries scoped to the active profile', async () => {
    const user = userEvent.setup()
    renderFullApp()
    await user.click(screen.getByRole('button', { name: /^Add reading for Pulse/ }))
    let editor = screen.getByRole('region', { name: 'Add reading' })
    await user.type(within(editor).getByLabelText(/Pulse/), '83')
    await user.keyboard('{Enter}')
    expect(screen.getByRole('button', { name: /Add reading for Pulse, latest 83 bpm/ })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^Add reading for Weight/ }))
    editor = screen.getByRole('region', { name: 'Add reading' })
    await user.type(within(editor).getByLabelText(/Weight/), '73.4')
    await user.click(screen.getByRole('button', { name: /Anjali Patel/i }))
    await user.click(screen.getByRole('menuitemradio', { name: /Meera Patel/i }))
    expect(screen.queryByRole('region', { name: 'Add reading' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Add reading for Pulse, latest 83 bpm/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Meera Patel/i }))
    await user.click(screen.getByRole('menuitemradio', { name: /Anjali Patel/i }))
    expect(screen.getByRole('button', { name: /Add reading for Pulse, latest 83 bpm/ })).toBeInTheDocument()
  })

  test('adds a new family member profile and opens their empty vault', async () => {
    const user = userEvent.setup()
    renderFullApp(['/'])

    await user.click(screen.getByRole('button', { name: /Anjali Patel/i }))
    const menu = await screen.findByRole('menu', { name: 'Profile and settings' })
    await user.click(within(menu).getByRole('menuitem', { name: /Add family member/i }))

    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/Full name/i), 'Savita Patel')
    await user.type(within(dialog).getByLabelText(/Phone number/i), '9825099887')
    await user.click(within(dialog).getByRole('button', { name: /Add & switch/i }))

    expect(await screen.findByRole('heading', { name: /Savita Patel’s health records/i })).toBeInTheDocument()
    expect(screen.getAllByText(/No reports yet/i).length).toBeGreaterThanOrEqual(1)
  })
})
