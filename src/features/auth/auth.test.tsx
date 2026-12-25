// @vitest-environment jsdom
import { describe, expect, test } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { ClockProvider } from '../../app/ClockContext'
import { SessionProvider } from '../../app/SessionContext'
import { AppRoutes } from '../../app/App'

function renderAuth(route = '/auth') {
  return render(
    <ClockProvider>
      <SessionProvider initialMode="sample">
        <MemoryRouter initialEntries={[route]}>
          <AppRoutes />
        </MemoryRouter>
      </SessionProvider>
    </ClockProvider>,
  )
}

describe('AuthPage login and signup', () => {
  test('renders login form on /auth without animated canvas background and validates inputs', async () => {
    const user = userEvent.setup()
    renderAuth('/auth')

    expect(document.querySelector('.atmosphere canvas')).toBeNull()
    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Please enter your email or phone number.')

    await user.type(screen.getByLabelText(/Email or phone number/i), 'anjali@example.com')
    await user.type(screen.getByLabelText(/^Password$/i), 'secret123')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('heading', { name: /health records/i })).toBeInTheDocument()
  })

  test('switches to signup mode and validates matching passwords', async () => {
    const user = userEvent.setup()
    renderAuth('/signup')

    expect(screen.getByRole('heading', { name: 'Create your vault' })).toBeInTheDocument()
    await user.type(screen.getByLabelText(/Full name/i), 'Anjali Patel')
    await user.type(screen.getByLabelText(/Email address/i), 'anjali@example.com')
    await user.type(screen.getByLabelText(/^Password$/i), 'secret123')
    await user.type(screen.getByLabelText(/Confirm password/i), 'different')
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Passwords do not match.')
  })
})
