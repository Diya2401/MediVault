import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Eye, EyeOff, Lock, Mail, Phone, ShieldCheck, User } from 'lucide-react'
import { Button } from '../../ui/primitives'

export type AuthMode = 'login' | 'signup'

interface AuthPageProps {
  initialMode?: AuthMode
}

export function AuthPage({ initialMode = 'login' }: AuthPageProps) {
  const navigate = useNavigate()
  const [mode, setMode] = useState<AuthMode>(initialMode)
  const [fullName, setFullName] = useState('')
  const [identifier, setIdentifier] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [rememberDevice, setRememberDevice] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [infoMessage, setInfoMessage] = useState<string | null>(null)

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode)
    setError(null)
    setInfoMessage(null)
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setInfoMessage(null)

    const trimmedId = identifier.trim()
    if (mode === 'signup' && fullName.trim().length < 2) {
      setError('Please enter your full name.')
      return
    }
    if (!trimmedId) {
      setError(mode === 'login' ? 'Please enter your email or phone number.' : 'Please enter your email address.')
      return
    }
    if (mode === 'signup' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedId)) {
      setError('Please enter a valid email address.')
      return
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }
    if (mode === 'signup' && password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    navigate('/')
  }

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-[#0b1d3a] flex flex-col justify-between px-4 py-8 sm:px-6">
      <div className="mx-auto w-full max-w-[440px]">
        <div className="mb-6 flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 rounded-xl py-1 pr-2 text-[#0b1d3a]"
          >
            <img
              src="/brand/vault-mark.svg"
              alt=""
              width={36}
              className="block h-auto w-9 shrink-0 rounded-lg"
            />
            <span className="text-lg font-bold tracking-tight text-[#132238]">MediVault</span>
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#dce4eb] bg-white px-3 py-1.5 text-xs font-semibold text-[#51667b] hover:bg-[#eaf1fb] hover:text-[#17283e]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to vault
          </Link>
        </div>

        <main className="mv-card p-6 sm:p-8" aria-label={mode === 'login' ? 'Sign in' : 'Create account'}>
          <div className="mb-6">
            <p className="section-label">
              <span className="status-dot" aria-hidden="true" />
              Personal health vault
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-[#0b1d3a] sm:text-[28px]">
              {mode === 'login' ? 'Welcome back' : 'Create your vault'}
            </h1>
            <p className="mt-1.5 text-sm text-[#52657a]">
              {mode === 'login'
                ? 'Sign in to access your medical records, vitals, and visit packs.'
                : 'Set up a private account for yourself and your family.'}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Authentication mode"
            className="mb-6 grid grid-cols-2 rounded-full border border-[#dce4eb] bg-[#f4f7fb] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={`min-h-9 cursor-pointer rounded-full text-sm font-semibold transition-colors ${
                mode === 'login'
                  ? 'bg-white text-[#0b1d3a] shadow-xs'
                  : 'text-[#58697e] hover:text-[#0b1d3a]'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => switchMode('signup')}
              className={`min-h-9 cursor-pointer rounded-full text-sm font-semibold transition-colors ${
                mode === 'signup'
                  ? 'bg-white text-[#0b1d3a] shadow-xs'
                  : 'text-[#58697e] hover:text-[#0b1d3a]'
              }`}
            >
              Create account
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-[#f5c5ce] bg-[#feecef] px-3.5 py-2.5 text-sm font-medium text-[#9a2237]"
            >
              {error}
            </div>
          )}

          {infoMessage && (
            <div
              role="status"
              className="mb-4 rounded-xl border border-[#c9dcf5] bg-[#eaf3ff] px-3.5 py-2.5 text-sm font-medium text-[#1355a8]"
            >
              {infoMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label htmlFor="auth-fullname" className="mb-1.5 block text-sm font-medium text-[#17283e]">
                  Full name
                </label>
                <div className="relative">
                  <User
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#65788f]"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-fullname"
                    type="text"
                    autoComplete="name"
                    placeholder="Anjali Patel"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="min-h-11 w-full rounded-xl border border-[#dce4eb] bg-white pr-3.5 pl-10 text-sm text-[#0b1d3a] placeholder:text-[#8697aa] focus:border-[#205eb5]"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="auth-identifier" className="mb-1.5 block text-sm font-medium text-[#17283e]">
                {mode === 'login' ? 'Email or phone number' : 'Email address'}
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#65788f]"
                  aria-hidden="true"
                />
                <input
                  id="auth-identifier"
                  type={mode === 'signup' ? 'email' : 'text'}
                  autoComplete={mode === 'signup' ? 'email' : 'username'}
                  placeholder={mode === 'login' ? 'anjali@example.com or +91 98250 12345' : 'anjali@example.com'}
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-[#dce4eb] bg-white pr-3.5 pl-10 text-sm text-[#0b1d3a] placeholder:text-[#8697aa] focus:border-[#205eb5]"
                />
              </div>
            </div>

            {mode === 'signup' && (
              <div>
                <label htmlFor="auth-phone" className="mb-1.5 block text-sm font-medium text-[#17283e]">
                  Phone number <span className="font-normal text-[#65788f]">(optional)</span>
                </label>
                <div className="relative">
                  <Phone
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#65788f]"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="+91 98250 12345"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="min-h-11 w-full rounded-xl border border-[#dce4eb] bg-white pr-3.5 pl-10 text-sm text-[#0b1d3a] placeholder:text-[#8697aa] focus:border-[#205eb5]"
                  />
                </div>
              </div>
            )}

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="auth-password" className="block text-sm font-medium text-[#17283e]">
                  Password
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() =>
                      setInfoMessage('Password reset links are disabled in this local demo. Enter any 6+ character password to continue.')
                    }
                    className="cursor-pointer text-xs font-semibold text-[#205eb5] hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#65788f]"
                  aria-hidden="true"
                />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  placeholder="At least 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-[#dce4eb] bg-white pr-11 pl-10 text-sm text-[#0b1d3a] placeholder:text-[#8697aa] focus:border-[#205eb5]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute top-1/2 right-2.5 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-[#58697e] hover:bg-[#f0f4f8] hover:text-[#0b1d3a]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {mode === 'signup' && (
              <div>
                <label htmlFor="auth-confirm-password" className="mb-1.5 block text-sm font-medium text-[#17283e]">
                  Confirm password
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#65788f]"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Re-enter your password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="min-h-11 w-full rounded-xl border border-[#dce4eb] bg-white pr-3.5 pl-10 text-sm text-[#0b1d3a] placeholder:text-[#8697aa] focus:border-[#205eb5]"
                  />
                </div>
              </div>
            )}

            {mode === 'login' && (
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-[#43566c]">
                <input
                  type="checkbox"
                  checked={rememberDevice}
                  onChange={(e) => setRememberDevice(e.target.checked)}
                  className="h-4 w-4 rounded border-[#cfd9e3] text-[#193754] accent-[#0b1d3a]"
                />
                Keep me signed in on this device
              </label>
            )}

            <div className="pt-2">
              <Button type="submit" variant="primary" className="w-full justify-center">
                {mode === 'login' ? 'Sign in' : 'Create account'}
              </Button>
            </div>
          </form>

          <div className="mt-6 flex items-center justify-center gap-2 border-t border-[#e8eef4] pt-4 text-xs text-[#58697e]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#36867a]" aria-hidden="true" />
            <span>Your health records stay encrypted and private to your family vault.</span>
          </div>
        </main>
      </div>

      <footer className="mx-auto mt-8 text-center text-xs text-[#65788f]">
        MediVault · Personal &amp; family health record organizer
      </footer>
    </div>
  )
}
